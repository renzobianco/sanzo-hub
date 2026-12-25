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

import { periodoPrevio, pausasDe, diasTrabajados } from './pausa.js'
import { num, saleTotal } from '../utils/calc.js'
import { lineOfProduct, packagingPerLine, costosPorFecha } from '../utils/calc.js'

// "¿Cómo nos conoció?": la web lo pregunta en el checkout (cliente.comoNosConociste) y en Ventas se carga a mano (venta.origen).
// Mismos valores que sanzo-web/data/products.ts (comoNosConociste).
// emoji y color: para verlo de un vistazo en Ventas y en Pedidos web.
export const ORIGENES = [
  { valor: 'anuncio', texto: 'Anuncio', emoji: '📣', color: '#c0622d' },
  { valor: 'instagram', texto: 'Instagram', emoji: '📸', color: '#a4407a' },
  { valor: 'tiktok', texto: 'TikTok', emoji: '🎵', color: '#2f2f2f' },
  { valor: 'recomendacion', texto: 'Recomendación', emoji: '🤝', color: '#4f7a3a' },
  { valor: 'mercadolibre', texto: 'Mercado Libre', emoji: '🟡', color: '#9a7a12' },
  { valor: 'otro', texto: 'Otro', emoji: '✨', color: '#6b6158' },
]
export const origenDe = (valor) => ORIGENES.find((o) => o.valor === valor)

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
export const arDay = (iso) => (iso ? new Date(Date.parse(iso) - 3 * 3600e3).toISOString().slice(0, 10) : '')

export function isAdOrder(o) {
  const u = o?.meta?.utm || {}
  return /^(meta|fb|facebook|ig|instagram)$/i.test(u.utm_source || '') && /paid|cpc|ads?/i.test(u.utm_medium || '')
}

export const isPaid = (o) => o.aplicado || o.estado === 'pagado'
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
    m += saleTotal(s) - num(s.shipping) - q * (costUnit.get(s.productId, s.date) || 0) - q * num(pack[lineOfProduct(s.productId)])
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
// Comisión de un pedido en pesos, con IVA. Las ventas de Mercado Libre traen lo que se quedó ML
// (cargo por vender + envío a nuestro cargo) en comisionML, sacado de la orden de ML.
// Si el webhook ya guardó la comisión real que cobró MP (o.pago.comisionReal, de transaction_details.net_received_amount),
// se usa esa en vez de estimarla con el % de la tabla: es la que de verdad descontó MP en esa venta puntual.
const orderFee = (o, tabla) => {
  if (o?.canal === 'mercadolibre') return num(o.comisionML)
  if (!pagaComision(o)) return 0
  if (typeof o?.pago?.comisionReal === 'number') return o.pago.comisionReal
  return num(o.total) * (tabla[tipoPagoMP(o)] / 100) * (1 + IVA)
}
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
  return num(kit?.priceARS) * (1 - pctMP / 100) - (costUnit.get('kit') || 0) - num(pack.resto)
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
    return { key: 'subir', label: 'Subir 20%', color: 'verde', why: `Cada venta cuesta ${pct(ratio)} de lo que deja: sobra margen. Subí 20% y no toques nada por 4 días, que Meta se acomoda.` }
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
  const costUnit = costosPorFecha(products, rate)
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
    // Mercado Libre nunca cuenta como venta de anuncio, aunque no tenga cargado "cómo nos conoció".
    const esML = s.channel === 'Mercado Libre' || s.payment === 'Mercado Libre' || s.origen === 'mercadolibre' || prev.order?.canal === 'mercadolibre'
    prev.origen = esML ? 'mercadolibre' : prev.origen || s.origen || prev.order?.cliente?.comoNosConociste || ''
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
    deML: { n: others.filter((o) => o.origen === 'mercadolibre').length, ars: others.filter((o) => o.origen === 'mercadolibre').reduce((a, o) => a + o.ars, 0) },
    sinEtiqueta: { n: others.length, ars: others.reduce((a, o) => a + o.ars, 0), conChapitas: others.filter((o) => o.chapitas).length },
  }
}

