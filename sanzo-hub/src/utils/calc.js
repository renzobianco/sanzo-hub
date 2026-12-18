// Lógica de negocio: totales, márgenes, recupero de inversión, series para gráficos.
import { addDays, daysBetween, daysInMonth, fmtDateShort, fmtMonth, monthKey, todayISO, toISO } from './format.js'
import { KIT_PIECES } from '../data/defaults.js'
import { unidadesRehechas } from '../lib/rehacer.js'

export const num = (v) => Number(v) || 0

// ---------- Ventas ----------
export const saleRevenue = (s) => num(s.qty) * num(s.unitPrice)
export const saleTotal = (s) => saleRevenue(s) + num(s.shipping)

export function sumSales(sales) {
  return sales.reduce((a, s) => a + saleTotal(s), 0)
}

export function sumUnits(sales) {
  return sales.reduce((a, s) => a + num(s.qty), 0)
}

// Una "venta" es una compra de una persona en un día, no cada producto cargado:
// un combo de 3 cosas cuenta 1, y si la misma persona vuelve otro día son 2.
// Sin cliente cargado: las líneas de un mismo pedido web cuentan 1; si no, cada línea es su propia venta.
export function purchaseKey(s) {
  const c = clientKey(s.clientName, s.clientHandle)
  if (c) return `${c}|${s.date}`
  if (s.webOrderId) return `o:${s.webOrderId}`
  // Combo cargado a mano sin cliente: sus piezas son una sola compra.
  if (s.compraId) return `k:${s.compraId}`
  return `s:${s.id}`
}

export function countPurchases(sales) {
  return new Set(sales.map(purchaseKey)).size
}

// ---------- Gastos ----------
// Valor histórico: lo que REALMENTE se pagó, al tipo de cambio del día del gasto
// (e.rate). Si un gasto viejo no lo tiene guardado, usamos el vigente como estimación.
export function expenseARS(e, rate) {
  const amt = num(e.amount)
  if (e.currency === 'USD') return amt * (num(e.rate) || num(rate))
  return amt
}

// Valor a cotización de HOY: cuánto costaría ese mismo gasto si lo pagáramos ahora.
// Para gastos en ARS no hay conversión posible, así que coincide con expenseARS.
// Gastos en pesos: se pasan a dólares con la cotización de ese día (historial del dólar) y se vuelven a pesos al de hoy,
// para que lo pagado hace meses valga lo que costaría hoy (pedido de Santino, 5 dic 2026). Sin settings, queda igual.
export function expenseARSToday(e, rate, settings) {
  const amt = num(e.amount)
  if (e.currency === 'USD') return amt * num(rate)
  const then = settings ? rateAt(settings, e.date) : 0
  return then > 0 && num(rate) > 0 ? (amt / then) * num(rate) : amt
}

// Cotización del dólar en una fecha: la última anotada en el historial hasta ese día (o la más vieja que haya).
export function rateAt(settings, date) {
  const h = (settings?.exchangeRateHistory || []).filter((x) => num(x.rate) > 0 && x.date)
  if (!h.length) return num(settings?.exchangeRate)
  const sorted = [...h].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
  let r = num(sorted[0].rate)
  for (const x of sorted) {
    if (x.date <= date) r = num(x.rate)
    else break
  }
  return r
}

// Gasto en dólares: USD tal cual; pesos al dólar de ese día.
export function expenseUSD(e, settings) {
  const amt = num(e.amount)
  if (e.currency === 'USD') return amt
  const r = rateAt(settings, e.date)
  return r > 0 ? amt / r : 0
}

// true si guardamos la cotización del día del gasto (vs. una estimación con la vigente)
export function expenseHasHistoricalRate(e) {
  return e.currency === 'USD' && num(e.rate) > 0
}

export function sumExpenses(expenses, rate) {
  return expenses.reduce((a, e) => a + expenseARS(e, rate), 0)
}

export function sumExpensesUSD(expenses) {
  return expenses.filter((e) => e.currency === 'USD').reduce((a, e) => a + num(e.amount), 0)
}

// ---------- Filtros por fecha ----------
export function inRange(iso, from, to) {
  if (!iso) return false
  if (from && iso < from) return false
  if (to && iso > to) return false
  return true
}

