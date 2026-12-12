// Lectura del texto de los PDF de rótulos de Fácil Uno (sin depender de Supabase, para poder probarlo aparte).

// Fácil Uno agrega después de cada rótulo una hoja A4 "RESUMEN DE SKU DESPACHADOS" que no hace falta imprimir.
const RESUMEN = 'RESUMEN DE SKU DESPACHADOS'
const RESUMEN_HEX = [...RESUMEN].map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')).join('')

/** Texto crudo de cada stream de contenido de la página, en orden. */
export function streamsDePagina(lib, doc, pagina) {
  const { PDFArray, PDFRawStream, decodePDFRawStream } = lib
  const c = pagina.node.Contents()
  if (!c) return []
  const streams = c instanceof PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : [c]
  return streams.map((st) => {
    if (!(st instanceof PDFRawStream)) return ''
    try {
      return new TextDecoder('latin1').decode(decodePDFRawStream(st).decode())
    } catch {
      return '' // un stream que no se puede leer: se deja la página
    }
  })
}

export function textoDePagina(lib, doc, pagina) {
  return streamsDePagina(lib, doc, pagina).join('')
}

export const esResumen = (txt) => txt.includes(RESUMEN) || txt.toUpperCase().includes(RESUMEN_HEX)

// Código de seguimiento de Correo Argentino impreso en el rótulo: "T&T HC583605805AR".
export const RE_SEGUIMIENTO = /T&T\s+([A-Z]{2}\d{9}[A-Z]{2})/
// Número de seguimiento de Fácil Uno, impreso como "TN 201311A69ALLCGC001" (su página: facil.uno/seguimiento/…).
export const RE_FACIL = /^TN\s+([A-Z0-9]{12,30})$/

// Escapes de un string de PDF: \\n, \\(, \\\\ y los octales (\\355 = í), que es como vienen los nombres con tilde.
const ESCAPES = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }
export const desescapar = (s) => s.replace(/\\([0-7]{1,3}|[\s\S])/g, (_, c) => (/^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : (ESCAPES[c] ?? c)))

/** Textos sueltos de una página (los "(...)" de los operadores Tj/TJ). */
export function textosDePagina(lib, doc, pagina) {
  return [...textoDePagina(lib, doc, pagina).matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map((m) => desescapar(m[1]).replace(/\u0000/g, ''))
}
