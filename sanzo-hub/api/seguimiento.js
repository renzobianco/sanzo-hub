// Estado de los envíos de Fácil Uno, para marcar solos los que ya llegaron.
// GET /api/seguimiento?codigos=AAA,BBB → { estados: { AAA: { estado, evento, fecha } } }
// Lee la página pública de seguimiento de Fácil Uno (la misma que le mandamos al cliente):
// el estado ("En camino", "En sucursal", "Entregado"…) y el último movimiento del recorrido.

const MAX = 40
const limpiar = (t) =>
  String(t || '')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim()

async function estadoDe(codigo) {
  const r = await fetch(`https://www.facil.uno/seguimiento/${encodeURIComponent(codigo.toLowerCase())}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Sanzo Hub)' },
  })
  if (!r.ok) return { error: `Fácil Uno respondió ${r.status}` }
  const html = await r.text()
  const estado = limpiar(html.match(/<h1[^>]*>([^<]+)<\/h1>/)?.[1])
  const ultimo = html.match(/Recorrido del envío<\/h2>[\s\S]*?<p[^>]*>([^<]+)<\/p><p[^>]*>([^<]+)<\/p>/)
  return { estado, evento: limpiar(ultimo?.[1]), fecha: limpiar(ultimo?.[2]) }
}

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams
  const codigos = [...new Set(String(q.get('codigos') || '').split(','))]
    .map((c) => c.trim())
    .filter((c) => /^[A-Z0-9]{8,30}$/i.test(c))
    .slice(0, MAX)
  const estados = {}
  await Promise.all(
    codigos.map(async (c) => {
      try {
        estados[c] = await estadoDe(c)
      } catch (e) {
        estados[c] = { error: e.message }
      }
    }),
  )
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 's-maxage=600')
  res.end(JSON.stringify({ estados }))
}