// ---------- Para no tergiversar el semáforo ----------
// El promedio de 7 días mezcla días viejos (cuando Meta todavía aprendía a quién mostrar el anuncio) con los últimos.
// Por eso se mira también los últimos 3 días, la edad de la campaña y los cambios de presupuesto.

const addDaysISO = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10)
const daysBetweenISO = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

// Suma el gasto día por día de cada anuncio dentro del período, en el formato que espera analyzeAds.
// rows: historial de Meta ({ d, id, n, as, asn, c, s }).
export function adsEnRango(rows, range) {
  const m = new Map()
  for (const r of rows) {
    if (r.d < range.since || r.d > range.until) continue
    const a = m.get(r.id) || { id: r.id, name: r.n, adsetId: r.as, adset: r.asn, campaign: r.c, s: { spend: 0 } }
    a.s.spend += r.s
    m.set(r.id, a)
  }
  return [...m.values()]
}

// Ganancia total de una línea en un período: lo que dejaron las ventas menos lo gastado en anuncios.
function gananciaLinea(rows, range, state, key) {
  const r = analyzeAds({ ads: adsEnRango(rows, range), range, state })
  const l = r.lines.find((x) => x.key === key)
  const dias = daysBetweenISO(range.since, range.until) + 1
  if (!l) return { spend: 0, sales: 0, ganancia: 0, porDia: 0, dias }
  const ganancia = l.sales * l.margin - l.spend
  return { spend: l.spend, sales: l.sales, ganancia, porDia: ganancia / dias, dias }
}

// Cambios de presupuesto de una línea. Con el registro de actividad de Meta si está; si no, con lo que el hub fue anotando
// (settings.adsPresupuestos: { [conjuntoId]: [{ d, diario }] }).
export function cambiosDePresupuesto(pres, anotados, manuales = []) {
  // Los que se marcan a mano con "Ya lo cambié en Meta" mandan: son la fecha exacta en que se tocó.
  const out = (manuales || []).map((m) => ({ ...m, manual: true }))
  if (!pres) return out.sort((a, b) => (a.d < b.d ? 1 : -1))
  const porId = new Map((pres.conjuntos || []).map((c) => [c.id, c]))
  if (pres.conRegistro) {
    for (const c of pres.cambios || []) {
      const conj = porId.get(c.id)
      const line = lineOfAdName(c.nombre, conj?.nombre, conj?.campana)
      if (out.some((x) => x.manual && x.line === line && Math.abs(daysBetweenISO(x.d, arDay(c.t))) <= 1)) continue
      out.push({ d: arDay(c.t), nombre: c.nombre || conj?.nombre || '', line: lineOfAdName(c.nombre, conj?.nombre, conj?.campana), antes: c.antes, despues: c.despues })
    }
  }
  for (const [id, lista] of Object.entries(anotados || {})) {
    const conj = porId.get(id)
    for (let i = 1; i < lista.length; i++) {
      if (lista[i].diario === lista[i - 1].diario) continue
      const ln = lineOfAdName(conj?.nombre, conj?.campana)
      const yaEsta = out.some((x) => (x.d === lista[i].d && x.nombre === conj?.nombre) || (x.manual && x.line === ln && Math.abs(daysBetweenISO(x.d, lista[i].d)) <= 1))
      if (!yaEsta) out.push({ d: lista[i].d, nombre: conj?.nombre || id, line: lineOfAdName(conj?.nombre, conj?.campana), antes: lista[i - 1].diario, despues: lista[i].diario })
    }
  }
  return out.sort((a, b) => (a.d < b.d ? 1 : -1))
}

// Anota el presupuesto diario de cada conjunto cuando cambia (respaldo si Meta no da el registro de actividad).
// Devuelve el objeto nuevo, o null si no hay nada que anotar.
export function anotarPresupuestos(pres, anotados, hoy) {
  if (!pres?.conjuntos?.length) return null
  const next = { ...(anotados || {}) }
  let cambio = false
  for (const c of pres.conjuntos) {
    if (c.diario === null || c.diario === undefined) continue
    const lista = next[c.id] || []
    const ultimo = lista[lista.length - 1]
    if (ultimo && ultimo.diario === c.diario) continue
    next[c.id] = [...lista, { d: hoy, diario: c.diario }].slice(-20)
    cambio = true
  }
  return cambio ? next : null
}

