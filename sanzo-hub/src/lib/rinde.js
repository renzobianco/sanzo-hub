// "¿Subo, mantengo o bajo?": cruza el gasto de cada anuncio en Meta con las
// ventas REALES del hub (pedidos web pagados que llegaron con la etiqueta del
// anuncio en el link) y lo compara con lo que deja cada venta.
//
// Cómo se sabe de qué anuncio vino un pedido: la web guarda con el pedido los
// utm_* del link del anuncio (meta.utm). En los links de Sanzo:
//   utm_source=meta, utm_medium=paid, utm_id = campaña, utm_term = conjunto,
//   utm_content = el anuncio ("d-3x2", "b-mano", "imagen"...).
// Primero se busca el conjunto por utm_term y, dentro, el anuncio cuyo nombre
// contiene utm_content. Si no se encuentra, la línea sale del utm_campaign o
// de lo que compró.

import { num, saleTotal } from '../utils/calc.js'
import { lineOfProduct, packagingPerLine } from '../utils/calc.js'

// "¿Cómo nos conoció?": la web lo pregunta en el checkout (cliente.comoNosConociste) y en Ventas se carga a mano (venta.origen).
// Mismos valores que sanzo-web/data/products.ts (comoNosConociste).
export const ORIGENES = [
  { valor: 'anuncio', texto: 'Anuncio' },
  { valor: 'instagram', texto: 'Instagram' },
  { valor: 'tiktok', texto: 'TikTok' },
  { valor: 'recomendacion', texto: 'Recomendación' },
  { valor: 'otro', texto: 'Otro' },
]

export const RINDE_LINES = [
  { key: 'chapitas', label: 'Chapitas' },
  { key: 'kits', label: 'Kit y otros productos' },
]

// Línea de un anuncio/conjunto por su nombre (mismo criterio que Neto por línea).
export function lineOfAdName(...names) {
  const txt = names.filter(Boolean).join(' ')
  if (/chapit/i.test(txt)) return 'chapitas'
  return 'kits'
}

const slug = (s = '') =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

// Fecha de Argentina (UTC-3) de un timestamp ISO.
const arDay = (iso) => (iso ? new Date(Date.parse(iso) - 3 * 3600e3).toISOString().slice(0, 10) : '')

export function isAdOrder(o) {
  const u = o?.meta?.utm || {}
  return /^(meta|fb|facebook|ig|instagram)$/i.test(u.utm_source || '') && /paid|cpc|ads?/i.test(u.utm_medium || '')
}

const isPaid = (o) => o.aplicado || o.estado === 'pagado'
const isOpenUnpaid = (o) => !isPaid(o) && ['pendiente_pago', 'rechazado', 'transferencia', 'a_coordinar'].includes(o.estado)

// A qué anuncio y línea corresponde un pedido que vino de un anuncio.
function matchOrder(o, ads) {
  const u = o.meta?.utm || {}
  const content = slug(u.utm_content)
  const inAdset = u.utm_term ? ads.filter((a) => a.adsetId === u.utm_term) : []
  const pool = inAdset.length ? inAdset : ads
  const ad = content ? pool.find((a) => slug(a.name).includes(content)) || null : null
  let line = ad?.line || (inAdset[0] && inAdset[0].line)
  if (!line && /chapit/i.test(u.utm_campaign || '')) line = 'chapitas'
  if (!line) {
    const items = o.items || []
    line = items.length && items.every((i) => /chapit/i.test(i.nombre || '')) ? 'chapitas' : 'kits'
  }
  return { ad, line }
}

// Lo que deja un pedido: lo cobrado menos material y packaging de cada cosa.
// (Sin comisión de Mercado Pago ni envío, igual que el neto del Inicio.)
function orderMargin(sales, costUnit, pack) {
  let m = 0
  for (const s of sales) {
    const q = num(s.qty)
    m += saleTotal(s) - num(s.shipping) - q * (costUnit.get(s.productId) || 0) - q * num(pack[lineOfProduct(s.productId)])
  }
  return m
}

