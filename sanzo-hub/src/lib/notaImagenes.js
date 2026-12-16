// Imágenes de las Notas: se achican y se suben al bucket del Calendario (sanzo-content-media), carpeta notas/.
// En la nota queda solo el link. En el modo prueba no se sube nada: queda la imagen en la memoria.
import { supabase } from './supabase.js'
import { modoPrueba } from './modoPrueba.js'
import { uid } from '../utils/format.js'

const BUCKET = 'sanzo-content-media'
const MAXIMO = 1800 // lado más largo, en píxeles: se tiene que poder leer una captura

async function achicar(file) {
  const img = await createImageBitmap(file)
  const escala = Math.min(1, MAXIMO / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * escala)
  canvas.height = Math.round(img.height * escala)
  const ctx = canvas.getContext('2d')
  // Fondo blanco: los PNG transparentes si no salen negros al pasarlos a JPG.
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo leer la imagen.'))), 'image/jpeg', 0.88))
}

export async function subirImagenNota(file) {
  const blob = await achicar(file)
  if (modoPrueba) return URL.createObjectURL(blob)
  const path = `notas/${Date.now()}_${uid()}.jpg`
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: false })
  if (error) throw error
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