// Para cada línea del semáforo: últimos 3 días vs. el período, edad de la campaña, último cambio de presupuesto
// (ganancia por día antes y después) y el veredicto ajustado para no recomendar algo engañoso.
export function contextoLineas({ r, rows, range, state, cambios }) {
  const hoy = range.until
  const out = {}
  for (const l of r.lines) {
    const tres = gananciaLinea(rows, { since: addDaysISO(hoy, -2), until: hoy }, state, l.key)
    const diasConGasto = rows.filter((x) => lineOfAdName(x.n, x.asn, x.c) === l.key).map((x) => x.d)
    const primerDia = diasConGasto.length ? diasConGasto.reduce((a, b) => (a < b ? a : b)) : null
    const edad = primerDia ? daysBetweenISO(primerDia, hoy) + 1 : null
    // Si la campaña arrancó dentro del período, los promedios se calculan con los días que estuvo prendida, no con los 7.
    const enPeriodo = Math.max(1, diasTrabajados(addDaysISO(hoy, 1 - l.days), hoy, pausasDe(state.settings)))
    const dias = edad ? Math.min(enPeriodo, edad) : enPeriodo
    const periodo = { ganancia: l.sales * l.margin - l.spend, porDia: (l.sales * l.margin - l.spend) / dias }
    const umbral = Math.max(1000, Math.abs(periodo.porDia) * 0.15)
    const tendencia = tres.porDia > periodo.porDia + umbral ? 'mejorando' : tres.porDia < periodo.porDia - umbral ? 'empeorando' : 'parejo'

    let cambio = null
    const c = cambios.find((x) => x.line === l.key && x.d <= hoy)
    if (c) {
      const desde = daysBetweenISO(c.d, hoy)
      // Comparación justa: los días completos DESPUÉS del cambio (el día del cambio queda afuera, es mitad y mitad)
      // contra la misma cantidad de días justo ANTES. Hasta 7 y 7. Arranca al día siguiente del cambio.
      const n = Math.min(7, desde)
      const previo = n ? periodoPrevio(c.d, addDaysISO(c.d, n - 1), pausasDe(state.settings)) : null
      const antes = n ? gananciaLinea(rows, previo ? { since: previo.desde, until: previo.hasta } : { since: addDaysISO(c.d, -n), until: addDaysISO(c.d, -1) }, state, l.key) : null
      const despues = n ? gananciaLinea(rows, { since: addDaysISO(c.d, 1), until: addDaysISO(c.d, n) }, state, l.key) : null
      cambio = {
        d: c.d,
        nombre: c.nombre,
        montoAntes: c.antes,
        montoDespues: c.despues,
        manual: !!c.manual,
        desde,
        n,
        incluyeHoy: n > 0 && addDaysISO(c.d, n) === hoy,
        antes,
        despues,
        // 'mejoro' | 'empeoro' | 'igual' (diferencia de menos de $1.000 en total)
        resultado: !n ? null : Math.abs(despues.ganancia - antes.ganancia) < 1000 ? 'igual' : despues.ganancia > antes.ganancia ? 'mejoro' : 'empeoro',
        subio: c.antes !== null && c.despues !== null ? c.despues > c.antes : null,
      }
    }

    const v = l.verdict
    let verdict = v
    const fecha = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7)
    if (cambio && cambio.desde < 4) {
      const montos = cambio.montoAntes !== null && cambio.montoDespues !== null ? ` de ${fmtPlata(cambio.montoAntes)} a ${fmtPlata(cambio.montoDespues)} por día` : ''
      verdict = {
        key: 'acomodando',
        label: 'Esperar',
        color: 'gris',
        why: `Esperando que Meta se acomode. El ${fecha(cambio.d)} cambió el presupuesto de "${cambio.nombre}"${montos}. Meta tarda 3 o 4 días en acomodarse: no decidas nada hasta el ${fecha(addDaysISO(cambio.d, 4))}. Para saber si la subida sirvió, mirá la ganancia total por día, no el costo por venta.`,
      }
    } else if (v.key === 'bajar' || v.key === 'pausar') {
      if (tres.sales > 0 && tres.ganancia > 0) {
        verdict = {
          key: 'mantener',
          label: 'Mantener',
          color: 'amarillo',
          why: `En los ${l.days} días da negativo, pero los últimos 3 días dejó ${fmtPlata(tres.ganancia)} de ganancia: viene mejorando (Meta ya aprendió a quién mostrárselo). No bajes; mirá de nuevo en 2 o 3 días.`,
        }
      } else if (l.sales > 0 && l.sales < 5) {
        verdict = {
          key: 'mantener',
          label: 'Mantener',
          color: 'amarillo',
          why: `Con ${l.sales} ${l.sales === 1 ? 'venta' : 'ventas'} el número todavía salta mucho: una venta más lo da vuelta. No bajes hasta tener 5 ventas.`,
        }
      } else if (edad !== null && edad < 7) {
        verdict = { key: 'esperar', label: 'Esperar', color: 'gris', why: `La campaña tiene ${edad} ${edad === 1 ? 'día' : 'días'}: Meta todavía está aprendiendo. Antes de una semana no se baja.` }
      }
    } else if ((v.key === 'subir' || v.key === 'mantener') && cambio && cambio.subio && cambio.desde < 11 && cambio.despues && cambio.despues.porDia < cambio.antes.porDia) {
      // Sigue dando positivo, pero deja menos plata por día que antes de subir: la subida no sirvió.
      const volver = cambio.montoAntes ? ` (${fmtPlata(cambio.montoAntes)} por día en "${cambio.nombre}")` : ''
      verdict = {
        key: 'volver',
        label: 'Volver al anterior',
        color: 'naranja',
        why: `Desde la subida del ${fecha(cambio.d)} deja menos plata por día: ${fmtPlata(cambio.despues.porDia)} contra ${fmtPlata(cambio.antes.porDia)} antes. Aunque siga en positivo, la subida no sirvió: volvé al presupuesto anterior${volver}.`,
      }
    }
    out[l.key] = { tres, periodo, tendencia, edad, dias, periodoDias: l.days, cambio, verdict }
  }
  return out
}

