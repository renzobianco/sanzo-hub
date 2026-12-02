// Rótulos de Fácil Uno para la impresora térmica de bolsillo (TP-220: 203 dpi, 48 mm de ancho de impresión).
//
// El rótulo de Fácil Uno mide 87 × 160 mm. Achicado a 48 mm de ancho el texto se lee bien, pero los códigos
// de barras quedan con barras de 1 o 2 puntos de la impresora y el lector del Correo no los toma
// (el del número TN directamente no se lee). Por eso se arma así:
//  - las partes de texto (remitente con el QR, destinatario y pedido) se copian del rótulo original, achicadas;
//  - los dos códigos de barras (TN de Fácil Uno y T&T del Correo) se vuelven a dibujar con el mismo contenido,
//    girados (las barras a lo ancho del papel) y con cada barra de 3 puntos exactos de la impresora.
// Si el PDF no es el modelo de rótulo conocido, la página se achica entera a 48 mm, tal cual.
import { streamsDePagina, textoDePagina, textosDePagina, esResumen, RE_SEGUIMIENTO, RE_FACIL } from './pdfTexto.js'
import { anchos } from './code128.js'

const MM = 72 / 25.4
export const ANCHO_MM = 48
const ANCHO = ANCHO_MM * MM
const PUNTO = 72 / 203 // un punto de la impresora, en puntos PDF
const MODULO = 3 * PUNTO // ancho de la barra más fina
const MARGEN_BARRAS = 4 * MM // a cada lado de las barras
const ZONA_BLANCA = 10 // módulos en blanco antes y después de las barras (lo pide el estándar)

// Modelo de rótulo de Fácil Uno (Correo Argentino, Paq.ar): 245.69 × 454.64 pt.
// Cortes (desde arriba, en pt) sobre las líneas que separan las partes del rótulo.
const MODELO = { ancho: 245.69, alto: 454.64 }
// La parte de abajo es la línea "Pedido ##F-… Tel. …" que Fácil Uno agrega encima del rótulo; arriba de ella van
// las líneas del SKU en letra muy chica (en la térmica salen ilegibles), así que se corta justo arriba del "Pedido".
const CORTES = { remitente: [0, 210], destinatario: [264, 357.4], pedido: [405.6, 454.64] }
const esModelo = (p) => Math.abs(p.getWidth() - MODELO.ancho) < 1 && Math.abs(p.getHeight() - MODELO.alto) < 1

/** Recibe los PDF de Fácil Uno (Blob/ArrayBuffer/Uint8Array) y devuelve los bytes de un PDF de 48 mm de ancho, un rótulo por página. */
export async function pdfTermica(fuentes) {
  const lib = await import('pdf-lib')
  const salida = await lib.PDFDocument.create()
  const negrita = await salida.embedFont(lib.StandardFonts.HelveticaBold)
  const normal = await salida.embedFont(lib.StandardFonts.Helvetica)
  for (const f of fuentes) {
    const bytes = f instanceof Blob ? await f.arrayBuffer() : f
    const doc = await lib.PDFDocument.load(bytes, { ignoreEncryption: true })
    for (const pagina of doc.getPages()) {
      if (esResumen(textoDePagina(lib, doc, pagina))) continue
      const datos = esModelo(pagina) ? leerDatos(lib, doc, pagina) : null
      if (datos) await rotuloArmado(lib, salida, pagina, datos, { negrita, normal })
      else await paginaAchicada(salida, pagina)
    }
  }
  return salida.save()
}

function leerDatos(lib, doc, pagina) {
  const textos = textosDePagina(lib, doc, pagina).map((t) => t.trim())
  const tt = textos.map((t) => RE_SEGUIMIENTO.exec(t)?.[1]).find(Boolean)
  const tn = textos.map((t) => RE_FACIL.exec(t)?.[1]).find(Boolean)
  if (!tt || !tn) return null
  return {
    tn,
    tt,
    peso: textos.find((t) => /^[\d.,]+\s*kg\.?$/i.test(t)) || '',
    medidas: textos.find((t) => /^\d+x\d+x\d+\s*cm$/i.test(t)) || '',
  }
}

// Recorte de una página en sus propias coordenadas (la página puede no empezar en 0,0: la de Fácil Uno no),
// con la matriz que lo lleva al origen para poder dibujarlo en cualquier lado.
function recorte(pagina, desdeArriba, hastaArriba) {
  const m = pagina.getMediaBox()
  const caja = { left: m.x, right: m.x + m.width, bottom: m.y + m.height - hastaArriba, top: m.y + m.height - desdeArriba }
  return [caja, [1, 0, 0, 1, -caja.left, -caja.bottom]]
}

async function paginaAchicada(salida, pagina) {
  const [caja, matriz] = recorte(pagina, 0, pagina.getMediaBox().height)
  const [emb] = await salida.embedPages([pagina], [caja], [matriz])
  const s = ANCHO / emb.width
  const hoja = salida.addPage([ANCHO, emb.height * s])
  hoja.drawPage(emb, { x: 0, y: 0, xScale: s, yScale: s })
}

