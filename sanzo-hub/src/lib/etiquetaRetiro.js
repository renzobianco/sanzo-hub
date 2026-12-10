// Etiqueta para pegar en la bolsa de los que retiran en persona, en la térmica de bolsillo (48 mm).
// Así, cuando vienen a buscarlo, se encuentra el paquete por el nombre y se ve qué lleva y si falta cobrar.
// Santino, 2026-12-03: "que diga persona, qué compró, fecha que lo compró o cualquier otra data relevante".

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

/**
 * Devuelve los bytes de un PDF de 48 mm de ancho con una etiqueta por compra.
 * Corta a propósito (Renzo, 2026-12-10: "que ocupe menos de la mitad"): nombre, pedido y teléfono, y lo que lleva.
 * Solo si está señado se agrega "COBRAR RESTO", para que no se entregue sin cobrar.
 */
export async function pdfEtiquetasRetiro(compras) {
  const lib = await import('pdf-lib')
  const doc = await lib.PDFDocument.create()
  const negrita = await doc.embedFont(lib.StandardFonts.HelveticaBold)
  const normal = await doc.embedFont(lib.StandardFonts.Helvetica)
  const negro = lib.rgb(0, 0, 0)
  const blanco = lib.rgb(1, 1, 1)
  // La fuente estándar no tiene emojis ni algunos símbolos: se sacan para que no falle.
  const limpio = (t) => [...String(t || '')].filter((c) => { try { normal.encodeText(c); return true } catch { return false } }).join('').trim()
  const MARGEN_V = 1 * MM

  for (const g of compras) {
    // Cada renglón: { texto, fuente, tam, espacio antes, invertido (blanco sobre negro), línea arriba }
    const r = []
    const add = (texto, fuente, tam, extra = {}) => {
      const lineas = partir(limpio(texto), fuente, tam, extra.invertido ? UTIL - 4 : UTIL, extra.sangria ?? '  ')
      lineas.forEach((t, i) => r.push({ texto: t, fuente, tam, antes: i === 0 ? extra.antes || 0 : 0, invertido: extra.invertido, linea: i === 0 && extra.linea }))
    }

    add(nombreDe(g).toUpperCase(), negrita, 10, { sangria: '' })
    const datos = [g.pedido?.numero && `Pedido ${g.pedido.numero}`, g.celular && `Tel. ${g.celular}`].filter(Boolean).join(' · ')
    if (datos) add(datos, negrita, 7, { antes: 0.5 })
    textoPedido(g).forEach((l, i) => add(l, normal, 7, { antes: i === 0 ? 3 : 1, linea: i === 0 }))
    if (g.lineas?.some((s) => s.status === 'Señado')) add('SEÑADO · COBRAR RESTO', negrita, 7, { antes: 2, invertido: true })

    const alto = MARGEN_V + r.reduce((a, x) => a + x.antes + x.tam * 1.2 + (x.invertido ? 2 : 0), 0) + MARGEN_V
    const hoja = doc.addPage([ANCHO, alto])
    let y = alto - MARGEN_V
    for (const x of r) {
      y -= x.antes
      if (x.linea) hoja.drawLine({ start: { x: 0, y: y + 1.5 }, end: { x: ANCHO, y: y + 1.5 }, thickness: 0.6, color: negro })
      const h = x.tam * 1.2 + (x.invertido ? 2 : 0)
      if (x.invertido) hoja.drawRectangle({ x: MARGEN, y: y - h, width: UTIL, height: h, color: negro })
      hoja.drawText(x.texto, { x: MARGEN + (x.invertido ? 2 : 0), y: y - x.tam - (x.invertido ? 0.5 : 0), size: x.tam, font: x.fuente, color: x.invertido ? blanco : negro })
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