const fmtPlata = (v) => `${v < 0 ? '− ' : ''}$ ${Math.round(Math.abs(v || 0)).toLocaleString('es-AR')}`

// Campañas con presupuesto a nivel de campaña (CBO) que reparten esa plata entre conjuntos de MÁS DE UNA línea
// (ej.: chapitas y kit en la misma campaña). Ahí no existe "el presupuesto de chapitas" y "el de kit" por separado:
// es un solo número que Meta reparte solo. campanaId -> Set de líneas que lo usan.
function campanasCompartidas(pres) {
  const porCampana = new Map()
  for (const c of pres?.conjuntos || []) {
    if (c.estado !== 'ACTIVE' || c.nivel !== 'campaña' || !c.campanaId) continue
    const line = lineOfAdName(c.nombre, c.campana)
    const set = porCampana.get(c.campanaId) || new Set()
    set.add(line)
    porCampana.set(c.campanaId, set)
  }
  const out = new Set()
  for (const [id, lineas] of porCampana) if (lineas.size > 1) out.add(id)
  return out
}

// Presupuestos a poner en Meta si se sube o baja un %: uno por conjunto prendido de la línea,
// o uno por campaña si el presupuesto está en la campaña.
// Si esa campaña reparte el presupuesto entre más de una línea (CBO compartido), se marca "compartido: true":
// ese número es cuánto pondría ESTA línea sola, pero no se puede fijar un valor distinto por línea en la misma campaña.
export function presupuestosNuevos(pres, line, pct) {
  const compartidas = campanasCompartidas(pres)
  const vistos = new Set()
  const out = []
  for (const c of pres?.conjuntos || []) {
    if (c.estado !== 'ACTIVE' || !c.diario) continue
    if (lineOfAdName(c.nombre, c.campana) !== line) continue
    const key = c.nivel === 'campaña' ? `c:${c.campanaId}` : c.id
    if (vistos.has(key)) continue
    vistos.add(key)
    // Redondeado a $100, que es como se escribe cómodo en Meta.
    out.push({
      nombre: c.nivel === 'campaña' ? c.campana : c.nombre,
      nivel: c.nivel,
      hoy: c.diario,
      nuevo: Math.round((c.diario * (1 + pct / 100)) / 100) * 100,
      compartido: c.nivel === 'campaña' && compartidas.has(c.campanaId),
    })
  }
  return out
}

