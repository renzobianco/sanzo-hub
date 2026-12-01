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

/** Junta varios PDFs en uno solo (para imprimir todo de una). */
export async function unirPdfs(blobs) {
  const { PDFDocument } = await import('pdf-lib')
  const salida = await PDFDocument.create()
  for (const b of blobs) {
    const doc = await PDFDocument.load(await b.arrayBuffer(), { ignoreEncryption: true })
    const paginas = await salida.copyPages(doc, doc.getPageIndices())
    paginas.forEach((p) => salida.addPage(p))
  }
  return new Blob([await salida.save()], { type: 'application/pdf' })
}
