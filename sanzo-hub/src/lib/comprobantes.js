// Comprobantes de transferencia de los pedidos web. Los sube el cliente en la web (/gracias,
// sanzo-web/app/api/comprobante) o nosotros desde Pedidos web si lo mandó por WhatsApp.
// Van al bucket que ya existe para el Calendario (sanzo-content-media, carpeta comprobantes/), sin SQL nuevo.
// En el pedido quedan en payload.comprobantes: [{ url, tipo: 'imagen' | 'pdf', nombre, subidoAt, por? }].
import { supabase, MEDIA_BUCKET } from './supabase.js'

const TIPOS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'application/pdf': 'pdf',
}

export const esPdf = (c) => c?.tipo === 'pdf' || /\.pdf($|\?)/i.test(c?.url || '')

/** Sube el archivo y devuelve el comprobante para sumar al pedido. */
export async function subirComprobante(file, numero, por) {
  const ext = TIPOS[file.type] || (/\.pdf$/i.test(file.name) ? 'pdf' : null)
  if (!ext) throw new Error(`${file.name}: subí una foto o un PDF.`)
  if (file.size > 20 * 1024 * 1024) throw new Error('El archivo pesa más de 20 MB.')
  const azar = crypto.getRandomValues(new Uint32Array(4)).reduce((a, n) => a + n.toString(36), '')
  const path = `comprobantes/${new Date().toISOString().slice(0, 7)}/${numero}_${azar}.${ext}`
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, file, { contentType: ext === 'pdf' ? 'application/pdf' : file.type, upsert: false })
  if (error) throw error
  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path)
  return { url: data.publicUrl, tipo: ext === 'pdf' ? 'pdf' : 'imagen', nombre: file.name, subidoAt: new Date().toISOString(), ...(por ? { por } : {}) }
}