async function rotuloArmado(lib, salida, pagina, d, fuentes) {
  const { rgb } = lib
  const negro = rgb(0, 0, 0)
  const s = ANCHO / MODELO.ancho
  const tramos = [CORTES.remitente, CORTES.destinatario, [lineaPedido(lib, pagina), CORTES.pedido[1]]].map(([a, b]) => recorte(pagina, a, b))
  const [rem, dest, ped] = await salida.embedPages(
    tramos.map(() => pagina),
    tramos.map((t) => t[0]),
    tramos.map((t) => t[1]),
  )

  // Bloques de arriba hacia abajo; cada uno sabe su alto y cómo dibujarse desde una "y" de arriba.
  const copia = (emb) => ({ alto: emb.height * s, dibujar: (h, y) => h.drawPage(emb, { x: 0, y: y - emb.height * s, xScale: s, yScale: s }) })
  const codigo = (titulo, barras, sub) => {
    const tamTitulo = ajustarTamano(fuentes.negrita, titulo, 9, ANCHO - 4 * MM)
    const anchosB = anchos(barras)
    const largoBarras = anchosB.reduce((a, b) => a + b, 0) * MODULO
    const arriba = 2 * MM + tamTitulo + (sub ? 8 : 0)
    const alto = arriba + 2 * ZONA_BLANCA * MODULO + largoBarras + 1.5 * MM
    return {
      alto,
      dibujar: (h, y) => {
        h.drawText(titulo, { x: 2 * MM, y: y - 2 * MM - tamTitulo * 0.75, size: tamTitulo, font: fuentes.negrita, color: negro })
        if (sub) h.drawText(sub, { x: 2 * MM, y: y - arriba + 1, size: 6.5, font: fuentes.normal, color: negro })
        let cursor = y - arriba - ZONA_BLANCA * MODULO
        anchosB.forEach((w, i) => {
          const largo = w * MODULO
          if (i % 2 === 0) h.drawRectangle({ x: MARGEN_BARRAS, y: cursor - largo, width: ANCHO - 2 * MARGEN_BARRAS, height: largo, color: negro })
          cursor -= largo
        })
      },
    }
  }
  const bloques = [
    copia(rem),
    codigo(`TN ${d.tn}`, d.tn),
    copia(dest),
    // En el rótulo, el código de barras del Correo lleva el número sin el "AR" del final.
    codigo(`T&T ${d.tt}`, d.tt.replace(/AR$/, ''), [d.peso, d.medidas].filter(Boolean).join('  ·  ')),
    copia(ped),
  ]

  const alto = bloques.reduce((a, b) => a + b.alto, 0)
  const hoja = salida.addPage([ANCHO, alto])
  let y = alto
  bloques.forEach((b, i) => {
    b.dibujar(hoja, y)
    // Líneas del rótulo: bordes a los costados de los bloques nuevos y separación entre partes.
    if (i % 2 === 1) {
      hoja.drawLine({ start: { x: 0.25, y }, end: { x: 0.25, y: y - b.alto }, thickness: 0.5, color: negro })
      hoja.drawLine({ start: { x: ANCHO - 0.25, y }, end: { x: ANCHO - 0.25, y: y - b.alto }, thickness: 0.5, color: negro })
    }
    y -= b.alto
  })
}

/**
 * Dónde arranca (desde arriba, en pt) la línea "Pedido": es el último texto del agregado de Fácil Uno, que va en el
 * último stream de la página con su posición absoluta ("x y Tm" después del tamaño "Tf").
 * Si no se encuentra, se usa el corte de siempre (debajo del bloque del T&T).
 */
function lineaPedido(lib, pagina) {
  const doc = pagina.doc
  const streams = streamsDePagina(lib, doc, pagina)
  const agregado = streams.length > 1 ? streams[streams.length - 1] : ''
  let abajo = null
  for (const m of agregado.matchAll(/([\d.]+)\s+Tf[\s\S]*?1 0 0 1 [\d.-]+ ([\d.-]+) Tm/g)) {
    const tam = Number(m[1])
    const y = Number(m[2])
    if (abajo === null || y < abajo.y) abajo = { y, tam }
  }
  if (!abajo) return CORTES.pedido[0]
  const caja = pagina.getMediaBox()
  // Las mayúsculas llegan a ~0.75 del tamaño sobre la base: se corta apenas arriba, sin agarrar la línea de SKU de arriba.
  const desdeArriba = caja.y + caja.height - (abajo.y + 0.8 * abajo.tam)
  return Math.min(Math.max(desdeArriba, CORTES.pedido[0]), CORTES.pedido[1] - 10)
}

function ajustarTamano(fuente, texto, tam, max) {
  const ancho = fuente.widthOfTextAtSize(texto, tam)
  return ancho > max ? (tam * max) / ancho : tam
}
