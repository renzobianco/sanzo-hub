// Rótulos de Fácil Uno guardados en el Hub, en el bucket que ya existe para el Calendario
// (sanzo-content-media, ver supabase/migrations/003_content_media_storage.sql), así no hace falta otro SQL.
// rotulos/pendientes/ = subidos y sin imprimir; rotulos/impresos/ = ya impresos.
// El nombre lleva una parte al azar larga para que no se pueda adivinar el link.
import { supabase } from './supabase.js'

export const ROTULOS_BUCKET = 'sanzo-content-media'
export const PENDIENTES = 'rotulos/pendientes'
export const IMPRESOS = 'rotulos/impresos'
const bucket = () => supabase.storage.from(ROTULOS_BUCKET)

/** Lista una carpeta, del más nuevo al más viejo: [{ path, nombre, subido }]. */
export async function listarRotulos(carpeta) {
  const { data, error } = await bucket().list(carpeta, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } })
  if (error) throw error
  return (data || [])
    .filter((f) => f.name && f.name !== '.emptyFolderPlaceholder')
    .map((f) => ({
      path: `${carpeta}/${f.name}`,
      nombre: f.name.replace(/^\d+_[a-z0-9]+_/, '').replace(/\.pdf$/i, '').replace(/_+/g, ' ').trim(),
      subido: f.created_at,
    }))
}

/** `etiqueta`: de quién es (ej. "Lucía Fernández SZ-1042"); si no viene, queda el nombre del archivo. Devuelve el path. */
export async function subirRotulo(file, etiqueta) {
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) throw new Error(`${file.name} no es un PDF.`)
  const base = (etiqueta ? `${etiqueta}.pdf` : file.name).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const limpio = base.replace(/[^\w.-]+/g, '_').slice(-80)
  const azar = crypto.getRandomValues(new Uint32Array(3)).reduce((a, n) => a + n.toString(36), '')
  const path = `${PENDIENTES}/${Date.now()}_${azar}_${limpio}`
  const { error } = await bucket().upload(path, file, { contentType: 'application/pdf', upsert: false })
  if (error) throw error
  avisarCambio()
  return path
}

/** Para que la sección Rótulos se actualice cuando se sube uno desde un pedido. */
export const EVENTO_ROTULOS = 'sanzo-rotulos-cambio'
export function avisarCambio() {
  window.dispatchEvent(new Event(EVENTO_ROTULOS))
}

export async function bajarRotulo(path) {
  const { data, error } = await bucket().download(path)
  if (error) throw error
  return data
}

export const aImpresos = (path) => path.replace(`${PENDIENTES}/`, `${IMPRESOS}/`)

export async function marcarImpreso(path) {
  const { error } = await bucket().move(path, aImpresos(path))
  if (error) throw error
}

export async function borrarRotulos(paths) {
  if (!paths.length) return
  const { error } = await bucket().remove(paths)
  if (error) throw error
}

// Fácil Uno agrega después de cada rótulo una hoja A4 "RESUMEN DE SKU DESPACHADOS" que no hace falta imprimir.
const RESUMEN = 'RESUMEN DE SKU DESPACHADOS'
const RESUMEN_HEX = [...RESUMEN].map((c) => c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')).join('')

function textoDePagina(lib, doc, pagina) {
  const { PDFArray, PDFRawStream, decodePDFRawStream } = lib
  const c = pagina.node.Contents()
  if (!c) return ''
  const streams = c instanceof PDFArray ? c.asArray().map((r) => doc.context.lookup(r)) : [c]
  let txt = ''
  for (const st of streams) {
    if (!(st instanceof PDFRawStream)) continue
    try {
      txt += new TextDecoder('latin1').decode(decodePDFRawStream(st).decode())
    } catch {
      // un stream que no se puede leer: se deja la página
    }
  }
  return txt
}

const esResumen = (txt) => txt.includes(RESUMEN) || txt.toUpperCase().includes(RESUMEN_HEX)

// Código de seguimiento de Correo Argentino impreso en el rótulo: "T&T HC583605805AR".
const RE_SEGUIMIENTO = /T&T\s+([A-Z]{2}\d{9}[A-Z]{2})/
// Número de seguimiento de Fácil Uno, impreso como "TN 201311A69ALLCGC001" (su página: facil.uno/seguimiento/…).
const RE_FACIL = /^TN\s+([A-Z0-9]{12,30})$/

/** Textos sueltos de una página (los "(...)" de los operadores Tj/TJ). */
function textosDePagina(lib, doc, pagina) {
  return [...textoDePagina(lib, doc, pagina).matchAll(/\(((?:\\.|[^\\)])*)\)/g)].map((m) => m[1].replace(/\\(.)/g, '$1'))
}

