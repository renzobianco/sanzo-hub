// Rótulos de Fácil Uno para la impresora térmica de bolsillo (TP-220: 203 dpi, 48 mm de ancho de impresión).
//
// El rótulo de Fácil Uno (87 × 160 mm) se imprime igual que el original, achicado a todo el ancho del papel
// (48 mm), con los códigos de barras horizontales como vienen. Antes se redibujaban girados para que salieran
// más gruesos, pero el rótulo quedaba larguísimo y distinto del original (Santino, 2026-12-02: "es al pedo
// verticalizarlos"). Lo único que se saca son las líneas de SKU en letra chiquita que Fácil Uno agrega
// encima del "Pedido ##F-…" (en la térmica salen ilegibles): va el rótulo hasta ahí y abajo la línea del pedido.
// Si el PDF no es el modelo de rótulo conocido, la página se achica entera a 48 mm, tal cual.
import { streamsDePagina, textoDePagina, esResumen } from './pdfTexto.js'

const MM = 72 / 25.4
export const ANCHO_MM = 48
// Ancho del papel: 48 mm por defecto; se puede elegir más ancho (58 o 72 mm) si la impresora lo deja.
let ANCHO = ANCHO_MM * MM
let TAM_PEDIDO = 8

// Modelo de rótulo de Fácil Uno (Correo Argentino, Paq.ar): 245.69 × 454.64 pt.
const MODELO = { ancho: 245.69, alto: 454.64 }
// Desde arriba (en pt): dónde termina el bloque del T&T (antes de lo que agrega Fácil Uno) y dónde termina la hoja.
// Son los cortes de siempre si no se encuentra el texto agregado.
const FIN_TT = 400
const CORTE_PEDIDO = 405.6
// Lo que se recorta de cada costado del rótulo (pt). El QR arranca a 6,8 pt del borde.
const COSTADO = 6
const esModelo = (p) => Math.abs(p.getWidth() - MODELO.ancho) < 1 && Math.abs(p.getHeight() - MODELO.alto) < 1

/**
 * Recibe los PDF de Fácil Uno y devuelve los bytes de un PDF de 48 mm de ancho, un rótulo por página.
 * Cada fuente es el PDF (Blob/ArrayBuffer/Uint8Array) o { pdf, pedido }: `pedido` son las líneas de lo que
 * lleva el paquete, que se imprimen debajo del rótulo en letra que se lee.
 */
export async function pdfTermica(fuentes, anchoMm = ANCHO_MM) {
  ANCHO = anchoMm * MM
  // El texto de "Qué lleva" crece con el ancho, para que se lea igual de bien.
  TAM_PEDIDO = 8 * (anchoMm / ANCHO_MM)
  const lib = await import('pdf-lib')
  const salida = await lib.PDFDocument.create()
  const fuentesTexto = { negrita: await salida.embedFont(lib.StandardFonts.HelveticaBold), normal: await salida.embedFont(lib.StandardFonts.Helvetica) }
  for (const f of fuentes) {
    const { pdf, pedido } = f && f.pdf ? f : { pdf: f, pedido: [] }
    const bytes = pdf instanceof Blob ? await pdf.arrayBuffer() : pdf
    const doc = await lib.PDFDocument.load(bytes, { ignoreEncryption: true })
    for (const pagina of doc.getPages()) {
      if (esResumen(textoDePagina(lib, doc, pagina))) continue
      if (esModelo(pagina)) await rotuloSinSku(lib, salida, pagina, pedido || [], fuentesTexto)
      else await paginaAchicada(salida, pagina)
    }
  }
  return salida.save()
}

// Bloque "Qué lleva" debajo del rótulo: el título y cada producto, partido en renglones que entran en el ancho.
const MARGEN = 2 * MM
function bloquePedido(lineas, { negrita, normal }) {
  // La fuente estándar no tiene emojis ni algunos símbolos: se sacan para que no falle.
  const limpio = (t) => [...String(t)].filter((c) => { try { normal.encodeText(c); return true } catch { return false } }).join('')
  const renglones = []
  for (const l of lineas) renglones.push(...partir(limpio(l), normal, TAM_PEDIDO, ANCHO - 2 * MARGEN))
  if (!renglones.length) return null
  const interlinea = TAM_PEDIDO * 1.25
  const alto = MARGEN + 9 + 3 + renglones.length * interlinea + MARGEN
  return {
    alto,
    dibujar: (hoja, y, negro) => {
      hoja.drawLine({ start: { x: 0, y }, end: { x: ANCHO, y }, thickness: 0.8, color: negro })
      hoja.drawText('QUE LLEVA', { x: MARGEN, y: y - MARGEN - 7, size: 9, font: negrita, color: negro })
      renglones.forEach((r, i) => hoja.drawText(r, { x: MARGEN, y: y - MARGEN - 12 - (i + 1) * interlinea + 2, size: TAM_PEDIDO, font: normal, color: negro }))
    },
  }
}
function partir(texto, fuente, tam, max) {
  const palabras = texto.split(/\s+/).filter(Boolean)
  const out = []
  let actual = ''
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p
    if (fuente.widthOfTextAtSize(prueba, tam) <= max || !actual) actual = prueba
    else {
      out.push(actual)
      actual = `  ${p}` // los renglones que siguen, con sangría
    }
  }
  if (actual) out.push(actual)
  return out
}