export function thisMonthRange(today = todayISO()) {
  const from = `${today.slice(0, 7)}-01`
  return { from, to: today.slice(0, 7) + '-31' }
}

export function periodRange(period, today = todayISO()) {
  if (period === 'month') return thisMonthRange(today)
  if (period === '3m') {
    const d = new Date()
    d.setMonth(d.getMonth() - 2)
    return { from: `${toISO(d).slice(0, 7)}-01`, to: null }
  }
  return { from: null, to: null }
}

// ---------- Productos ----------
// A qué productos les toca el stock cuando se mueven `qty` unidades de `productId`:
// el kit se reparte en sus 6 piezas; cualquier otro producto es él mismo.
export function stockTargets(productId, qty) {
  const q = num(qty)
  if (productId === 'kit') return KIT_PIECES.map((id) => ({ productId: id, delta: q }))
  return [{ productId, delta: q }]
}

// Suma movimientos de stock por producto (ej. sacar un kit y poner un arnés en la misma edición).
export function mergeStockOps(ops) {
  const by = new Map()
  for (const o of ops) by.set(o.productId, (by.get(o.productId) || 0) + o.delta)
  return [...by.entries()].filter(([, d]) => d !== 0).map(([productId, delta]) => ({ productId, delta }))
}

// Stock real, que puede quedar en negativo (vendidas sin stock, ej. chapitas mientras llega el reestock).
// La base frena el stock en 0 (adjust_product_stock), así que el Hub no usa ese número: parte de una foto
// del stock (stockBase en stockBaseAt), le resta lo vendido después y le suma los pedidos recibidos después.
// Si se cargan 50 cuando está en −2, queda en 48. Santino, 2026-12-12.
export function conStockReal(products, sales = [], orders = []) {
  return products.map((p) => {
    if (p.isKit || !p.stockBaseAt) return p
    let n = num(p.stockBase)
    for (const s of sales) {
      // Lo vendido después de la foto, más lo que se gastó de nuevo en los pedidos rehechos.
      const usadas = ((s.createdAt || '') > p.stockBaseAt ? num(s.qty) : 0) + unidadesRehechas(s, p.stockBaseAt)
      if (!usadas) continue
      for (const t of stockTargets(s.productId, usadas)) if (t.productId === p.id) n -= t.delta
    }
    for (const o of orders) {
      if (!o.stockAppliedAt || o.stockAppliedAt <= p.stockBaseAt) continue
      for (const it of o.items || []) for (const t of stockTargets(it.productId, it.qty)) if (t.productId === p.id) n += t.delta
    }
    return { ...p, stock: n, stockGuardado: p.stock }
  })
}

// Completa el kit a partir de sus piezas: stock = la pieza que menos queda (cuántos kits se
// pueden armar), lote = el lote más chico entre las piezas, costo = suma de costos de las piezas.
export function withKitFromPieces(products) {
  const pieces = KIT_PIECES.map((id) => products.find((p) => p.id === id)).filter(Boolean)
  if (pieces.length !== KIT_PIECES.length) return products
  const stock = Math.min(...pieces.map((p) => num(p.stock)))
  const lotes = pieces.map((p) => num(p.initialStock)).filter((n) => n > 0)
  const initialStock = lotes.length ? Math.min(...lotes) : 0
  const costUSD = Math.round(pieces.reduce((a, p) => a + num(p.costUSD), 0) * 100) / 100
  return products.map((p) => (p.isKit ? { ...p, stock, initialStock, costUSD } : p))
}