const normalizar = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const esCodigoCorreo = (c) => /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(String(c || ''))

/** Qué parte de las palabras del nombre (de más de 2 letras) aparecen en el texto del rótulo: 0 a 1. */
function parecido(nombre, texto) {
  const palabras = normalizar(nombre).split(/\s+/).filter((w) => w.length > 2)
  if (!palabras.length) return 1
  return palabras.filter((w) => texto.includes(w)).length / palabras.length
}

/**
 * Lee el código de seguimiento del PDF del rótulo de Fácil Uno: { codigo, facil, coincide }
 * (codigo = el de Correo Argentino; facil = el número de seguimiento de Fácil Uno).
 * Si el PDF trae varios rótulos, elige el del destinatario que más se parece a `nombre`.
 * `coincide` es false cuando el rótulo es de otra persona (ej. se subió el PDF equivocado):
 * en ese caso no se devuelve código, para no mandarle a un cliente el seguimiento de otro.
 */
export async function leerSeguimiento(file, nombre = '') {
  try {
    const lib = await import('pdf-lib')
    const doc = await lib.PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true })
    const rotulos = []
    for (const pagina of doc.getPages()) {
      const textos = textosDePagina(lib, doc, pagina)
      const codigo = textos.map((t) => RE_SEGUIMIENTO.exec(t)?.[1]).find(Boolean)
      const facil = textos.map((t) => RE_FACIL.exec(t.trim())?.[1]).find(Boolean) || ''
      if (codigo) rotulos.push({ codigo, facil, nota: parecido(nombre, normalizar(textos.join(' '))) })
    }
    if (!rotulos.length) return { codigo: '', facil: '', coincide: true }
    const mejor = Math.max(...rotulos.map((r) => r.nota))
    if (mejor < 0.5) return { codigo: '', facil: '', coincide: false }
    const elegidos = rotulos.filter((r) => r.nota === mejor)
    const distintos = [...new Set(elegidos.map((r) => r.codigo))]
    if (distintos.length !== 1) return { codigo: '', facil: '', coincide: true }
    return { codigo: distintos[0], facil: elegidos[0].facil, coincide: true }
  } catch {
    return { codigo: '', facil: '', coincide: true }
  }
}

/** Junta varios PDFs en uno solo (para imprimir todo de una), sin las hojas de resumen de Fácil Uno. */
export async function unirPdfs(blobs) {
  const lib = await import('pdf-lib')
  const salida = await lib.PDFDocument.create()
  for (const b of blobs) {
    const doc = await lib.PDFDocument.load(await b.arrayBuffer(), { ignoreEncryption: true })
    const todas = doc.getPageIndices()
    const sinResumen = todas.filter((i) => !esResumen(textoDePagina(lib, doc, doc.getPage(i))))
    // Si todo fuera "resumen" (no debería), se deja el PDF entero.
    const paginas = await salida.copyPages(doc, sinResumen.length ? sinResumen : todas)
    paginas.forEach((p) => salida.addPage(p))
  }
  return new Blob([await salida.save()], { type: 'application/pdf' })
}
