// Etiqueta para pegar en la bolsa de los que retiran en persona, en la térmica de bolsillo (48 mm).
// Así, cuando vienen a buscarlo, se encuentra el paquete por el nombre y se ve qué lleva y si falta cobrar.
// Santino, 2026-12-03: "que diga persona, qué compró, fecha que lo compró o cualquier otra data relevante".
import { fmtDate } from '../utils/format.js'
import { PUNTOS_RETIRO } from './entrega.js'

const MM = 72 / 25.4
const ANCHO = 48 * MM
const MARGEN = 2 * MM
const UTIL = ANCHO - 2 * MARGEN

/**
 * Qué lleva, una línea por producto tal cual lo pidió en la web
 * ("1 × Kit Completo · Talle M", "1 × Chapita personalizada · Huesito · ZEUS · Letra Clásica").
 * El teléfono que va grabado en la chapita no hace falta en la etiqueta.
 */
export function textoPedido(g) {
  return (g.items || []).map((it) => {
    const detalle = [it.opcion, it.personalizacion && `Personalizado: ${it.personalizacion}`]
      .flatMap((x) => String(x || '').split(' · '))
      .map((x) => x.trim())
      .filter((x) => x && !/^tel\.?\s/i.test(x))
    return [`${it.cant || 1} × ${it.nombre}`, ...detalle].join(' · ')
  })
}

const nombreDe = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')

/** Dónde lo retira: el punto que eligió en la web, o el que dice la venta cargada a mano. */
function puntoDe(g) {
  const p = g.pedido?.cliente?.puntoRetiro
  if (p && PUNTOS_RETIRO[p]) return PUNTOS_RETIRO[p]
  const linea = g.destino?.linea || ''
  return Object.values(PUNTOS_RETIRO).find((d) => linea.includes(d)) || ''
}

/** Devuelve los bytes de un PDF de 48 mm de ancho con una etiqueta por compra. */
export async function pdfEtiquetasRetiro(compras) {
  const lib = await import('pdf-lib')
  const doc = await lib.PDFDocument.create()
  const negrita = await doc.embedFont(lib.StandardFonts.HelveticaBold)
  const normal = await doc.embedFont(lib.StandardFonts.Helvetica)
  const negro = lib.rgb(0, 0, 0)
  const blanco = lib.rgb(1, 1, 1)
  // La fuente estándar no tiene emojis ni algunos símbolos: se sacan para que no falle.
  const limpio = (t) => [...String(t || '')].filter((c) => { try { normal.encodeText(c); return true } catch { return false } }).join('').trim()

  for (const g of compras) {
    // Cada renglón: { texto, fuente, tam, espacio antes, invertido (blanco sobre negro), línea arriba }
    const r = []
    const add = (texto, fuente, tam, extra = {}) => {
      const lineas = partir(limpio(texto), fuente, tam, extra.invertido ? UTIL - 4 : UTIL, extra.sangria ?? '  ')
      lineas.forEach((t, i) => r.push({ texto: t, fuente, tam, antes: i === 0 ? extra.antes || 0 : 0, invertido: extra.invertido, linea: i === 0 && extra.linea }))
    }

    add(nombreDe(g).toUpperCase(), negrita, 15, { sangria: '' })
    if (g.pedido?.numero) add(`Pedido ${g.pedido.numero}`, negrita, 9, { antes: 2 })
    add(`Compró el ${fmtDate(g.date)}`, normal, 9, { antes: 1 })
    if (g.celular) add(`Tel. ${g.celular}`, normal, 9, { antes: 1 })
    const punto = puntoDe(g)
    if (punto) add(`Retira en ${punto.replace(/^Av\. /, '')}`, normal, 9, { antes: 1 })

    add('QUÉ LLEVA', negrita, 9, { antes: 6, linea: true })
    for (const l of textoPedido(g)) add(l, normal, 8.5, { antes: 2 })

    // Si está señado, que se vea fuerte que falta cobrar; si no, que ya está pago.
    const senado = g.lineas?.some((s) => s.status === 'Señado')
    add(senado ? 'SEÑADO · COBRAR RESTO' : `PAGADO${g.pago ? ` (${g.pago})` : ''}`, negrita, 9, { antes: 7, invertido: senado, linea: !senado })
    if (g.nota) add(`Nota: ${g.nota}`, normal, 8, { antes: 4 })

    add('SANZO', negrita, 8, { antes: 7, linea: true, sangria: '' })

    const alto = MARGEN + r.reduce((a, x) => a + x.antes + x.tam * 1.25 + (x.invertido ? 3 : 0), 0) + MARGEN
    const hoja = doc.addPage([ANCHO, alto])
    let y = alto - MARGEN
    for (const x of r) {
      y -= x.antes
      if (x.linea) hoja.drawLine({ start: { x: 0, y: y + 2 }, end: { x: ANCHO, y: y + 2 }, thickness: 0.8, color: negro })
      const h = x.tam * 1.25 + (x.invertido ? 3 : 0)
      if (x.invertido) hoja.drawRectangle({ x: MARGEN, y: y - h, width: UTIL, height: h, color: negro })
      hoja.drawText(x.texto, { x: MARGEN + (x.invertido ? 2 : 0), y: y - x.tam - (x.invertido ? 1 : 0), size: x.tam, font: x.fuente, color: x.invertido ? blanco : negro })
      y -= h
    }
  }
  return doc.save()
}

// Parte el texto en renglones que entran en el ancho; los que siguen van con sangría.
// Si una palabra sola no entra (un nombre muy largo), se corta entre letras.
function partir(texto, fuente, tam, max, sangria) {
  const palabras = texto.split(/\s+/).filter(Boolean)
  const out = []
  let actual = ''
  const entra = (t) => fuente.widthOfTextAtSize(t, tam) <= max
  for (let p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p
    if (entra(prueba)) {
      actual = prueba
      continue
    }
    if (actual) out.push(actual)
    actual = `${out.length ? sangria : ''}${p}`
    while (!entra(actual) && actual.length > 1) {
      let corte = actual.length - 1
      while (corte > 1 && !entra(actual.slice(0, corte))) corte--
      out.push(actual.slice(0, corte))
      actual = sangria + actual.slice(corte)
    }
  }
  if (actual) out.push(actual)
  return out
}