// ---------- Costo con fecha (idea de Escalafy) ----------
// Cada producto puede tener costHistory: [{ desde: 'AAAA-MM-DD', costUSD }]. Una venta usa el costo vigente el día
// que se hizo; así, si cambia el costo, las ganancias de meses pasados no se mueven. Sin historial, el costo de hoy.
// El kit es la suma de sus piezas en esa fecha.
export function costoUSDEn(p, date, products) {
  if (!p) return 0
  if (p.isKit && products) {
    const piezas = KIT_PIECES.map((id) => products.find((x) => x.id === id)).filter(Boolean)
    if (piezas.length === KIT_PIECES.length) return piezas.reduce((a, x) => a + costoUSDEn(x, date, null), 0)
  }
  const h = Array.isArray(p.costHistory) ? p.costHistory : []
  if (date && h.length) {
    let v = null
    for (const e of h) if (e.desde <= date && (v === null || e.desde >= v.desde)) v = e
    if (v) return num(v.costUSD)
  }
  return num(p.costUSD)
}
// Como un Map de costos en pesos: .get(productId, fecha). Sin fecha, el costo de hoy.
export function costosPorFecha(products, rate) {
  const byId = new Map(products.map((p) => [p.id, p]))
  return { get: (id, date) => costoUSDEn(byId.get(id), date, products) * num(rate) }
}
// Al cambiar el costo: guarda desde cuándo vale el nuevo (lo anterior queda para las ventas viejas).
export function conCostoNuevo(p, nuevoUSD, desde) {
  const viejo = num(p.costUSD)
  if (num(nuevoUSD) === viejo) return {}
  const h = Array.isArray(p.costHistory) && p.costHistory.length ? [...p.costHistory] : [{ desde: '2000-01-01', costUSD: viejo }]
  const sinHoy = h.filter((e) => e.desde !== desde)
  return { costUSD: num(nuevoUSD), costHistory: [...sinHoy, { desde, costUSD: num(nuevoUSD) }].sort((a, b) => a.desde.localeCompare(b.desde)) }
}

export function productMargin(p, rate) {
  const cost = num(p.costUSD) * num(rate)
  const price = num(p.priceARS)
  const margin = price - cost
  const pct = price > 0 ? (margin / price) * 100 : 0
  return { cost, price, margin, pct }
}

// El kit es un rejunte de las piezas sueltas: sus unidades, su costo y su precio ya
// están contados en cada pieza individual, así que lo dejamos afuera para no duplicar.
export function inventoryValue(products, rate) {
  let atCost = 0
  let atPrice = 0
  let units = 0
  for (const p of products) {
    if (p.isKit) continue
    const stock = Math.max(0, num(p.stock)) // vendidas sin stock no restan valor
    units += stock
    atCost += stock * num(p.costUSD) * num(rate)
    atPrice += stock * num(p.priceARS)
  }
  return { atCost, atPrice, units, potential: atPrice - atCost }
}

// Ganancia bruta real de las ventas: precio cobrado - costo del producto (al tipo de cambio actual)
export function grossProfit(sales, products, rate) {
  const cost = costosPorFecha(products, rate)
  return sales.reduce((a, s) => a + num(s.qty) * (num(s.unitPrice) - (cost.get(s.productId, s.date) || 0)), 0)
}