// ---------- Métricas clave de un solo conjunto de anuncios ----------
// Ventas de anuncios de cada día, repartidas por conjunto. Mismas reglas que el semáforo:
//  - Mercado Libre y lo marcado con otro origen (Instagram, TikTok...) no cuentan.
//  - Sin origen: cuenta según el modo (hoy, todo como anuncio).
//  - Pedido con la etiqueta del anuncio (utm_term = id del conjunto): va a ese conjunto.
//  - Si no: por lo que compró (solo chapitas → conjunto de chapitas; si hay kit u otra cosa → conjunto del kit).
//    Va al conjunto de esa línea que más gastó ESE día; si ese día ninguno gastó, no se le asigna a ninguno
//    (así una venta de antes de que arranque el conjunto no le infla los números).
// conjuntos: [{ id, name, campaign, spend, porDia }]. Devuelve { [id]: { [fecha]: { ventas, cant, aporte } } }
// (ventas sin envío; aporte = ventas − material − packaging − comisión de MP).
export function ventasPorConjunto({ state, desde, hasta, conjuntos }) {
  const out = Object.fromEntries(conjuntos.map((c) => [c.id, {}]))
  if (!conjuntos.length) return out
  const rate = num(state.settings?.exchangeRate)
  const costUnit = costosPorFecha(state.products || [], rate)
  const pack = packagingPerLine(state.settings)
  const tablaMP = comisionesMP(state.settings)
  const modo = sinEtiquetaModo(state.settings)
  const ordersById = new Map((state.webOrders || []).map((o) => [o.id, o]))
  // El conjunto de cada línea en un día: el que más gastó ese día.
  const conLinea = conjuntos.map((c) => ({ ...c, line: lineOfAdName(c.name, c.campaign) }))
  const deLinea = (line, dia) => {
    let mejor = null
    for (const c of conLinea) if (c.line === line && (c.porDia?.[dia] || 0) > 0 && (!mejor || c.porDia[dia] > mejor.porDia[dia])) mejor = c
    return mejor?.id || null
  }
  const grupos = new Map()
  for (const s of state.sales || []) {
    if (!s.date || s.date < desde || s.date > hasta) continue
    const k = s.webOrderId ? `o:${s.webOrderId}` : `${s.date}|${(s.clientHandle || s.clientName || s.id || '').toLowerCase()}`
    const g = grupos.get(k) || { date: s.date, ventas: [], order: s.webOrderId ? ordersById.get(s.webOrderId) : null, origen: '', chapitas: false, otros: false }
    const esML = s.channel === 'Mercado Libre' || s.payment === 'Mercado Libre' || s.origen === 'mercadolibre' || g.order?.canal === 'mercadolibre'
    g.origen = esML ? 'mercadolibre' : g.origen || s.origen || g.order?.cliente?.comoNosConociste || ''
    g.ventas.push(s)
    if (s.productId === 'chapita') g.chapitas = true
    else g.otros = true
    if (s.date < g.date) g.date = s.date
    grupos.set(k, g)
  }
  for (const g of grupos.values()) {
    const etiquetado = g.order && isAdOrder(g.order)
    if (g.origen && g.origen !== 'anuncio') continue
    if (!g.origen && !etiquetado && modo !== 'anuncios') continue
    const term = etiquetado ? g.order.meta?.utm?.utm_term : ''
    let id = term && out[term] ? term : null
    if (!id) {
      let line = g.chapitas && !g.otros ? 'chapitas' : 'kits'
      if (etiquetado && /chapit/i.test(g.order.meta?.utm?.utm_campaign || '')) line = 'chapitas'
      id = deLinea(line, g.date)
    }
    if (!id) continue
    const ventas = g.ventas.reduce((a, s) => a + num(s.qty) * num(s.unitPrice), 0)
    const fee = g.order ? orderFee(g.order, tablaMP) : 0
    const d = (out[id][g.date] ||= { ventas: 0, cant: 0, aporte: 0 })
    d.ventas += ventas
    d.cant += 1
    d.aporte += orderMargin(g.ventas, costUnit, pack) - fee
  }
  return out
}