// Comisiones de Mercado Pago (% sin IVA), según cómo pagó. Se editan en "Cómo decide" (settings.comisionesMP).
// Valores que pasó Santino del panel de MP (1 dic 2026). MP les suma el IVA (21%). Transferencias: sin comisión.
export const IVA = 0.21
export const COMISIONES_MP_DEFAULT = { debito: 2.75, credito: 4.19, prepaga: 3.5, dinero: 2.75 }
export const MEDIOS_MP = [
  { key: 'credito', label: 'Tarjeta de crédito' },
  { key: 'debito', label: 'Tarjeta de débito' },
  { key: 'prepaga', label: 'Tarjeta prepaga' },
  { key: 'dinero', label: 'Dinero en cuenta de MP' },
]
export function comisionesMP(settings) {
  const g = settings?.comisionesMP || {}
  const out = {}
  for (const { key } of MEDIOS_MP) {
    const v = Number(g[key])
    out[key] = Number.isFinite(v) && v >= 0 ? v : COMISIONES_MP_DEFAULT[key]
  }
  return out
}
// Qué tipo de pago fue, por el medio que guarda Mercado Pago (pago.medio). Si no se sabe, crédito (lo más caro).
function tipoPagoMP(o) {
  const m = String(o?.pago?.medio || '').toLowerCase()
  if (m === 'account_money') return 'dinero'
  if (/^deb|maestro|cabal_?deb/.test(m)) return 'debito'
  if (/prepa/.test(m)) return 'prepaga'
  return 'credito'
}
const pagaComision = (o) => !!o && !(o.medioPago === 'transferencia' || o.pago?.manual || o.estado === 'transferencia')
// Comisión de un pedido en pesos, con IVA.
const orderFee = (o, tabla) => (pagaComision(o) ? num(o.total) * (tabla[tipoPagoMP(o)] / 100) * (1 + IVA) : 0)
// Lo mismo para usar desde afuera (Neto por línea del Inicio), con la tabla de comisiones de settings.
export const comisionPedidoMP = (o, settings) => orderFee(o, comisionesMP(settings))

// Ventas sin etiqueta de anuncio: 'anuncios' = se cuentan como de anuncios (mientras casi todo venga de ahí);
// 'aparte' = no cuentan. Se cambia en "Cómo decide".
export const sinEtiquetaModo = (settings) => (settings?.adsSinEtiqueta === 'aparte' ? 'aparte' : 'anuncios')

// Margen "típico" de una venta de cada línea, cuando todavía no hay ventas reales para promediar.
function typicalMargin(line, products, costUnit, pack, pctMP = 0) {
  // pctMP: % de comisión con IVA (se estima con crédito, lo más caro)
  const p = (id) => products.find((x) => x.id === id)
  if (line === 'chapitas') {
    // El 3x2: 3 chapitas por el precio de 2.
    const precio = num(p('chapita')?.priceARS) || 8000
    return 2 * precio * (1 - pctMP / 100) - 3 * ((costUnit.get('chapita') || 0) + num(pack.chapitas))
  }
  const kit = p('kit')
  return num(kit?.priceARS) * (1 - pctMP / 100) - (costUnit.get('kit') || 0) - num(pack.kits)
}

// Semáforo. m = margen por venta, cpa = costo por venta real.
// Reglas (en este orden):
//  1. Gastó menos de lo que deja 1 venta y no vendió → "Esperar": es pronto para juzgar.
//  2. Sin ventas y ya gastó 2 ventas o más → Pausar.
//  3. Sin ventas y gastó entre 1 y 2 ventas → Bajar.
//  4. Cada venta cuesta 70% del margen o menos (y 2+ ventas) → Subir 20%.
//  5. Cada venta cuesta menos que el margen → Mantener.
//  6. Cada venta cuesta hasta 1,5 veces el margen → Bajar.
//  7. Más que eso → Pausar.
export function decide({ spend, sales, margin }) {
  const cpa = sales ? spend / sales : null
  const ventasGastadas = margin > 0 ? spend / margin : 0
  if (!sales && ventasGastadas < 1)
    return { key: 'esperar', label: 'Esperar', color: 'gris', why: `Todavía gastó menos de lo que deja una venta: es pronto para decidir. Dejalo correr igual.` }
  if (!sales && ventasGastadas >= 2)
    return { key: 'pausar', label: 'Pausar', color: 'rojo', why: `Gastó lo que dejarían ${fmtVentas(ventasGastadas)} y no trajo ninguna venta pagada.` }
  if (!sales) return { key: 'bajar', label: 'Bajar', color: 'naranja', why: `Ya gastó lo que deja más de una venta y todavía no vendió. Bajale o cambiale el anuncio.` }
  const ratio = cpa / margin
  if (ratio <= 0.7 && sales >= 2)
    return { key: 'subir', label: 'Subir 20%', color: 'verde', why: `Cada venta cuesta ${pct(ratio)} de lo que deja: sobra margen. Subí 20% y volvé a mirar en 3 días.` }
  if (ratio <= 0.7)
    return { key: 'mantener', label: 'Mantener', color: 'verde', why: `Rinde bien, pero con una sola venta todavía puede ser suerte. Esperá a la segunda antes de subir.` }
  if (ratio <= 1)
    return { key: 'mantener', label: 'Mantener', color: 'amarillo', why: `Gana plata, pero cada venta se come ${pct(ratio)} de lo que deja. No lo subas todavía.` }
  if (ratio <= 1.5)
    return { key: 'bajar', label: 'Bajar 20%', color: 'naranja', why: `Cada venta cuesta más de lo que deja (${pct(ratio)}): hoy pierde un poco por venta.` }
  return { key: 'pausar', label: 'Pausar', color: 'rojo', why: `Cada venta cuesta ${fmtVeces(ratio)} lo que deja: pierde plata con cada una.` }
}