// ---------- Recupero de inversión ----------
// Todo en dólares, para que la plata de hace meses y la de hoy se comparen a valor presente (pedido de Santino, 5 dic 2026):
// - Invertido: lo que se pagó en Mercadería y Flete y aduana (USD tal cual, pesos al dólar de ese día). Si no hay, la inversión inicial.
// - Recuperado: la plata que volvió a la caja. Lo facturado (sin envío) menos lo que se fue en otra cosa que no es
//   la mercadería: comisión de MP/ML, packaging, gastos que no son stock y publicidad de Meta. El costo de lo vendido
//   NO se resta: esa plata es justamente la inversión (antes se restaba y contaba dos veces; Santino, 9 dic 2026).
//   Cada monto va al dólar de su día. Sin `adsPorDia` (gasto de Meta por día) la publicidad no se descuenta.
// Los pesos que se muestran son esos dólares al dólar de hoy.
export function inversionUSD(state) {
  const { expenses = [], settings } = state
  const stock = expenses.filter((e) => STOCK_EXPENSE_CATEGORIES.includes(e.category))
  const usd = stock.reduce((a, e) => a + expenseUSD(e, settings), 0)
  return usd > 0 ? usd : num(settings.initialInvestmentUSD)
}
export function gananciaVentaUSD(s, products, settings) {
  const r = rateAt(settings, s.date)
  const byId = new Map(products.map((p) => [p.id, p]))
  return num(s.qty) * ((r > 0 ? num(s.unitPrice) / r : 0) - costoUSDEn(byId.get(s.productId), s.date, products))
}
// El material perdido en un pedido rehecho ya está en lo invertido (Mercadería): acá no se resta otra vez.
const sinMaterial = (e) => (e.rehecho?.material ? { ...e, amount: Math.max(0, num(e.amount) - num(e.rehecho.material)) } : e)
export function recovery(state, { adsPorDia = null, comisionDe = null } = {}) {
  const { sales, settings, expenses = [], webOrders = [] } = state
  const rate = num(settings.exchangeRate)
  const investmentUSD = inversionUSD(state)
  const investmentARS = investmentUSD * rate
  const usd = (ars, date) => {
    const r = rateAt(settings, date) || rate
    return r > 0 ? ars / r : 0
  }
  const pack = packagingPerLine(settings)
  const ventasUSD = sales.reduce((a, s) => a + usd(saleRevenue(s), s.date), 0)
  const packagingUSD = sales.reduce((a, s) => a + usd(num(s.qty) * num(pack[lineOfProduct(s.productId)]), s.date), 0)
  // Comisión de MP/ML: una vez por pedido web que tenga ventas cargadas.
  let comisionUSD = 0
  if (comisionDe) {
    const fechas = new Map()
    for (const s of sales) if (s.webOrderId && !fechas.has(s.webOrderId)) fechas.set(s.webOrderId, s.date)
    for (const o of webOrders) if (fechas.has(o.id)) comisionUSD += usd(num(comisionDe(o)), fechas.get(o.id))
  }
  // Gastos que no son mercadería ni packaging (el packaging ya va por unidad vendida).
  const gastosUSD = expenses.filter((e) => !STOCK_EXPENSE_CATEGORIES.includes(e.category) && e.category !== 'Packaging').reduce((a, e) => a + expenseUSD(sinMaterial(e), settings), 0)
  const adsUSD = adsPorDia ? Object.entries(adsPorDia).reduce((a, [d, ars]) => a + usd(num(ars), d), 0) : 0
  const recoveredUSD = ventasUSD - packagingUSD - comisionUSD - gastosUSD - adsUSD
  const profitARS = recoveredUSD * rate
  const pct = investmentUSD > 0 ? (recoveredUSD / investmentUSD) * 100 : 0
  return { investmentUSD, investmentARS, profitARS, pct, recoveredUSD, ventasUSD, descuentosUSD: packagingUSD + comisionUSD + gastosUSD + adsUSD, adsUSD, conAds: !!adsPorDia }
}

export function breakEven(state) {
  const { sales, products, settings } = state
  const rate = num(settings.exchangeRate)
  const kit = products.find((p) => p.isKit)
  const kitSales = sales.filter((s) => s.productId === kit?.id)
  const kitUnits = sumUnits(kitSales)
  const kitRevenue = kitSales.reduce((a, s) => a + saleRevenue(s), 0)
  const kitCost = num(kit?.costUSD) * rate
  const avgPriceKit = kitUnits > 0 ? kitRevenue / kitUnits : num(kit?.priceARS)
  // Lo que vuelve a la caja por kit (el costo del kit no se resta: es parte de la inversión).
  const avgMarginKit = avgPriceKit - num(packagingPerLine(settings).resto)
  const rec = recovery(state)
  const remaining = Math.max(0, rec.investmentARS - rec.profitARS)
  const kitsNeeded = avgMarginKit > 0 ? Math.ceil(remaining / avgMarginKit) : null
  return { kitUnits, avgPriceKit, avgMarginKit, kitCost, remaining, kitsNeeded, usingRealData: kitUnits > 0, reached: remaining <= 0 && rec.investmentARS > 0 }
}

