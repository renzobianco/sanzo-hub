// Stickers del agente de WhatsApp: los propios de Sanzo, los mismos que mandan desde el celu (Santino, 2026-12-14:
// "son los que ya usamos" y "vamos agregando a medida que pasa el tiempo").
// Cada sticker es una nota tipo 'wa-sticker' { situacion, url } y la imagen va al bucket del Calendario (carpeta stickers/).
// Las situaciones nuevas que agregan ellos son notas tipo 'wa-situacion' { clave, nombre, cuando }.
import { supabase, MEDIA_BUCKET } from './supabase.js'

export { situacionesStickers, stickerDe } from './situacionesWa.js'

export const claveSituacion = (nombre) =>
  String(nombre || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z ]/g, '')
    .trim()
    .split(/\s+/)
    .map((w, i) => (i ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()))
    .join('')
    .slice(0, 20)

/** Lo pasa al formato que pide WhatsApp: webp de 512x512, fondo transparente, menos de 100 KB. */
export async function aFormatoSticker(src) {
  const img = await new Promise((ok, mal) => {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.onload = () => ok(i)
    i.onerror = () => mal(new Error('No se pudo abrir la imagen'))
    i.src = src instanceof Blob ? URL.createObjectURL(src) : src
  })
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const k = Math.min(512 / img.width, 512 / img.height)
  const w = img.width * k
  const h = img.height * k
  c.getContext('2d').drawImage(img, (512 - w) / 2, (512 - h) / 2, w, h)
  for (const q of [0.9, 0.75, 0.6, 0.45, 0.3]) {
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/webp', q))
    if (blob && blob.type === 'image/webp' && blob.size < 100 * 1024) return blob
  }
  throw new Error('No se pudo achicar el sticker a menos de 100 KB')
}

export async function subirSticker(blob) {
  const azar = crypto.getRandomValues(new Uint32Array(3)).reduce((a, n) => a + n.toString(36), '')
  const path = `stickers/${azar}.webp`
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, { contentType: 'image/webp', upsert: false })
  if (error) throw error
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl
}