const pct = (r) => `${Math.round(r * 100)}%`
const fmtVentas = (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('es-AR')
const fmtVeces = (r) => `${(Math.round(r * 10) / 10).toLocaleString('es-AR')} veces`

// ads: [{ id, name, adsetId, adset, campaign, status, thumb, s: summarize(...) }]
// Devuelve por línea: gasto, ventas reales, margen, costo por venta, ventas por semana necesarias y semáforo,
// más el detalle por anuncio y las ventas del período que no vinieron con etiqueta de anuncio.
export function analyzeAds({ ads, range, state }) {
  const rate = num(state.settings?.exchangeRate)
  const products = state.products || []
  const costUnit = new Map(products.map((p) => [p.id, num(p.costUSD) * rate]))
  const pack = packagingPerLine(state.settings)
  const days = Math.max(1, Math.round((Date.parse(range.until) - Date.parse(range.since)) / 864e5) + 1)
  const inRange = (d) => d && d >= range.since && d <= range.until
  const tablaMP = comisionesMP(state.settings)
  const pctMP = tablaMP.credito * (1 + IVA)
  const modo = sinEtiquetaModo(state.settings)
  const ordersById = new Map((state.webOrders || []).map((o) => [o.id, o]))

  const withLine = ads.map((a) => ({ ...a, line: lineOfAdName(a.name, a.adset, a.campaign) }))
  const salesByOrder = new Map()
  for (const s of state.sales || []) {
    if (!s.webOrderId) continue
    if (!salesByOrder.has(s.webOrderId)) salesByOrder.set(s.webOrderId, [])
    salesByOrder.get(s.webOrderId).push(s)
  }

  const byAd = new Map(withLine.map((a) => [a.id, { sales: 0, ars: 0, unpaid: 0 }]))
  const lines = Object.fromEntries(
    RINDE_LINES.map((l) => [l.key, { ...l, spend: 0, sales: 0, salesTagged: 0, salesUntagged: 0, ars: 0, marginSum: 0, feeSum: 0, unpaid: 0, unpaidARS: 0, ads: [], orders: [] }]),
  )
  const attributedOrders = new Set()
  // Un pago rechazado que la misma persona después pagó no cuenta como "sin pagar".
  const who = (o) => String(o.cliente?.email || o.cliente?.celular || o.cliente?.nombre || '').trim().toLowerCase()
  const paidBy = new Set((state.webOrders || []).filter(isPaid).map(who).filter(Boolean))
  for (const o of state.webOrders || []) {
    if (!isAdOrder(o)) continue
    const ventas = salesByOrder.get(o.id) || []
    const day = ventas[0]?.date || arDay(o.createdAt)
    if (!inRange(day)) continue
    // Lo que se marcó a mano en Ventas ("Nos conoció por...") manda: si dice Instagram, TikTok, etc., no es del anuncio aunque traiga el link.
    const marcado = ventas.map((v) => v.origen).find(Boolean)
    if (marcado && marcado !== 'anuncio') continue
    const { ad, line } = matchOrder(o, withLine)
    const L = lines[line]
    if (isPaid(o)) {
      attributedOrders.add(o.id)
      const fee = orderFee(o, tablaMP)
      const m = ventas.length ? orderMargin(ventas, costUnit, pack) - fee : null
      L.sales += 1
      L.salesTagged += 1
      L.ars += num(o.total)
      L.feeSum += fee
      if (m !== null) L.marginSum += m
      else L.marginSum += typicalMargin(line, products, costUnit, pack, pctMP)
      L.orders.push({ id: o.numero || o.id, day, total: num(o.total), margin: m, ad: ad?.name || o.meta?.utm?.utm_content || '' })
      if (ad) {
        byAd.get(ad.id).sales += 1
        byAd.get(ad.id).ars += num(o.total)
      }
    } else if (isOpenUnpaid(o) && !paidBy.has(who(o))) {
      L.unpaid += 1
      L.unpaidARS += num(o.total)
      if (ad) byAd.get(ad.id).unpaid += 1
    }
  }

  // Ventas del período que no vinieron con etiqueta de anuncio (Instagram, link de la bio, a mano...).
  const otherKeys = new Map()
  for (const s of state.sales || []) {
    if (!inRange(s.date)) continue
    if (s.webOrderId && attributedOrders.has(s.webOrderId)) continue
    const k = s.webOrderId ? `o:${s.webOrderId}` : `${s.date}|${(s.clientHandle || s.clientName || s.id || '').toLowerCase()}`
    const prev = otherKeys.get(k) || { ars: 0, chapitas: false, otros: false, ventas: [], order: s.webOrderId ? ordersById.get(s.webOrderId) : null, origen: '' }
    prev.origen = prev.origen || s.origen || prev.order?.cliente?.comoNosConociste || ''
    prev.ars += saleTotal(s)
    prev.ventas.push(s)
    if (s.productId === 'chapita') prev.chapitas = true
    else prev.otros = true
    otherKeys.set(k, prev)
  }
  // Sin etiqueta en el link: si dijo "anuncio", cuenta; si dijo otra cosa (Instagram, TikTok, recomendación), no;
  // si no se sabe, según el modo elegido. Va a la línea de lo que compró (solo chapitas → Chapitas; si no → Kit y otros).
  const cuentaComoAnuncio = (g) => (g.origen ? g.origen === 'anuncio' : modo === 'anuncios')
  {
    for (const g of [...otherKeys.values()].filter(cuentaComoAnuncio)) {
      const L = lines[g.chapitas && !g.otros ? 'chapitas' : 'kits']
      const fee = g.order ? orderFee(g.order, tablaMP) : 0
      L.sales += 1
      L.salesUntagged += 1
      L.ars += g.order ? num(g.order.total) : g.ars
      L.feeSum += fee
      L.marginSum += orderMargin(g.ventas, costUnit, pack) - fee
    }
  }

  for (const a of withLine) {
    const L = lines[a.line]
    L.spend += a.s.spend
    L.ads.push({ ...a, ...byAd.get(a.id) })
  }

  const out = RINDE_LINES.map((l) => {
    const L = lines[l.key]
    const typical = typicalMargin(l.key, products, costUnit, pack, pctMP)
    const margin = L.sales ? L.marginSum / L.sales : typical
    const cpa = L.sales ? L.spend / L.sales : null
    const spendPerWeek = (L.spend / days) * 7
    const salesPerWeekNeeded = margin > 0 ? spendPerWeek / margin : null
    const salesPerWeekNow = (L.sales / days) * 7
    const verdict = decide({ spend: L.spend, sales: L.sales, margin })
    // El mismo anuncio copiado en varios conjuntos se muestra una sola vez, sumado.
    const grouped = new Map()
    for (const a of L.ads) {
      if (!(a.s.spend > 0 || a.sales)) continue
      const k = slug(a.name)
      const g = grouped.get(k) || { id: k, name: a.name, thumb: null, spend: 0, sales: 0, unpaid: 0, adsets: new Set(), active: false }
      g.spend += a.s.spend
      g.sales += a.sales
      g.unpaid += a.unpaid
      g.thumb = g.thumb || a.thumb
      if (a.adset) g.adsets.add(a.adset)
      if (a.status === 'ACTIVE') g.active = true
      grouped.set(k, g)
    }
    const ads = [...grouped.values()]
      .sort((x, y) => y.spend - x.spend)
      .map((g) => ({ ...g, adsets: [...g.adsets], cpa: g.sales ? g.spend / g.sales : null, verdict: decide({ spend: g.spend, sales: g.sales, margin }) }))
    return { ...L, ads, margin, marginFromSales: L.sales > 0, typical, cpa, spendPerWeek, salesPerWeekNeeded, salesPerWeekNow, verdict, days }
  }).filter((l) => l.spend > 0 || l.sales > 0)

  const others = [...otherKeys.values()].filter((g) => !cuentaComoAnuncio(g))
  const all = [...otherKeys.values()]
  const contadas = out.reduce((a, l) => a + l.sales, 0)
  const contadasARS = out.reduce((a, l) => a + l.ars, 0)
  return {
    total: { ventas: contadas + others.length, contadas, ars: contadasARS + others.reduce((a, o) => a + o.ars, 0), contadasARS },
    lines: out,
    days,
    pctMP,
    tablaMP,
    modo,
    conOrigen: all.filter((g) => g.origen).length,
    sinOrigen: all.filter((g) => !g.origen).length,
    sinEtiqueta: { n: others.length, ars: others.reduce((a, o) => a + o.ars, 0), conChapitas: others.filter((o) => o.chapitas).length },
  }
}
