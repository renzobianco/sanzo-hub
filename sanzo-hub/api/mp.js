// Mercado Pago en el Hub: saldo de la cuenta y cuándo se libera la plata de cada cobro.
// GET /api/mp → { saldo: { disponible, noDisponible, total } | null, pagos: [...], egresos: [...], error? }
// egresos = lo que pagamos NOSOTROS con la cuenta (compras, envíos): sirve para estimar el saldo cuando MP no lo da.
// Usa MP_ACCESS_TOKEN (la misma clave que la web, sanzo-web). La clave vive solo en el servidor.

const API = 'https://api.mercadopago.com'
const DIAS = 45 // cobros de los últimos 45 días (alcanza para ver todo lo que falta liberar)

async function mp(path) {
  const r = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` } })
  const body = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(body.message || `Mercado Pago respondió ${r.status}`)
  return body
}

// El saldo no siempre está disponible para todas las cuentas: si falla, se sigue sin él.
async function saldo() {
  try {
    const yo = await mp('/users/me')
    const b = await mp(`/users/${yo.id}/mercadopago_account/balance`)
    const n = (v) => (v === undefined || v === null ? null : Number(v))
    return { disponible: n(b.available_balance), noDisponible: n(b.unavailable_balance), total: n(b.total_amount) }
  } catch (e) {
    console.error('mp saldo() falló:', e.message)
    return null
  }
}

async function pagos() {
  // Solo lo que COBRAMOS: la búsqueda también trae lo que pagamos nosotros con la cuenta
  // (compras en ML, envíos de MiCorreo), que no es plata que entra.
  const yo = await mp('/users/me')
  const desde = new Date(Date.now() - DIAS * 864e5).toISOString()
  const hasta = new Date().toISOString()
  const out = []
  const egresos = []
  for (let offset = 0; offset < 500; offset += 100) {
    const q = new URLSearchParams({ sort: 'date_created', criteria: 'desc', range: 'date_created', begin_date: desde, end_date: hasta, status: 'approved', limit: '100', offset: String(offset) })
    const r = await mp(`/v1/payments/search?${q}`)
    for (const p of r.results || []) {
      const cobrador = p.collector_id ?? p.collector?.id
      if (cobrador != null && String(cobrador) !== String(yo.id)) {
        if (String(p.payer?.id ?? '') === String(yo.id) && Number(p.transaction_amount) > 0) {
          egresos.push({ id: p.id, fecha: p.date_approved || p.date_created, monto: Number(p.transaction_amount) || 0, detalle: p.description || '' })
        }
        continue
      }
      if (!(Number(p.transaction_amount) > 0)) continue
      out.push({
        id: p.id,
        fecha: p.date_approved || p.date_created,
        monto: Number(p.transaction_amount) || 0,
        neto: Number(p.transaction_details?.net_received_amount) || 0,
        liberaEl: p.money_release_date || null,
        liberado: p.money_release_status === 'released' || (p.money_release_date && Date.parse(p.money_release_date) <= Date.now()),
        pedido: p.external_reference || '',
        detalle: p.description || '',
        medio: p.payment_method_id || '',
        // regular_payment = cobro de una venta (web o ML). Las transferencias que entran (money_transfer,
        // account_fund) no son liquidaciones de ventas.
        tipo: p.operation_type || '',
      })
    }
    if ((r.results || []).length < 100) break
  }
  return { cobros: out, egresos }
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  if (!process.env.MP_ACCESS_TOKEN) {
    res.statusCode = 200
    res.end(JSON.stringify({ error: 'sin_clave', saldo: null, pagos: [], egresos: [] }))
    return
  }
  try {
    const [s, p] = await Promise.all([saldo(), pagos()])
    res.statusCode = 200
    res.setHeader('Cache-Control', 'private, max-age=120')
    res.end(JSON.stringify({ saldo: s, pagos: p.cobros, egresos: p.egresos }))
  } catch (e) {
    res.statusCode = 502
    res.end(JSON.stringify({ error: e.message, saldo: null, pagos: [] }))
  }
}
