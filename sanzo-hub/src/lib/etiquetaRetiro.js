// Etiqueta para pegar en la bolsa de los que retiran en persona, en la térmica de bolsillo (TP-220: 48 mm, 203 dpi).
// Así, cuando vienen a buscarlo, se encuentra el paquete por el nombre y se ve qué lleva y si falta cobrar.
// Santino, 2026-12-03: "que diga persona, qué compró, fecha que lo compró o cualquier otra data relevante".
// Renzo, 2026-12-10: más corta (nombre, pedido, teléfono y qué lleva), sin letra ni tamaño de la chapita.
//
// La etiqueta se dibuja como imagen en blanco y negro puro, a la resolución de la impresora (8 puntos por mm),
// con letra negrita. Con texto común (PDF con letra fina y chica) la app de la impresora lo pasaba a puntos
// muy mal y salía ilegible.

const MM = 72 / 25.4
const ANCHO_MM = 48
const PX_MM = 8 // 203 dpi
const ANCHO_PX = ANCHO_MM * PX_MM // 384 puntos
const MARGEN_PX = 12
const FUENTE = 'Arial, Helvetica, sans-serif'

const FORMA_CHAPITA = /^(huesito|hueso|coraz[oó]n|circular|placa)$/i

/**
 * Qué lleva, una línea por producto ("1 × Kit Completo · Talle M", "1 × Chapita personalizada · ZEUS").
 * En la chapita va solo el nombre grabado: sin forma, teléfono, letra ni tamaño (Renzo, 2026-12-10).
 * Las líneas que quedan iguales se juntan ("3 × Chapita personalizada · MARVEL").
 */
export function textoPedido(g) {
  const cuenta = new Map()
  for (const it of g.items || []) {
    const chapita = /chapita/i.test(it.nombre || '')
    const detalle = [it.opcion, it.personalizacion && `Personalizado: ${it.personalizacion}`]
      .flatMap((x) => String(x || '').split(' · '))
      .map((x) => x.trim())
      .filter((x) => x && !/^tel\.?\s/i.test(x) && !/^letra\s/i.test(x) && !/^tamaño\s/i.test(x) && !(chapita && FORMA_CHAPITA.test(x)))
    const texto = [it.nombre, ...detalle].join(' · ')
    cuenta.set(texto, (cuenta.get(texto) || 0) + (Number(it.cant) || 1))
  }
  return [...cuenta].map(([texto, cant]) => `${cant} × ${texto}`)
}

const nombreDe = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')

/** Devuelve los bytes de un PDF de 48 mm de ancho con una etiqueta por compra. */
export async function pdfEtiquetasRetiro(compras) {
  const lib = await import('pdf-lib')
  const doc = await lib.PDFDocument.create()
  for (const g of compras) {
    const png = await dibujarEtiqueta(g)
    const img = await doc.embedPng(png.datos)
    const ancho = ANCHO_MM * MM
    const alto = (png.alto / ANCHO_PX) * ancho
    const hoja = doc.addPage([ancho, alto])
    hoja.drawImage(img, { x: 0, y: 0, width: ancho, height: alto })
  }
  return doc.save()
}

/** Dibuja la etiqueta en un canvas de 384 puntos de ancho y la devuelve como PNG en blanco y negro puro. */
async function dibujarEtiqueta(g) {
  const util = ANCHO_PX - 2 * MARGEN_PX
  const medir = document.createElement('canvas').getContext('2d')

  // Renglones: { texto, tam (px), espacio antes, línea arriba, invertido (blanco sobre negro) }
  const r = []
  const add = (texto, tam, extra = {}) => {
    medir.font = `bold ${tam}px ${FUENTE}`
    partir(String(texto || '').trim(), (t) => medir.measureText(t).width <= (extra.invertido ? util - 8 : util), extra.sangria ?? '   ').forEach((t, i) =>
      r.push({ texto: t, tam, antes: i === 0 ? extra.antes || 0 : 0, linea: i === 0 && extra.linea, invertido: extra.invertido }),
    )
  }

  add(nombreDe(g).toUpperCase(), 28, { sangria: '' })
  const datos = [g.pedido?.numero && `Pedido ${g.pedido.numero}`, g.celular && `Tel. ${g.celular}`].filter(Boolean).join(' · ')
  if (datos) add(datos, 20, { antes: 2 })
  textoPedido(g).forEach((l, i) => add(l, 20, { antes: i === 0 ? 10 : 2, linea: i === 0 }))
  if (g.lineas?.some((s) => s.status === 'Señado')) add('SEÑADO · COBRAR RESTO', 20, { antes: 6, invertido: true })

  const altoDe = (x) => Math.round(x.tam * 1.2) + (x.invertido ? 8 : 0)
  const alto = MARGEN_PX + r.reduce((a, x) => a + x.antes + altoDe(x), 0) + MARGEN_PX
  const canvas = document.createElement('canvas')
  canvas.width = ANCHO_PX
  canvas.height = alto
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, ANCHO_PX, alto)
  ctx.textBaseline = 'top'
  let y = MARGEN_PX
  for (const x of r) {
    y += x.antes
    const h = altoDe(x)
    ctx.fillStyle = '#000'
    if (x.linea) ctx.fillRect(0, y - 7, ANCHO_PX, 3)
    if (x.invertido) ctx.fillRect(MARGEN_PX, y, util, h)
    ctx.fillStyle = x.invertido ? '#fff' : '#000'
    ctx.font = `bold ${x.tam}px ${FUENTE}`
    ctx.fillText(x.texto, MARGEN_PX + (x.invertido ? 4 : 0), y + (x.invertido ? 4 : 0) + Math.round(x.tam * 0.1))
    y += h
  }

  // Blanco o negro, sin grises: la térmica imprime cada punto o no, y así los bordes salen nítidos.
  const im = ctx.getImageData(0, 0, ANCHO_PX, alto)
  const d = im.data
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 150 ? 0 : 255
    d[i] = d[i + 1] = d[i + 2] = v
    d[i + 3] = 255
  }
  ctx.putImageData(im, 0, 0)
  return { datos: canvas.toDataURL('image/png'), alto }
}

// Parte el texto en renglones que entran en el ancho; los que siguen van con sangría.
// Si una palabra sola no entra (un nombre muy largo), se corta entre letras.
function partir(texto, entra, sangria) {
  const palabras = texto.split(/\s+/).filter(Boolean)
  const out = []
  let actual = ''
  for (const p of palabras) {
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