// ---------- Series para gráficos ----------
function sortedByDate(items) {
  return [...items].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

// Compras de stock: ya están dentro del costo de cada producto vendido.
export const STOCK_EXPENSE_CATEGORIES = ['Mercadería', 'Flete y aduana']

// Líneas para el neto y el packaging: chapitas y el resto de los productos (kit incluido: Renzo,
// 2026-12-18, la bolsa grande es la misma para combos, kits y demás — antes "kits" tenía su propio
// balde y quedaba sin compras de packaging reales cargadas).
export function lineOfProduct(productId) {
  if (productId === 'chapita') return 'chapitas'
  return 'resto'
}

// Packaging por unidad vendida de cada línea ($). Se edita en el Inicio (Neto por línea),
// a mano, SALVO que la línea tenga compras de packaging cargadas (en Gastos): ahí el costo se
// calcula solo a partir de lo que salió cada insumo la última vez que se reestockeó, y pisa
// el valor manual. Con esto, las compras de packaging cargadas en Gastos no se vuelven a
// restar: ya van por unidad (acá, o en el valor manual de antes).
export const PACKAGING_DEFAULT = { chapitas: 0, resto: 0 }

// Costo por unidad que aportan los Insumos (anillos, bolsitas, etc.) a cada línea: suma de
// costoUnitario × cantidadPorUnidad de cada insumo cargado para esa línea.
export function packagingPorInsumos(settings) {
  const out = {}
  for (const i of settings?.insumos || []) {
    if (!i.linea || !num(i.costoUnitario)) continue // sin compras todavía no pisa el costo manual
    out[i.linea] = (out[i.linea] || 0) + num(i.costoUnitario) * (num(i.cantidadPorUnidad) || 1)
  }
  return out
}

export function packagingPerLine(settings) {
  const manual = { ...PACKAGING_DEFAULT, ...(settings?.packagingPorLinea || {}) }
  return { ...manual, ...packagingPorInsumos(settings) }
}

// neto = ventas - costo de lo vendido - gastos (sin compra de stock, que ya va en el costo).
// Sin `products` no se conoce el costo y queda como antes: ventas - gastos.
export function monthlySeries(sales, expenses, rate, products, pack) {
  const cost = products ? costosPorFecha(products, rate) : null
  const excluded = pack ? [...STOCK_EXPENSE_CATEGORIES, 'Packaging'] : STOCK_EXPENSE_CATEGORIES
  const map = new Map()
  const ensure = (k) => {
    if (!map.has(k)) map.set(k, { key: k, label: fmtMonth(k), ventas: 0, gastos: 0, gastosOperativos: 0, costo: 0, unidades: 0 })
    return map.get(k)
  }
  for (const s of sales) {
    const m = ensure(monthKey(s.date))
    m.ventas += saleRevenue(s)
    m.unidades += num(s.qty)
    if (cost) m.costo += num(s.qty) * (cost.get(s.productId, s.date) || 0)
    if (pack) m.costo += num(s.qty) * num(pack[lineOfProduct(s.productId)])
  }
  for (const e of expenses) {
    const m = ensure(monthKey(e.date))
    const v = expenseARS(e, rate)
    m.gastos += v
    if (!excluded.includes(e.category)) m.gastosOperativos += v
  }
  return [...map.values()]
    .filter((m) => m.key)
    .sort((a, b) => (a.key < b.key ? -1 : 1))
    .map((m) => ({ ...m, neto: cost ? m.ventas - m.costo - m.gastosOperativos : m.ventas - m.gastos }))
}

export function dailySeries(sales, days = 30, endISO = todayISO()) {
  const start = addDays(endISO, -(days - 1))
  const map = new Map()
  for (let i = 0; i < days; i++) {
    const d = addDays(start, i)
    map.set(d, { date: d, label: fmtDateShort(d), ventas: 0, unidades: 0 })
  }
  for (const s of sales) {
    if (map.has(s.date)) {
      const row = map.get(s.date)
      row.ventas += saleRevenue(s)
      row.unidades += num(s.qty)
    }
  }
  return [...map.values()]
}

export function dailySeriesInRange(sales, from, to) {
  if (!sales.length) return []
  const sorted = sortedByDate(sales)
  const start = from || sorted[0].date
  const end = to && to <= todayISO() ? to : todayISO()
  const days = Math.max(1, daysBetween(start, end) + 1)
  if (days > 400) {
    // Demasiados días: agrupamos por semana
    const map = new Map()
    for (const s of sales) {
      const wk = addDays(s.date, -(new Date(s.date).getUTCDay() || 7) + 1)
      if (!map.has(wk)) map.set(wk, { date: wk, label: fmtDateShort(wk), ventas: 0, unidades: 0 })
      map.get(wk).ventas += saleRevenue(s)
      map.get(wk).unidades += num(s.qty)
    }
    return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : 1))
  }
  return dailySeries(sales, days, end)
}

