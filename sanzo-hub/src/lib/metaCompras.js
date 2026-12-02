// Compras confirmadas a mano (transferencia o "a coordinar") → Meta, por la API de Conversiones de la web
// (sanzo-web /api/meta/compra). Las de Mercado Pago ya salen solas desde el webhook. Mismo event_id
// purchase_<número>: si se manda dos veces, Meta la cuenta una sola.

const WEB = (import.meta.env.VITE_WEB_URL || 'https://sanzo-web.vercel.app').replace(/\/+$/, '')

export async function avisarCompraAMeta(numero) {
  try {
    const res = await fetch(`${WEB}/api/meta/compra`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero }),
    })
    const r = await res.json().catch(() => ({}))
    if (!r.ok) console.warn(`[meta] Compra ${numero} no llegó a Meta: ${r.error || res.status}`)
    return !!r.ok
  } catch (e) {
    console.warn(`[meta] Compra ${numero} no llegó a Meta`, e)
    return false
  }
}
