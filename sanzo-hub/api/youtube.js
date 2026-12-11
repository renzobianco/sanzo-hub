// Recomendados de música para el reproductor del Inicio (src/components/Musica.jsx).
//
// Busca en YouTube, entre lo subido este mes, playlists largas del estilo que le
// aparecen a Santino en su YouTube (playlists para concentrarse, R&B de noche,
// house al atardecer, neo soul, jazz hiphop en vinilo, sesiones lofi de discos…)
// y devuelve las más vistas. Así la lista "Recomendados" se renueva sola.
// No usa ninguna cuenta ni clave: lee la página pública de resultados.
// Vercel la guarda 6 horas (s-maxage) para no consultar en cada visita.

const BUSQUEDAS = [
  'playlist to focus',
  'deep work lock in playlist',
  'late night vibes r&b playlist',
  'house music sunset mix',
  'chill neo soul lounge mix',
  'jazz hiphop vinyl playlist',
  'lofi living room vinyl session',
  'night ride playlist',
  'relaxed rap vinyl',
  'chill rap playlist 2026',
]
// "Este mes" + "Video" en los filtros de YouTube.
const FILTRO = 'EgQIBBAB'
const MIN_SEGUNDOS = 25 * 60
const MAX = 30

function segundos(txt) {
  if (!txt) return 0
  return txt.split(':').reduce((a, n) => a * 60 + Number(n || 0), 0)
}
function vistas(txt) {
  const n = String(txt || '').replace(/[^\d]/g, '')
  return n ? Number(n) : 0
}

// Recorre el JSON de la página y junta todos los videoRenderer.
function juntarVideos(nodo, out) {
  if (!nodo || typeof nodo !== 'object') return
  if (Array.isArray(nodo)) return nodo.forEach((x) => juntarVideos(x, out))
  if (nodo.videoRenderer?.videoId) out.push(nodo.videoRenderer)
  for (const k in nodo) if (k !== 'videoRenderer') juntarVideos(nodo[k], out)
}

async function buscar(q, filtro = FILTRO) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=${filtro}&hl=es&gl=AR`
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'es-AR,es;q=0.9' } })
  if (!r.ok) return []
  const html = await r.text()
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)
  if (!m) return []
  const videos = []
  juntarVideos(JSON.parse(m[1]), videos)
  return videos.map((v) => ({
    id: v.videoId,
    nombre: v.title?.runs?.map((x) => x.text).join('') || '',
    canal: v.ownerText?.runs?.[0]?.text || '',
    dur: segundos(v.lengthText?.simpleText),
    vistas: vistas(v.viewCountText?.simpleText),
  }))
}

// Filtro "Video" solo, para el buscador del reproductor.
const SOLO_VIDEOS = 'EgIQAQ%3D%3D'

export default async function handler(req, res) {
  // ?q=… → buscador del mini YouTube: lo que encuentre, de cualquier fecha y duración.
  const q = new URL(req.url, 'http://hub').searchParams.get('q')?.trim().slice(0, 120)
  if (q) {
    const videos = await buscar(q, SOLO_VIDEOS).catch(() => null)
    res.statusCode = videos ? 200 : 502
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 's-maxage=3600')
    return res.end(JSON.stringify({ videos: (videos || []).slice(0, 20).map((v) => ({ id: v.id, nombre: v.nombre, canal: v.canal, dur: v.dur })) }))
  }
  const vistos = new Set()
  const todos = []
  const resultados = await Promise.all(BUSQUEDAS.map((q) => buscar(q).catch(() => [])))
  // Se intercalan las búsquedas para que haya variedad de estilos arriba.
  const porBusqueda = resultados.map((lista) =>
    lista.filter((v) => v.dur >= MIN_SEGUNDOS && v.vistas >= 5000).sort((a, b) => b.vistas - a.vistas),
  )
  for (let i = 0; todos.length < MAX && porBusqueda.some((l) => l[i]); i++) {
    for (const l of porBusqueda) {
      const v = l[i]
      if (v && !vistos.has(v.id) && todos.length < MAX) {
        vistos.add(v.id)
        todos.push({ id: v.id, nombre: v.canal ? `${v.nombre} · ${v.canal}` : v.nombre })
      }
    }
  }
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', todos.length ? 's-maxage=21600, stale-while-revalidate=86400' : 's-maxage=300')
  res.end(JSON.stringify({ sets: todos, at: new Date().toISOString() }))
}