export function byProduct(sales, products) {
  const map = new Map(products.map((p) => [p.id, { id: p.id, name: p.name, total: 0, unidades: 0, isKit: p.isKit }]))
  for (const s of sales) {
    const row = map.get(s.productId)
    if (!row) continue
    row.total += saleRevenue(s)
    row.unidades += num(s.qty)
  }
  return [...map.values()].filter((r) => r.unidades > 0).sort((a, b) => b.total - a.total)
}

export function byChannel(sales, channels) {
  const map = new Map(channels.map((c) => [c, { name: c, total: 0, ventas: 0 }]))
  for (const s of sales) {
    if (!map.has(s.channel)) map.set(s.channel, { name: s.channel, total: 0, ventas: 0 })
    const row = map.get(s.channel)
    row.total += saleRevenue(s)
    if (!row.keys) row.keys = new Set()
    row.keys.add(purchaseKey(s))
    row.ventas = row.keys.size
  }
  return [...map.values()].map(({ keys, ...r }) => r).filter((r) => r.ventas > 0).sort((a, b) => b.total - a.total)
}

export function expensesByCategory(expenses, rate) {
  const map = new Map()
  for (const e of expenses) {
    if (!map.has(e.category)) map.set(e.category, { name: e.category, total: 0, items: 0 })
    map.get(e.category).total += expenseARS(e, rate)
    map.get(e.category).items += 1
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}

// Curva de recupero: ganancia bruta acumulada por día contra la inversión.
export function recoveryCurve(state) {
  const { sales, products, settings } = state
  const rate = num(settings.exchangeRate)
  const investment = inversionUSD(state) * rate
  const byDay = new Map()
  for (const s of sortedByDate(sales)) {
    const profit = gananciaVentaUSD(s, products, settings) * rate
    byDay.set(s.date, (byDay.get(s.date) || 0) + profit)
  }
  let acc = 0
  const points = [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([date, profit]) => {
      acc += profit
      return { date, label: fmtDateShort(date), ganancia: acc, inversion: investment }
    })
  if (points.length) {
    const first = addDays(points[0].date, -1)
    points.unshift({ date: first, label: fmtDateShort(first), ganancia: 0, inversion: investment })
  }
  const crossIndex = points.findIndex((p) => p.ganancia >= investment && investment > 0)
  return { points, investment, crossDate: crossIndex >= 0 ? points[crossIndex].date : null }
}

// ---------- Clientes ----------
export const normalizeHandle = (h) =>
  String(h || '')
    .trim()
    .replace(/^@/, '')
    .toLowerCase()

// Identifica a la persona: primero por @usuario, si no por nombre.
export function clientKey(name, handle) {
  const h = normalizeHandle(handle)
  if (h) return `h:${h}`
  const n = String(name || '').trim().toLowerCase()
  return n ? `n:${n}` : null
}

export function aggregateClients(sales, manualClients) {
  const map = new Map()
  const keyFor = clientKey
  for (const c of manualClients) {
    const k = keyFor(c.name, c.handle) || `id:${c.id}`
    map.set(k, {
      id: c.id,
      key: k,
      name: c.name,
      handle: c.handle,
      phone: c.phone,
      notes: c.notes,
      status: c.status || 'interesado',
      manual: true,
      purchases: 0,
      days: new Set(),
      spent: 0,
      lastPurchase: null,
      sales: [],
    })
  }
  for (const s of sales) {
    const k = keyFor(s.clientName, s.clientHandle)
    if (!k) continue
    if (!map.has(k)) {
      map.set(k, {
        id: k,
        key: k,
        name: s.clientName || `@${normalizeHandle(s.clientHandle)}`,
        handle: s.clientHandle,
        phone: '',
        notes: '',
        status: 'cliente',
        manual: false,
        purchases: 0,
        days: new Set(),
        spent: 0,
        lastPurchase: null,
        sales: [],
      })
    }
    const c = map.get(k)
    if (!c.handle && s.clientHandle) c.handle = s.clientHandle
    if ((!c.name || c.name.startsWith('@')) && s.clientName) c.name = s.clientName
    // Varias cosas el mismo día = 1 compra; otro día = otra compra.
    c.days.add(s.date)
    c.purchases = c.days.size
    c.spent += saleTotal(s)
    c.sales.push(s)
    if (!c.lastPurchase || s.date > c.lastPurchase) c.lastPurchase = s.date
  }
  return [...map.values()]
    .map(({ days, ...c }) => ({ ...c, status: c.purchases > 0 ? 'cliente' : c.status }))
    .sort((a, b) => b.spent - a.spent || (b.lastPurchase || '') > (a.lastPurchase || '') ? 1 : -1)
}

// ---------- Fases ----------
export function phaseStatus(phases, today = todayISO()) {
  const sorted = [...phases].sort((a, b) => (a.start < b.start ? -1 : 1))
  return sorted.map((p) => {
    const started = today >= p.start
    const ended = p.end ? today > p.end : false
    const active = started && !ended
    let pct = 0
    if (ended) pct = 100
    else if (active && p.end) {
      const total = daysBetween(p.start, p.end) + 1
      const elapsed = daysBetween(p.start, today) + 1
      pct = Math.min(100, Math.max(0, (elapsed / total) * 100))
    } else if (active && !p.end) pct = 100
    const daysLeft = p.end ? daysBetween(today, p.end) : null
    const daysToStart = started ? 0 : daysBetween(today, p.start)
    return { ...p, started, ended, active, pct, daysLeft, daysToStart }
  })
}

export function currentPhase(phases, today = todayISO()) {
  const list = phaseStatus(phases, today)
  return list.find((p) => p.active) || (today < list[0]?.start ? { ...list[0], upcoming: true } : list[list.length - 1])
}

// ---------- Pedidos a China ----------
export function orderTotals(order) {
  const fob = num(order.fobUSD)
  const freight = num(order.freightUSD)
  const other = num(order.otherUSD)
  const total = fob + freight + other
  const items = order.items || []
  const units = items.reduce((a, i) => a + num(i.qty), 0)
  const hasUnitFob = items.length > 0 && items.every((i) => num(i.unitFobUSD) > 0)
  const itemsFobTotal = items.reduce((a, i) => a + num(i.qty) * num(i.unitFobUSD), 0)
  const extras = freight + other
  const perItem = items.map((i) => {
    const qty = num(i.qty)
    let unitCost = 0
    if (hasUnitFob && itemsFobTotal > 0) {
      const share = (qty * num(i.unitFobUSD)) / itemsFobTotal
      unitCost = num(i.unitFobUSD) + (extras * share) / (qty || 1)
    } else {
      unitCost = units > 0 ? total / units : 0
    }
    return { ...i, qty, unitCost, subtotal: unitCost * qty }
  })
  return { fob, freight, other, total, units, unitAvg: units > 0 ? total / units : 0, perItem, hasUnitFob }
}

// ---------- Calendario de contenido ----------
export const CONTENT_READY_STATUSES = ['Listo para publicar', 'Cargado en Buffer', 'Publicado']
export const CONTENT_BUFFERED_STATUSES = ['Cargado en Buffer', 'Publicado']

export function nextContentSeq(posts) {
  return posts.reduce((max, p) => Math.max(max, Number(p.seq) || 0), 0) + 1
}

export function contentCode(seq) {
  return `G${String(seq).padStart(3, '0')}`
}

export function postsOnDate(posts, iso) {
  return posts.filter((p) => p.date === iso)
}

export function sortContent(posts) {
  return [...posts].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')) || (Number(a.seq) || 0) - (Number(b.seq) || 0))
}

// Racha de días seguidos publicando (estado "Publicado"). Si hoy todavía no tiene nada,
// arranca a contar desde ayer para no cortar la racha antes de que termine el día.
// Cuenta "Cargado en Buffer" como publicado además de "Publicado": una vez programada,
// Buffer la publica sola a la hora indicada y casi nadie vuelve a marcarla "Publicado" a mano
// (por eso la racha quedaba rota — nunca sumaba nada aunque se publicara todos los días).
export function contentStreak(posts, today = todayISO()) {
  const published = new Set(posts.filter((p) => CONTENT_BUFFERED_STATUSES.includes(p.status)).map((p) => p.date))
  let streak = 0
  let d = published.has(today) ? today : addDays(today, -1)
  while (published.has(d)) {
    streak++
    d = addDays(d, -1)
  }
  return streak
}

export function weekCoverage(posts, today = todayISO()) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  const inWeek = posts.filter((p) => days.includes(p.date))
  const notReady = inWeek.filter((p) => !CONTENT_READY_STATUSES.includes(p.status))
  const emptyDays = days.filter((d) => !inWeek.some((p) => p.date === d))
  const buffered = inWeek.filter((p) => CONTENT_BUFFERED_STATUSES.includes(p.status))
  const needsAction = inWeek.filter((p) => !CONTENT_BUFFERED_STATUSES.includes(p.status))
  return { days, inWeek, notReady, emptyDays, buffered, needsAction }
}

