// Programa solo en Buffer lo que está "Listo para publicar" en el Calendario (pedido de Santino, 5 dic 2026).
// Mientras el búnker esté abierto en una compu que tenga la clave de Buffer, cada 10 minutos busca publicaciones
// "Listo para publicar" con archivo, con fecha de hoy o de los próximos 2 días y horario todavía por venir,
// y las carga en Buffer para su día y hora. Solo las "Listo para publicar": eso es el OK para publicar.
// Se prende en Calendario con «Programar solo en Buffer» (settings.bufferAuto = true; apagado de entrada).
import { useEffect, useRef } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { bufferReady } from '../lib/buffer.js'
import { programarPost } from '../lib/programar.js'
import { todayISO, addDays, fmtDate } from '../utils/format.js'

const DIAS_ANTES = 2
const CADA_MS = 10 * 60 * 1000
const hasAsset = (post) => Boolean(post.assetUrl) || (post.assetUrls?.length || 0) > 0

export function postsParaAuto(contentPosts, hoy = todayISO(), ahora = Date.now()) {
  const hasta = addDays(hoy, DIAS_ANTES)
  return (contentPosts || []).filter((p) => {
    if (p.status !== 'Listo para publicar' || !hasAsset(p)) return false
    if (!p.date || !p.time || !p.title?.trim() || !(p.networks || []).length) return false
    if (p.date < hoy || p.date > hasta) return false
    // Buffer no acepta horarios pasados: con menos de 5 minutos de margen ya no se intenta.
    if (new Date(`${p.date}T${p.time}:00`).getTime() < ahora + 5 * 60 * 1000) return false
    // Si otra compu la está programando ahora mismo, se espera.
    if (p.autoBufferAt && ahora - Date.parse(p.autoBufferAt) < 15 * 60 * 1000) return false
    return true
  })
}

export default function AutoBuffer() {
  const { state, updateItem, notify } = useApp()
  const ref = useRef({ state, corriendo: false })
  ref.current.state = state

  useEffect(() => {
    const correr = async () => {
      const { state: st } = ref.current
      if (ref.current.corriendo || st.settings.bufferAuto !== true || !bufferReady()) return
      const posts = postsParaAuto(st.contentPosts)
      if (!posts.length) return
      ref.current.corriendo = true
      try {
        for (const post of posts) {
          updateItem('contentPosts', post.id, { autoBufferAt: new Date().toISOString() })
          const { ok, fail } = await programarPost(post)
          if (ok.length) {
            updateItem('contentPosts', post.id, { status: 'Cargado en Buffer', bufferPostIds: [...(post.bufferPostIds || []), ...ok] })
            notify(`📅 "${post.title}" se programó sola en Buffer para el ${fmtDate(post.date)} a las ${post.time}${fail.length ? ` (falló: ${fail.join(' · ')})` : ''}`)
          } else if (fail.length) {
            notify(`No se pudo programar sola "${post.title}": ${fail.join(' · ')}`, 'error')
          }
        }
      } finally {
        ref.current.corriendo = false
      }
    }
    const t0 = setTimeout(correr, 20 * 1000)
    const t = setInterval(correr, CADA_MS)
    return () => {
      clearTimeout(t0)
      clearInterval(t)
    }
  }, [updateItem, notify])

  return null
}
