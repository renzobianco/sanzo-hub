// Manda una publicación del Calendario a Buffer, red por red. La usan el Calendario, «Para tu OK» y la programación sola.
import { NETWORKS } from '../data/defaults.js'
import { marcaDe, nombreMarca } from './rubro.js'
import { getStoredChannels, channelForNetwork, scheduleChannelPost, bufferCaption } from './buffer.js'

export const nombreRed = (key) => NETWORKS.find((n) => n.key === key)?.label || key

/**
 * No repite las redes que ya tienen la publicación en Buffer (por ejemplo, si solo falló Facebook).
 * Devuelve { ok: [{ network, id, cuenta }], fail: ['Red: motivo'] }. No cambia la publicación: lo hace quien la llama.
 */
export async function programarPost(post, channels = getStoredChannels()) {
  const hechas = new Set((post.bufferPostIds || []).map((bp) => bp.network))
  const dueAtISO = new Date(`${post.date}T${post.time}:00`).toISOString()
  const ok = []
  const fail = []
  for (const net of (post.networks || []).filter((n) => !hechas.has(n))) {
    const channel = channelForNetwork(channels, net, marcaDe(post))
    if (!channel) {
      fail.push(`${nombreRed(net)} de ${nombreMarca(marcaDe(post))} no está elegido en Ajustes (Conexión con Buffer)`)
      continue
    }
    try {
      const bp = await scheduleChannelPost({ channel, text: bufferCaption(post), dueAtISO, post })
      ok.push({ network: net, id: bp.id, cuenta: channel.cuenta || 1 })
    } catch (e) {
      fail.push(`${nombreRed(net)}: ${e.friendly || e.message}`)
    }
  }
  return { ok, fail }
}