export function contentTodayAlert(posts, today = todayISO()) {
  const list = sortContent(postsOnDate(posts, today))
  const pending = list.filter((p) => p.status !== 'Cargado en Buffer' && p.status !== 'Publicado')
  return { list, pending }
}

export function contentMonthSummary(posts, monthKeyStr, cadence = {}) {
  const inMonth = posts.filter((p) => monthKey(p.date) === monthKeyStr)
  const count = (fmt) => inMonth.filter((p) => p.format === fmt).length
  const days = daysInMonth(monthKeyStr)
  const weeks = days / 7
  return {
    reels: count('Reel'),
    historias: count('Historia'),
    carruseles: count('Carrusel'),
    publicaciones: posts.length,
    targetReels: Math.round((Number(cadence.reelsPerDay) || 0) * days),
    targetHistorias: Math.round((Number(cadence.storiesPerDay) || 0) * days),
    targetCarruseles: Math.round((Number(cadence.carouselsPerWeek) || 0) * weeks),
  }
}

export function contentByStatus(posts, statuses) {
  return statuses.map((s) => ({ name: s.value, total: posts.filter((p) => p.status === s.value).length, color: s.color }))
}

export function contentByPillar(posts, pillars) {
  return pillars.map((name) => ({ name, total: posts.filter((p) => p.pillar === name).length })).filter((p) => p.total > 0)
}