// Recorte de una página en sus propias coordenadas (la página puede no empezar en 0,0: la de Fácil Uno no),
// con la matriz que lo lleva al origen para poder dibujarlo en cualquier lado.
function recorte(pagina, desdeArriba, hastaArriba, costado = 0) {
  const m = pagina.getMediaBox()
  const caja = { left: m.x + costado, right: m.x + m.width - costado, bottom: m.y + m.height - hastaArriba, top: m.y + m.height - desdeArriba }
  return [caja, [1, 0, 0, 1, -caja.left, -caja.bottom]]
}

async function paginaAchicada(salida, pagina) {
  const [caja, matriz] = recorte(pagina, 0, pagina.getMediaBox().height)
  const [emb] = await salida.embedPages([pagina], [caja], [matriz])
  const s = ANCHO / emb.width
  const hoja = salida.addPage([ANCHO, emb.height * s])
  hoja.drawPage(emb, { x: 0, y: 0, xScale: s, yScale: s })
}

/** El rótulo tal cual, a 48 mm de ancho: de arriba hasta el bloque del T&T, y abajo la línea "Pedido … Tel. …". */
async function rotuloSinSku(lib, salida, pagina, lineasPedido, fuentes) {
  // El recuadro de Fácil Uno ya llega al borde de la hoja: se le saca el aire de los costados (hasta antes del QR)
  // para que todo salga un poco más grande en el mismo ancho de papel.
  const s = ANCHO / (MODELO.ancho - 2 * COSTADO)
  const { arriba, pedido } = cortesAgregado(lib, pagina)
  const tramos = [recorte(pagina, 0, arriba, COSTADO), recorte(pagina, pedido, MODELO.alto, COSTADO)]
  const [rotulo, ped] = await salida.embedPages(
    tramos.map(() => pagina),
    tramos.map((t) => t[0]),
    tramos.map((t) => t[1]),
  )
  const extra = bloquePedido(lineasPedido, fuentes)
  const alto = (rotulo.height + ped.height) * s + (extra?.alto || 0)
  const hoja = salida.addPage([ANCHO, alto])
  let y = alto
  hoja.drawPage(rotulo, { x: 0, y: y - rotulo.height * s, xScale: s, yScale: s })
  y -= rotulo.height * s
  hoja.drawPage(ped, { x: 0, y: y - ped.height * s, xScale: s, yScale: s })
  y -= ped.height * s
  if (extra) extra.dibujar(hoja, y, lib.rgb(0, 0, 0))
}

/**
 * Lo que agrega Fácil Uno (SKU y "Pedido") va en el último stream de la página, cada texto con su posición
 * absoluta ("x y Tm" después del tamaño "Tf"). El texto más bajo es el "Pedido"; el más alto, la primera línea de SKU.
 * Devuelve, desde arriba en pt, dónde cortar el rótulo (justo antes del SKU) y dónde arranca la línea del pedido.
 */
function cortesAgregado(lib, pagina) {
  const streams = streamsDePagina(lib, pagina.doc, pagina)
  const agregado = streams.length > 1 ? streams[streams.length - 1] : ''
  let abajo = null
  let alto = null
  for (const m of agregado.matchAll(/([\d.]+)\s+Tf[\s\S]*?1 0 0 1 [\d.-]+ ([\d.-]+) Tm/g)) {
    const t = { y: Number(m[2]), tam: Number(m[1]) }
    if (!abajo || t.y < abajo.y) abajo = t
    if (!alto || t.y > alto.y) alto = t
  }
  if (!abajo) return { arriba: FIN_TT, pedido: CORTE_PEDIDO }
  const caja = pagina.getMediaBox()
  // Las mayúsculas llegan a ~0.75 del tamaño sobre la base: se corta apenas arriba de cada línea.
  const desdeArriba = (t) => caja.y + caja.height - (t.y + 0.8 * t.tam)
  const pedido = Math.min(Math.max(desdeArriba(abajo), CORTE_PEDIDO), MODELO.alto - 10)
  // Si el agregado es solo la línea del pedido (sin SKU), el rótulo sigue hasta ahí.
  const arriba = alto === abajo ? pedido : Math.min(Math.max(desdeArriba(alto), 357.4), pedido)
  return { arriba, pedido }
}
