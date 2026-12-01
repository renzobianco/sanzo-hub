// Rótulos de Fácil Uno guardados en el Hub (bucket privado sanzo-rotulos, ver supabase/migrations/008_rotulos_storage.sql).
// pendientes/ = subidos y sin imprimir; impresos/ = ya impresos.
import { supabase } from './supabase.js'

export const ROTULOS_BUCKET = 'sanzo-rotulos'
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
  const path = `pendientes/${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${limpio}`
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

export async function marcarImpreso(path) {
  const { error } = await bucket().move(path, path.replace(/^pendientes\//, 'impresos/'))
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