export function contentByResponsible(posts, responsibles) {
  return responsibles.map((r) => ({ name: r.label, total: posts.filter((p) => p.responsible === r.value).length })).filter((r) => r.total > 0)
}

export function contentPublishedByMonth(posts) {
  const map = new Map()
  for (const p of posts.filter((x) => x.status === 'Publicado')) {
    const k = monthKey(p.date)
    if (!k) continue
    if (!map.has(k)) map.set(k, { key: k, label: fmtMonth(k), total: 0 })
    map.get(k).total += 1
  }
  return [...map.values()].sort((a, b) => (a.key < b.key ? -1 : 1))
}

// ---------- Notas compartidas ----------
// Fijadas primero, después por última edición descendente.
export function sortNotes(notes) {
  return [...notes].sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
    if (pinDiff !== 0) return pinDiff
    return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
  })
}

// Los ítems tildados van al final (mismo orden relativo entre sí), sin tocar el
// array guardado — es solo para mostrar.
export function orderChecklistItems(items) {
  return [...(items || [])].sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0))
}

export function noteProgress(note) {
  if (note.type !== 'checklist') return null
  const items = note.items || []
  return { done: items.filter((i) => i.done).length, total: items.length }
}

export function filterNotes(notes, query) {
  const q = (query || '').trim().toLowerCase()
  if (!q) return notes
  return notes.filter((n) => {
    const itemsText = (n.items || []).map((i) => i.text).join(' ')
    return `${n.title || ''} ${n.content || ''} ${itemsText}`.toLowerCase().includes(q)
  })
}
