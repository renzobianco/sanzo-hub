import { AvisoPausa } from '../components/PausaVentas.jsx'
import { pausasDe, periodoPrevio, enPausa, diasTrabajados } from '../lib/pausa.js'
import { deMarca } from '../lib/rubro.js'
import { useEffect, useMemo, useState } from 'react'
import { Modal } from '../components/ui/Primitives.jsx'
import { AreaChart, Area, ComposedChart, BarChart, Bar, Cell, ReferenceLine, CartesianGrid, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useApp } from '../context/AppContext.jsx'
import Portada from '../components/Portada.jsx'
import AvisoStock from '../components/AvisoStock.jsx'
import { ChartTooltip, EmptyState, ProgressBar, ContentStatus, ContentThumb } from '../components/ui/Primitives.jsx'
import { DolarTodayCard } from '../components/ui/ExchangeRate.jsx'
import Musica from '../components/Musica.jsx'
import { IconPaw, IconTag, IconReceipt, IconTrendUp, IconBox, IconCoins, IconWallet, IconCalendar, IconChevronRight, IconAlert, IconCheck, IconFlame, IconEye, IconEyeOff, IconX, IconChevronDown, IconUsers } from '../components/ui/Icons.jsx'
import { fmtARS, fmtAxis, fmtNum, fmtPct, fmtDate, todayISO, fmtMonthLong, fmtDecimal, daysBetween, addDays } from '../utils/format.js'
import { sumExpenses, sumUnits, inRange, recovery, countPurchases, saleTotal, saleRevenue, expenseARS, contentTodayAlert, contentCode, sortNotes, noteProgress, STOCK_EXPENSE_CATEGORIES, packagingPerLine, purchaseKey, costosPorFecha } from '../utils/calc.js'
import { NOTE_COLORS, SANZO_FOUNDED_DATE } from '../data/defaults.js'
import { fetchMeta, summarize } from '../lib/meta.js'
import { MENU_COLORS } from '../lib/menu.js'
import { ChartsGrid } from './Graficos.jsx'
import { comisionPedidoMP, ventasPorConjunto } from '../lib/rinde.js'
import FestejoRecord from '../components/FestejoRecord.jsx'
import MercadoPagoCard from '../components/MercadoPagoCard.jsx'
import { RachasChips } from '../components/Rachas.jsx'
import MetricasClave from '../components/MetricasClave.jsx'
import RentableLineas, { adsDesdeMeta } from '../components/RentableLineas.jsx'
import { nombreProducto } from '../lib/nombreProducto.js'

// Compras de stock: ya están dentro del costo de cada producto vendido, así que no se
// vuelven a restar en la ganancia neta (si no, se descontarían dos veces).
const STOCK_CATEGORIES = [...STOCK_EXPENSE_CATEGORIES, 'Packaging']

export default function Dashboard({ navigate }) {
  const { state, updateSettings } = useApp()
  const { sales, expenses, products, settings, partners, contentPosts, notes } = state
  const today = todayISO()
  const partner = partners[settings.currentUser]
  const hidden = settings.homeHidden?.[settings.currentUser] || []
  const show = (key) => !hidden.includes(key)
  // Orden de los bloques del Inicio (Personalizar → flechitas). Cada socio tiene el suyo.
  const ordenGuardado = settings.homeOrder?.[settings.currentUser] || BLOQUES_INICIO.map((b) => b[0])
  // Un bloque nuevo que el socio todavía no acomodó aparece justo después del que tiene antes en la lista de siempre.
  const orden = (key) => {
    const i = ordenGuardado.indexOf(key)
    if (i !== -1) return i * 2
    const j = BLOQUES_INICIO.findIndex((b) => b[0] === key)
    return j > 0 ? orden(BLOQUES_INICIO[j - 1][0]) + 1 : 100
  }
  const homeColors = settings.homeColors?.[settings.currentUser] || {}
  // Color elegido para un bloque: borde de arriba e ícono de ese color.
  const tint = (key) => (homeColors[key] ? { className: 'home-tint', style: { '--home-color': homeColors[key] } } : { className: '', style: undefined })
  const [editing, setEditing] = useState(false)

  const pack = useMemo(() => packagingPerLine(settings), [settings])
  const rangeData = (from, to, solo) => computeRange({ sales: solo ? sales.filter(solo) : sales, expenses: solo ? expenses.filter(solo) : expenses, products, rate: settings.exchangeRate, pack, from, to, webOrders: state.webOrders, settings })
  const ads = useAdSpend(today.slice(0, 8) + '01', today, show('kpi_neto') || show('kpi_ads') || show('kpi_netoads') || show('lineas') || show('grafico'))
  // Lo de hoy, para la tarjeta Unidades vendidas: si el día viene dando positivo o negativo.
  const hoy = useMemo(() => rangeData(today, today), [sales, expenses, products, settings, pack, state.webOrders, today]) // eslint-disable-line react-hooks/exhaustive-deps

  const kit = products.find((p) => p.isKit)
  // Inversión recuperada: la plata que volvió (ventas − comisión − packaging − gastos − publicidad de Meta desde el inicio).
  const adsTodo = useAdSpend('2000-01-01', today, true)
  // Récord: el neto de hoy contra el mejor día anterior (misma cuenta que el gráfico de neto por día).
  // Sin la publicidad de Meta no se compara, porque el día parecería mejor de lo que fue.
  const record = useMemo(() => {
    if (adsTodo.spend === null) return null
    const netoDe = (d) => {
      const r = rangeData(d, d)
      return r.ventas - r.costo - r.packaging - r.comision - r.gastosOperativos - (adsTodo.porDia?.[d] || 0)
    }
    let anterior = null
    for (const date of new Set(sales.map((s) => s.date))) {
      if (!date || date >= today) continue
      const neto = netoDe(date)
      if (!anterior || neto > anterior.neto) anterior = { date, neto }
    }
    const neto = netoDe(today)
    return { neto, anterior, esRecord: !!anterior && neto > 0 && neto > anterior.neto }
  }, [sales, expenses, products, settings, pack, state.webOrders, adsTodo, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const rec = useMemo(() => recovery(state, { adsPorDia: adsTodo.spend === null ? null : adsTodo.porDia, comisionDe: (o) => comisionPedidoMP(o, settings) }), [state, adsTodo, settings])
  // (La pastilla de la fase se sacó del encabezado: ahí van las rachas 🔥.)
  // Período elegido en Neto por combo: el gráfico de ventas, el del neto y la fila de totales muestran lo mismo.
  const [mes, setMes] = useState('actual')
  const [vista, setVista] = useState('mes')
  // Histórico: desde la primera venta cargada.
  const primeraVenta = useMemo(() => sales.reduce((a, s) => (s.date && s.date < a ? s.date : a), today), [sales, today])
  const per = periodoDe(mes, vista, today, primeraVenta)
  // Meta no puede traer días que todavía no pasaron.
  const hastaHoy = per.to > today ? today : per.to
  const usaActual = vista === 'mes' && per.mk === per.curMk
  const adsOtro = useAdSpend(per.from, hastaHoy, !usaActual && ['lineas', 'grafico', 'metricas', 'kpi_neto', 'kpi_ads', 'kpi_netoads'].some(show))
  const adsPer = usaActual ? ads : adsOtro
  const mPer = useMemo(() => rangeData(per.from, per.to), [sales, expenses, products, settings, pack, state.webOrders, per.from, per.to]) // eslint-disable-line react-hooks/exhaustive-deps
  const netoAds = adsPer.spend === null ? null : mPer.neto - adsPer.spend
  // Cómo se nombra el período en los cuadraditos de arriba: "del mes", "de noviembre", "de hoy"…
  const dePer = usaActual
    ? 'del mes'
    : vista === 'mes'
    ? `de ${mesNombre(per.mk)}`
    : vista === 'hoy'
    ? 'de hoy'
    : vista === 'ayer'
    ? 'de ayer'
    : vista === 'todo'
    ? '(histórico)'
    : typeof vista === 'number'
    ? `· semana ${ROMANOS[vista]}`
    : `· ${vista.slice(1)} días`
  // Ventas reales (cargadas en Ventas) vs. lo que Meta atribuye a sus anuncios con el píxel, del mes:
  // va compactado dentro de la tarjeta "Inversión recuperada". Del período elegido arriba.
  const pixelPer = useAdsPixel(per.from, hastaHoy, show('kpi_recupero'))
  const hubSalesPer = useMemo(() => {
    if (!show('kpi_recupero') && !show('kpi_unidades')) return null
    const inRangeS = sales.filter((s) => s.date >= per.from && s.date <= hastaHoy)
    const key = (s) => `${s.date}|${(s.clientHandle || s.clientName || s.id || '').toLowerCase()}`
    const byChannel = {}
    for (const s of inRangeS) {
      const c = (byChannel[s.channel || 'Sin canal'] ||= { keys: new Set(), ars: 0 })
      c.keys.add(key(s))
      c.ars += saleTotal(s)
    }
    return {
      all: new Set(inRangeS.map(key)).size,
      allARS: inRangeS.reduce((a, s) => a + saleTotal(s), 0),
      channels: Object.entries(byChannel).map(([name, c]) => ({ name, n: c.keys.size, ars: c.ars })).sort((x, y) => y.n - x.n),
    }
  }, [sales, per.from, hastaHoy, settings.homeHidden, settings.currentUser]) // eslint-disable-line react-hooks/exhaustive-deps
  const porHora = vista === 'hoy' || vista === 'ayer'
  // Alerta: combos que en los últimos 7 días perdieron plata (lo que dejó no alcanzó para su publicidad).
  const desde7 = addDays(today, -6)
  const ads7 = useAdSpend(desde7, today, show('lineas'))
  const m7 = useMemo(() => rangeData(desde7, today), [sales, expenses, products, settings, pack, state.webOrders, desde7, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const pierden = useMemo(() => {
    if (ads7.spend === null) return []
    const pub = adsPorLinea(ads7.campaigns, m7.porLinea)
    return Object.keys(pub)
      .map((k) => {
        const d = m7.porLinea[k] || { ventas: 0, costo: 0, packaging: 0, comision: 0 }
        return { k, pub: pub[k], neto: d.ventas - d.costo - d.packaging - d.comision - pub[k] }
      })
      .filter((x) => x.pub > 0 && x.neto < 0)
      .sort((a, b) => a.neto - b.neto)
  }, [ads7, m7])
  // Combo elegido en «Solo …» de Neto por combo: el gráfico y los totales de abajo muestran solo ese.
  const [solo, setSolo] = useState('')
  // Combo de cada venta (las chapitas del 3x2 se cuentan por compra).
  const lineaDe = useMemo(() => {
    const chapitasDe = new Map()
    for (const s of sales) if (s.productId === 'chapita') chapitasDe.set(compraDe(s), (chapitasDe.get(compraDe(s)) || 0) + (Number(s.qty) || 0))
    return new Map(sales.map((s) => [s.id, lineaDeVenta(s, chapitasDe)]))
  }, [sales])
  const delCombo = (s) => !solo || lineaDe.get(s.id) === solo
  // Ventas del gráfico: día por día del período (hasta hoy) o, si es Hoy, hora por hora.
  const trend = useMemo(() => {
    if (porHora) {
      const horas = Array.from({ length: 24 }, (_, h) => ({ date: `${h}`, label: `${String(h).padStart(2, '0')} h`, ventas: 0, claves: new Set() }))
      for (const s of sales) {
        if (s.date !== per.from || !delCombo(s)) continue
        const h = horas[s.createdAt ? new Date(s.createdAt).getHours() : 12]
        h.ventas += saleRevenue(s)
        h.claves.add(purchaseKey(s))
      }
      return horas.map(({ claves, ...h }) => ({ ...h, cantidad: claves.size }))
    }
    // Cantidad = compras distintas (regla del hub: 1 venta por persona por día, un combo = 1 venta).
    const dias = []
    for (let d = per.from; d <= hastaHoy; d = addDays(d, 1)) dias.push({ date: d, label: fmtDate(d).slice(0, 5), ventas: 0, claves: new Set() })
    const idx = new Map(dias.map((x) => [x.date, x]))
    for (const s of sales) {
      if (!idx.has(s.date) || !delCombo(s)) continue
      idx.get(s.date).ventas += saleRevenue(s)
      idx.get(s.date).claves.add(purchaseKey(s))
    }
    return dias.map(({ claves, ...d }) => ({ ...d, cantidad: claves.size }))
  }, [sales, porHora, per.from, hastaHoy, solo, lineaDe]) // eslint-disable-line react-hooks/exhaustive-deps
  const trendTotal = trend.reduce((a, d) => a + d.ventas, 0)
  const trendCantidad = trend.reduce((a, d) => a + d.cantidad, 0)
  const cantMax = Math.max(0, ...trend.map((d) => d.cantidad))
  const cantPaso = Math.max(1, Math.ceil(cantMax / 3))
  const cantTicks = Array.from({ length: Math.floor(cantMax / cantPaso) + 1 }, (_, i) => i * cantPaso)
  // Neto final del período: lo mismo que el Total de Neto por combo (o, con «Solo …», la fila de ese combo).
  const adsLineas = adsPer.spend === null ? {} : adsPorLinea(adsPer.campaigns, mPer.porLinea)
  const pubTotal = publicidadDe(adsPer)
  const vacia = { ventas: 0, costo: 0, packaging: 0, comision: 0 }
  const base = solo ? { ...vacia, ...(mPer.porLinea[solo] || {}), gastosOperativos: 0 } : mPer
  const costosPer = base.costo + base.packaging + base.comision
  const pubPer = solo ? adsLineas[solo] || 0 : pubTotal
  const netoPer = base.ventas - costosPer - pubPer - base.gastosOperativos
  // Parte de la publicidad que le toca al combo elegido (para repartir la de cada día).
  const parteAds = solo ? (pubTotal ? pubPer / pubTotal : 0) : 1
  // Segundo gráfico: el neto de cada día del período (con la publicidad de ese día, si Meta la trajo).
  const netoDiario = useMemo(
    () =>
      porHora
        ? []
        : trend.map((d) => {
            const r0 = rangeData(d.date, d.date)
            const r = solo ? { ...vacia, ...(r0.porLinea[solo] || {}), gastosOperativos: 0 } : r0
            const pub = (adsPer.porDia?.[d.date] || 0) * parteAds
            return { date: d.date, label: d.label, neto: Math.round(r.ventas - r.costo - r.packaging - r.comision - r.gastosOperativos - pub) }
          }),
    [trend, porHora, sales, expenses, products, settings, pack, state.webOrders, adsPer.porDia, solo, parteAds], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // Métricas clave (idea de Escalafy): mismo período que Neto por combo, día por día, contra los mismos días justo antes.
  const nDias = Math.max(1, daysBetween(per.from, hastaHoy) + 1)
  // Los días de la pausa de ventas se saltean: al volver, se compara contra los últimos días que se trabajó (lib/pausa.js).
  const pausas = pausasDe(settings)
  const previo = periodoPrevio(per.from, hastaHoy, pausas)
  const antesDesde = previo?.desde || addDays(per.from, -nDias)
  const antesHasta = previo?.hasta || addDays(per.from, -1)
  const conAntes = vista !== 'todo' && !!previo
  const adsAntes = useAdSpend(antesDesde, antesHasta, (show('metricas') || show('lineas')) && conAntes)
  // Mismo cálculo que el Total de Neto por combo, para los mismos días justo antes (flechita de comparación).
  const antesNeto = useMemo(() => {
    if (!conAntes) return null
    // Si la pausa cae en el medio, esos días no entran.
    const conPausa = diasTrabajados(antesDesde, antesHasta, pausas) !== daysBetween(antesDesde, antesHasta) + 1
    const trabajados = (x) => !enPausa(x.date, pausas)
    const r = conPausa ? rangeData(antesDesde, antesHasta, trabajados) : rangeData(antesDesde, antesHasta)
    const pub = adsAntes.spend === null ? 0 : conPausa ? Object.entries(adsAntes.porDia || {}).reduce((a, [d, v]) => a + (enPausa(d, pausas) ? 0 : v), 0) : publicidadDe(adsAntes)
    return { salta: previo.salta, desde: antesDesde, hasta: antesHasta, ventas: r.ventas, neto: r.ventas - r.costo - r.packaging - r.comision - r.gastosOperativos - pub, cant: r.cant, sinAds: adsAntes.spend === null }
  }, [sales, expenses, products, settings, pack, state.webOrders, antesDesde, antesHasta, conAntes, adsAntes]) // eslint-disable-line react-hooks/exhaustive-deps
  const diaMetricas = (d, porDia) => {
    const r = rangeData(d, d)
    return { date: d, ventas: r.ventas, cant: r.cant, aporte: r.ventas - r.costo - r.packaging - r.comision, gastos: r.gastosOperativos, pub: porDia?.[d] || 0 }
  }
  // Conjunto de anuncios elegido en Métricas clave ('' = todo junto). Las opciones: los conjuntos que gastaron en el período.
  const [conjunto, setConjunto] = useState('')
  const conjuntos = useMemo(() => {
    const todos = { ...(adsAntes.porConjunto || {}), ...(adsPer.porConjunto || {}) }
    const lista = Object.entries(todos).map(([id, c]) => ({ id, name: c.name, campaign: c.campaign, spend: adsPer.porConjunto?.[id]?.spend || 0, porDia: { ...(adsAntes.porConjunto?.[id]?.porDia || {}), ...(adsPer.porConjunto?.[id]?.porDia || {}) } }))
    // Si dos conjuntos se llaman igual (en campañas distintas), se les agrega la campaña.
    const repetido = (n) => lista.filter((x) => x.name === n).length > 1
    return lista.map((c) => ({ ...c, label: repetido(c.name) ? `${c.name} (${c.campaign})` : c.name })).sort((a, b) => b.spend - a.spend)
  }, [adsPer.porConjunto, adsAntes.porConjunto])
  const conjuntoSel = conjuntos.find((c) => c.id === conjunto) || null
  const metricas = useMemo(() => {
    if (!show('metricas')) return null
    const dias = []
    const antes = []
    if (conjuntoSel) {
      // Solo un conjunto: su gasto y las ventas de anuncios que le tocan (sin gastos fijos, como «Solo …» de Neto por combo).
      const delConjunto = (desde, hasta, ads, lista) => {
        const v = ventasPorConjunto({ state, desde, hasta, conjuntos })[conjuntoSel.id] || {}
        const pd = ads.porConjunto?.[conjuntoSel.id]?.porDia || {}
        for (let d = desde; d <= hasta; d = addDays(d, 1)) lista.push({ date: d, ventas: v[d]?.ventas || 0, cant: v[d]?.cant || 0, aporte: v[d]?.aporte || 0, gastos: 0, pub: pd[d] || 0 })
      }
      delConjunto(per.from, hastaHoy, adsPer, dias)
      if (conAntes) delConjunto(antesDesde, antesHasta, adsAntes, antes)
      return { dias, antes: antes.filter((x) => !enPausa(x.date, pausas)) }
    }
    for (let d = per.from; d <= hastaHoy; d = addDays(d, 1)) dias.push(diaMetricas(d, adsPer.porDia))
    if (conAntes) for (let d = antesDesde; d <= antesHasta; d = addDays(d, 1)) antes.push(diaMetricas(d, adsAntes.porDia))
    return { dias, antes: antes.filter((x) => !enPausa(x.date, pausas)) }
  }, [sales, expenses, products, settings, pack, state.webOrders, per.from, hastaHoy, antesDesde, antesHasta, conAntes, adsPer.porDia, adsAntes.porDia, adsPer.porConjunto, adsAntes.porConjunto, conjuntoSel, conjuntos]) // eslint-disable-line react-hooks/exhaustive-deps

  const movements = useMemo(() => {
    const productName = (id) => nombreProducto(products, id, 'Producto')
    const all = [
      ...sales.map((s) => ({ id: `s${s.id}`, kind: 'sale', date: s.date, createdAt: s.createdAt, title: `${fmtNum(s.qty)} × ${productName(s.productId)}`, sub: [s.channel, s.clientName || (s.clientHandle ? `@${s.clientHandle.replace(/^@/, '')}` : null)].filter(Boolean).join(' · '), amount: saleTotal(s) })),
      ...expenses.map((e) => ({ id: `e${e.id}`, kind: 'expense', date: e.date, createdAt: e.createdAt, title: e.description || e.category, sub: e.category + (e.currency === 'USD' ? ` · USD ${fmtDecimal(e.amount)}` : ''), amount: expenseARS(e, settings.exchangeRate) })),
    ]
    return all.sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''))).slice(0, 5)
  }, [sales, expenses, products, settings.exchangeRate])

  const visibleKpis = KPI_KEYS.filter(show).length
  // Con Neto por combo visible, los gráficos van adentro de esa tarjeta (pedido de Santino).
  const integrado = show('grafico') && show('lineas')
  const showChart = show('grafico') && !integrado
  // Los movimientos van adentro de la tarjeta de Mercado Pago cuando está visible (pedido de Santino).
  const verMovimientos = show('movimientos') && !show('mp')
  const sideBlocks = verMovimientos || show('dolar')

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Buen día' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'

  // Gráfico de ventas y de neto del período. Integrado = dentro de Neto por combo, uno al lado del otro.
  const graficosPeriodo = (integrado) => (
    <div className={integrado ? 'lineas-graficos' : undefined}>
          <div>
          {integrado && (
            <div className="card-sub lineas-graf-titulo">
              {porHora ? 'Ventas de cada hora' : 'Ventas de cada día'} · total {fmtARS(trendTotal)} · {trendCantidad} {trendCantidad === 1 ? 'venta' : 'ventas'}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('graficos')}>Ver gráficos <IconChevronRight /></button>
            </div>
          )}
          {trendTotal > 0 ? (
            <div className="chart-box" style={{ height: integrado ? 150 : 220 }}>
              <ResponsiveContainer>
                <ComposedChart data={trend} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gCaramel" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#956037" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#956037" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8a7a6d' }} axisLine={false} tickLine={false} interval={porHora ? 3 : trend.length > 10 ? 4 : 0} />
                  <CartesianGrid yAxisId="plata" vertical={false} strokeDasharray="3 4" stroke="rgba(213,185,162,.22)" />
                  <YAxis yAxisId="plata" width={62} tickFormatter={fmtAxis} tick={{ fontSize: 11, fill: '#8a7a6d' }} axisLine={false} tickLine={false} tickCount={4} />
                  {/* Cantidad de ventas en otro eje (a la derecha): barritas abajo, que no tapan la curva de plata.
                      El eje llega hasta 2,2 veces el máximo para que las barras queden bajas; los números solo van hasta el máximo. */}
                  <YAxis yAxisId="cant" orientation="right" width={34} allowDecimals={false} domain={[0, Math.max(1, cantMax) * 2.2]} ticks={cantTicks} tickFormatter={(v) => `${v} v`} tick={{ fontSize: 11, fill: '#6fa8dc' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip formatter={(v, name) => (name === 'Cantidad' ? `${v} ${v === 1 ? 'venta' : 'ventas'}` : fmtARS(v))} />} cursor={{ stroke: '#D5B9A2' }} />
                  <Bar yAxisId="cant" dataKey="cantidad" name="Cantidad" fill="#6fa8dc" fillOpacity={0.55} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                  <Area yAxisId="plata" type="monotone" dataKey="ventas" name="Ventas" stroke="#956037" strokeWidth={2.2} fill="url(#gCaramel)" dot={false} activeDot={{ r: 5, fill: '#956037', stroke: '#fff', strokeWidth: 2 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState compact title="Sin ventas en este período" text="Elegí otro período arriba, o cargá una venta." action={() => navigate('ventas')} actionLabel="Ir a Ventas" />
          )}
          </div>
          {trendTotal > 0 && !porHora && (
            <div>
              <div className={integrado ? 'card-sub lineas-graf-titulo' : 'neto30-head'}>
                <div className="card-sub">
                  Neto de cada día · ventas − costos − publicidad − otros gastos
                  {adsPer.spend === null && !adsPer.loading ? ' (sin publicidad: no se pudo traer de Meta)' : ''}
                </div>
              </div>
              <div className="chart-box" style={{ height: integrado ? 150 : 170 }}>
                <ResponsiveContainer>
                  <BarChart data={netoDiario} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8a7a6d' }} axisLine={false} tickLine={false} interval={netoDiario.length > 10 ? 4 : 0} />
                    <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="rgba(213,185,162,.22)" />
                    <YAxis width={62} tickFormatter={fmtAxis} tick={{ fontSize: 11, fill: '#8a7a6d' }} axisLine={false} tickLine={false} tickCount={4} />
                    <ReferenceLine y={0} stroke="#D5B9A2" />
                    <Tooltip content={<ChartTooltip formatter={(v) => fmtARS(v)} />} cursor={{ fill: 'rgba(149,96,55,.08)' }} />
                    <Bar dataKey="neto" name="Neto" radius={[3, 3, 3, 3]} maxBarSize={14}>
                      {netoDiario.map((d) => (
                        <Cell key={d.date} fill={d.neto >= 0 ? '#5f8a4a' : '#B5533C'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
    </div>
  )

  return (
    <div>
      <Portada titulo={`${greeting}, ${partner?.name || ''}`} />
      {record && <FestejoRecord hoy={today} {...record} />}

      <div className="page-header">
        <div>
          <div className="eyebrow">
            <IconPaw style={{ width: 12, height: 12 }} /> {fmtDate(today)} · {fmtMonthLong(today.slice(0, 7))}
          </div>
          <h1>
            {greeting}, {partner?.name}
          </h1>
          <p className="subtitle">Así está Sanzo hoy, de un vistazo.</p>
        </div>
        <div className="page-header-musica">
          <Musica />
        </div>
        <div className="page-header-actions inicio-acciones">
          <RachasChips ventasHoy={hoy.cant} />
          <SanzoAgeChip today={today} />
          <button className="btn btn-soft btn-sm" onClick={() => setEditing(true)} title="Personalizar: elegir qué se ve en el Inicio" aria-label="Personalizar">
            <IconEye />
          </button>
        </div>
      </div>

      <AvisoPausa navigate={navigate} />
      <AvisoStock navigate={navigate} />

      <div className="inicio-bloques">
      {(visibleKpis > 0 || metricas || show('lineas')) && <div className="barra-periodo" style={{ order: -1 }}><BarraPeriodo periodo={{ ...per, mes, setMes, vista, setVista, solo, setSolo }} today={today} combos={Object.keys(mPer.porLinea)} /></div>}
      {visibleKpis > 0 && (
        <div style={{ order: orden('kpis') }}>
        {/* Ventas, publicidad y neto con publicidad no se repiten acá: están en Métricas clave. */}
        <div className="kpis-principales">
          {!metricas && show('kpi_ventas') && <Kpi key="kpi_ventas" tint={tint('kpi_ventas')} icon={IconTag} label={`Ventas ${dePer}`} value={fmtARS(mPer.ventas)} foot={`${fmtNum(mPer.cant)} ${mPer.cant === 1 ? 'venta' : 'ventas'} · sin envíos`} tone={mPer.ventas > 0 ? 'pos' : ''} />}
          {show('kpi_neto') && <Kpi key="kpi_neto" tint={tint('kpi_neto')} icon={IconTrendUp} label={`Ganancia neta ${dePer}`} value={netoAds === null ? '—' : fmtARS(netoAds)} foot={netoAds !== null ? 'Ya descontados costo, comisión, gastos y publicidad' : adsPer.loading ? 'Trayendo la publicidad de Meta…' : 'No se pudo traer la publicidad de Meta'} tone={netoAds > 0 ? 'pos' : netoAds < 0 ? 'neg' : ''} />}
          {!metricas && show('kpi_ads') && <Kpi key="kpi_ads" tint={tint('kpi_ads')} icon={IconFlame} label={`Publicidad ${dePer}`} value={adsPer.spend === null ? '—' : fmtARS(adsPer.spend)} foot={adsPer.loading ? 'Trayendo lo gastado en Meta…' : adsPer.spend === null ? 'No se pudo traer de Meta Ads' : 'Gastado en Meta Ads'} tone={adsPer.spend > 0 ? 'neg' : ''} />}
          {!metricas && !show('kpi_neto') && show('kpi_netoads') && <Kpi key="kpi_netoads" tint={tint('kpi_netoads')} icon={IconWallet} label={`Neto después de publicidad ${dePer}`} value={netoAds === null ? '—' : fmtARS(netoAds)} foot="Ganancia neta − publicidad" tone={netoAds > 0 ? 'pos' : netoAds < 0 ? 'neg' : ''} />}
          {show('kpi_costo') && <Kpi key="kpi_costo" tint={tint('kpi_costo')} icon={IconBox} label={`Costo de lo vendido ${dePer}`} value={fmtARS(mPer.costo + mPer.packaging)} foot={`Material ${fmtARS(mPer.costo, { compact: true })} + packaging ${fmtARS(mPer.packaging, { compact: true })}`} tone={mPer.costo > 0 ? 'neg' : ''} />}
          {show('kpi_gastos') && <Kpi key="kpi_gastos" tint={tint('kpi_gastos')} icon={IconReceipt} label={`Gastos ${dePer}`} value={fmtARS(mPer.gastos)} foot={mPer.gastos !== mPer.gastosOperativos ? `${fmtARS(mPer.gastos - mPer.gastosOperativos, { compact: true })} son stock y packaging (ya van en el costo)` : 'Convertidos al tipo de cambio cargado'} tone={mPer.gastos > 0 ? 'neg' : ''} />}
          {show('kpi_stock') && <Kpi key="kpi_stock" tint={tint('kpi_stock')} icon={IconCoins} label="Stock de kits" value={fmtNum(kit?.stock || 0)} foot={kit?.initialStock ? `de ${fmtNum(kit.initialStock)} del lote` : 'Cargá el lote en Productos'} tone={kit && kit.stock > 0 && kit.stock < settings.stockThreshold ? 'neg' : ''} />}
        </div>
        <div className="grid grid-kpi">
          {show('kpi_unidades') && <Kpi key="kpi_unidades" tint={tint('kpi_unidades')} icon={IconBox} label={`Unidades vendidas ${dePer}`} value={fmtNum(mPer.unidades)} foot="Todos los productos"><VentasHoy hoy={hoy} pub={ads.loading ? undefined : ads.spend === null ? null : ads.porDia?.[today] || 0} /><VerMas texto="Ver por producto y canal"><UnidadesPorProducto sales={sales} products={products} desde={per.from} hasta={hastaHoy} /><VentasPorCanal hubSales={hubSalesPer} titulo={`Ventas ${dePer}`} /></VerMas></Kpi>}
          {show('kpi_seguidores') && <SeguidoresCard key="kpi_seguidores" followers={state.followers || []} today={today} tint={tint('kpi_seguidores')} />}
          {show('kpi_recupero') && (
            <Kpi key="kpi_recupero" tint={tint('kpi_recupero')} icon={IconWallet} label="Inversión recuperada" value={fmtPct(rec.pct)} foot={`Volvieron ${fmtARS(rec.profitARS, { compact: true })} de USD ${fmtNum(rec.investmentUSD)} · ventas − comisión, packaging, gastos${rec.conAds ? ' y publicidad' : adsTodo.loading ? ' (trayendo publicidad…)' : ' (sin publicidad: no se pudo traer de Meta)'}`} tone={rec.pct >= 100 ? 'pos' : ''} progress={rec.pct}>
              <VerMas texto="Ver si los anuncios rinden"><VentasAnuncios hubSales={hubSalesPer} pixel={pixelPer} conVentas={!show('kpi_unidades')} dePer={dePer} /></VerMas>
            </Kpi>
          )}
        </div>
        </div>
      )}



      {show('lineas') && <div style={{ order: orden('lineas') }}><NetoPorLinea periodo={{ ...per, mes, setMes, vista, setVista, solo, setSolo }} ads={adsPer} m={mPer} pack={pack} tint={tint('lineas')} navigate={navigate} graficos={integrado ? graficosPeriodo(true) : null} antes={antesNeto} ahora={{ ventas: mPer.ventas, neto: mPer.ventas - mPer.costo - mPer.packaging - mPer.comision - mPer.gastosOperativos - pubTotal, cant: mPer.cant }} /></div>}

      {metricas && <div style={{ order: orden('metricas') }}><MetricasClave dias={metricas.dias} diasAntes={metricas.antes} salta={conAntes && previo?.salta} titulo={per.titulo} conjuntos={conjuntos} conjunto={conjuntoSel ? conjunto : ''} setConjunto={setConjunto} sinAds={adsPer.spend === null && !adsPer.loading} tint={tint('metricas')} /></div>}

      {show('mp') && <div style={{ order: orden('mp') }}><MercadoPagoCard tint={tint('mp')} /></div>}

      {show('misgraficos') && <div style={{ order: orden('misgraficos') }}><MisGraficos tint={tint('misgraficos')} navigate={navigate} /></div>}

      {(showChart || sideBlocks) && (
      <div className={`grid ${showChart ? 'grid-3' : 'grid-2'} mt-24`} style={{ order: orden('grafico') }}>
        {showChart && (
        <div className={`card span-2 ${tint('grafico').className}`} style={tint('grafico').style}>
          <div className="card-head">
            <div>
              <div className="card-title">{per.titulo}{solo ? ` · solo ${nombreLinea(solo)}` : ''}</div>
              <div className="card-sub">
                {porHora ? 'Ventas de cada hora' : 'Ventas de cada día'} · total {fmtARS(trendTotal)} · {trendCantidad} {trendCantidad === 1 ? 'venta' : 'ventas'}
              </div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('graficos')}>
              Ver gráficos <IconChevronRight />
            </button>
          </div>
          {graficosPeriodo(false)}
          {(base.ventas > 0 || pubPer > 0 || base.gastosOperativos > 0) && (
            <div className="neto30">
              <div>
                <span className="kpi-label">Ventas</span>
                <b className="pos">{fmtARS(base.ventas)}</b>
              </div>
              <div title="Material, packaging y comisión de Mercado Pago / Mercado Libre">
                <span className="kpi-label">Costos</span>
                <b className="neg">− {fmtARS(costosPer)}</b>
              </div>
              <div>
                <span className="kpi-label">Publicidad</span>
                <b className="neg">{adsPer.spend === null ? (adsPer.loading ? '…' : '?') : `− ${fmtARS(pubPer)}`}</b>
              </div>
              <div title={solo ? 'Los otros gastos no son de un combo: van solo en el total de todos' : 'Envíos, apps y otros gastos (sin stock ni packaging)'}>
                <span className="kpi-label">Otros gastos</span>
                <b className="neg">{solo ? '—' : `− ${fmtARS(base.gastosOperativos)}`}</b>
              </div>
              <div className="neto30-final">
                <span className="kpi-label">Neto final</span>
                <b className={netoPer >= 0 ? 'pos' : 'neg'}>{fmtARS(netoPer)}</b>
              </div>
            </div>
          )}
        </div>
        )}

        {sideBlocks && (
        <div className={showChart ? 'stack' : 'grid grid-2 span-all'} style={showChart ? { gap: 24 } : { gridColumn: '1 / -1' }}>
          {verMovimientos && (
          <div className={`card ${tint('movimientos').className}`} style={tint('movimientos').style}>
            <div className="card-head">
              <div>
                <div className="card-title">Últimos movimientos</div>
                <div className="card-sub">Ventas y gastos, lo más reciente primero</div>
              </div>
            </div>
            {movements.length === 0 ? (
              <EmptyState compact title="Nada por acá aún" text="Las ventas y gastos que cargues aparecen en esta lista." />
            ) : (
              <div className="list">
                {movements.map((mv) => (
                  <div className="list-item" key={mv.id}>
                    <div className={`icon ${mv.kind}`}>{mv.kind === 'sale' ? <IconTag /> : <IconReceipt />}</div>
                    <div className="body">
                      <div className="title">{mv.title}</div>
                      <div className="sub">
                        {fmtDate(mv.date)}
                        {mv.sub ? ` · ${mv.sub}` : ''}
                      </div>
                    </div>
                    <div className={`amount ${mv.kind === 'sale' ? 'pos' : 'neg'}`}>
                      {mv.kind === 'sale' ? '+' : '−'} {fmtARS(mv.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          )}
          {show('dolar') && (
            <div className={tint('dolar').className} style={tint('dolar').style}>
              <DolarTodayCard />
            </div>
          )}
        </div>
        )}
      </div>
      )}

      {show('contenido') && (
        <div className={tint('contenido').className} style={{ ...tint('contenido').style, order: orden('contenido') }}>
          <ContentToday contentPosts={deMarca(contentPosts, 'pets')} today={today} navigate={navigate} />
        </div>
      )}
      {show('notas') && (
        <div className={tint('notas').className} style={{ ...tint('notas').style, order: orden('notas') }}>
          <PinnedNotes notes={notes} navigate={navigate} />
        </div>
      )}
      </div>

      <HomeEditor open={editing} onClose={() => setEditing(false)} hidden={hidden} colors={homeColors} />
    </div>
  )
}

function PinnedNotes({ notes, navigate }) {
  const pinned = useMemo(() => sortNotes(notes.filter((n) => n.pinned && n.tipo !== 'evento')).slice(0, 3), [notes])
  return (
    <div className="card mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">Notas fijadas</div>
          <div className="card-sub">Lo que siempre tenés que tener a mano</div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('notas')}>
          Ver notas <IconChevronRight />
        </button>
      </div>
      {pinned.length === 0 ? (
        <EmptyState compact title="Nada fijado todavía" text="Fijá una nota importante para tenerla siempre a mano acá." />
      ) : (
        <div className="grid grid-3">
          {pinned.map((n) => {
            const progress = noteProgress(n)
            const preview = n.type === 'checklist' ? (n.items || []).slice(0, 3).map((i) => i.text).filter(Boolean).join(' · ') : n.content
            return (
              <div
                key={n.id}
                className="card nota-pastel"
                style={{ '--nota': NOTE_COLORS.find((c) => c.key === n.color)?.bg || '#F7F1EA', padding: 14, cursor: 'pointer' }}
                onClick={() => navigate('notas')}
              >
                {n.title && (
                  <div className="strong small" style={{ marginBottom: 4 }}>
                    {n.title}
                  </div>
                )}
                <div className="small muted" style={{ overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                  {progress ? `${progress.done}/${progress.total} hechas · ` : ''}
                  {preview || 'Sin contenido'}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ContentToday({ contentPosts, today, navigate }) {
  const { list, pending } = useMemo(() => contentTodayAlert(contentPosts, today), [contentPosts, today])
  return (
    <div className="card mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">Contenido de hoy</div>
          <div className="card-sub">Lo que tiene que salir hoy en redes</div>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => navigate('calendario')}>
          Ver calendario <IconChevronRight />
        </button>
      </div>
      {list.length === 0 ? (
        <EmptyState compact title="Nada planificado para hoy" text="Si te toca publicar, cargalo en el calendario." />
      ) : (
        <>
          {pending.length > 0 && (
            <div className="banner warn" style={{ marginBottom: 14 }}>
              <IconAlert />
              <span>{pending.map((p) => `⚠ Hoy sale ${contentCode(p.seq)} y todavía no está cargada en Buffer`).join(' · ')}</span>
            </div>
          )}
          <div className="list">
            {list.map((p) => {
              const safe = p.status === 'Cargado en Buffer' || p.status === 'Publicado'
              return (
                <div className="list-item" key={p.id}>
                  <ContentThumb post={p} size={38} radius={12} />
                  <div className="body">
                    <div className="title">
                      {safe ? (
                        <IconCheck style={{ width: 12, height: 12, color: 'var(--green)', verticalAlign: '-1px' }} />
                      ) : (
                        <IconAlert style={{ width: 12, height: 12, color: 'var(--terra)', verticalAlign: '-1px' }} />
                      )}{' '}
                      {contentCode(p.seq)} · {p.title}
                    </div>
                    <div className="sub">
                      {p.format}
                      {p.time ? ` · ${p.time} hs` : ''}
                      {safe ? ' · tranquilo, sale solo' : ' · falta cargar en Buffer'}
                    </div>
                  </div>
                  <ContentStatus status={p.status} />
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

/** Parte de una tarjeta que se abre solo si la querés ver. */
function VerMas({ texto, children }) {
  // Queda como lo dejaste, aunque recargues la página (en esta compu).
  const clave = `sanzo_vermas_${texto}`
  const [abierto, setAbierto] = useState(() => localStorage.getItem(clave) === '1')
  const alternar = () => {
    localStorage.setItem(clave, abierto ? '0' : '1')
    setAbierto(!abierto)
  }
  return (
    <>
      <button type="button" className="ver-mas" onClick={alternar} aria-expanded={abierto}>
        {abierto ? 'Ver menos ▴' : `${texto} ▾`}
      </button>
      {abierto && children}
    </>
  )
}

function Kpi({ icon: Icon, label, value, foot, tone = '', progress, tint, children }) {
  return (
    <div className={`card kpi hoverable ${tint?.className || ''}`} style={tint?.style}>
      <div className="kpi-label">
        <Icon /> {label}
      </div>
      <div>
        <div className={`kpi-value ${tone}`}>{value}</div>
        {progress !== undefined && (
          <div style={{ marginTop: 10 }}>
            <ProgressBar value={progress} thin />
          </div>
        )}
        {foot && <div className="kpi-foot">{foot}</div>}
        {children}
      </div>
      <IconPaw className="paw-deco" />
    </div>
  )
}

// Sanzo se fundó el 28 de julio. Contador de días + saludo especial el día del aniversario.
function SanzoAgeChip({ today }) {
  const days = daysBetween(SANZO_FOUNDED_DATE, today)
  if (days < 0) return null
  const isAnniversary = today.slice(5) === SANZO_FOUNDED_DATE.slice(5)
  const years = Math.floor(days / 365)
  const label = isAnniversary ? `¡Feliz cumpleaños, Sanzo! 🎉` : years >= 1 ? `${years} ${years === 1 ? 'año' : 'años'} de Sanzo` : `${days} ${days === 1 ? 'día' : 'días'} de Sanzo`
  return (
    <span className="chip ink" style={{ padding: '9px 14px', fontSize: 13 }} title={`Fundada el ${fmtDate(SANZO_FOUNDED_DATE)}`}>
      🐾 {label}
    </span>
  )
}



// Lo gastado en Meta Ads en el mes (mismo endpoint que la pestaña Ads). Se guarda un rato
// en la sesión para no pedirlo de nuevo cada vez que se vuelve al Inicio.
const ADS_CACHE_KEY = 'sanzo_ads5_'

// Gasto de cada anuncio por día desde el principio, en UNA sola consulta liviana (el servidor la guarda 30 min).
// Todos los bloques del Inicio (mes, período elegido, últimos 7 días) calculan desde acá: antes eran 3 informes enteros de Meta.
let historialPromesa = null
let historialAt = 0
function historialAds() {
  if (!historialPromesa || Date.now() - historialAt > 15 * 60 * 1000) {
    historialAt = Date.now()
    historialPromesa = fetchMeta('historial').then((d) => d.rows || [])
    historialPromesa.catch(() => {
      historialPromesa = null
    })
  }
  return historialPromesa
}
function readAdsCache(desde, hasta) {
  try {
    const c = JSON.parse(sessionStorage.getItem(ADS_CACHE_KEY + desde + '_' + hasta) || 'null')
    if (c && Array.isArray(c.campaigns) && Date.now() - c.at < 15 * 60 * 1000) return { loading: false, spend: c.spend, campaigns: c.campaigns, porDia: c.porDia || {}, porConjunto: c.porConjunto || {}, key: desde + hasta }
  } catch {
    /* sin caché */
  }
  return null
}
function useAdSpend(desde, hasta, enabled = true) {
  const key = desde + hasta
  const [raw, setSt] = useState(() => readAdsCache(desde, hasta) || { loading: true, spend: null, campaigns: [], key })
  // Si cambia el rango (ej. mes anterior), arranca de nuevo.
  const st = raw.key === key ? raw : readAdsCache(desde, hasta) || { loading: true, spend: null, campaigns: [], key }
  const today = hasta
  useEffect(() => {
    if (!st.loading || !enabled) return
    let cancel = false
    historialAds()
      .then((rows) => {
        // Del historial (gasto de cada anuncio por día) sale todo: total, por anuncio y por día.
        const byName = {}
        const porDia = {}
        // Por conjunto de anuncios (para ver las Métricas clave de uno solo).
        const porConjunto = {}
        let spend = 0
        for (const r of rows) {
          if (r.d < desde || r.d > today) continue
          const name = [r.c, r.asn, r.n].filter(Boolean).join(' | ') || 'Sin nombre'
          byName[name] = (byName[name] || 0) + r.s
          porDia[r.d] = (porDia[r.d] || 0) + r.s
          const cj = (porConjunto[r.as || r.asn || 'sin'] ||= { name: r.asn || 'Sin conjunto', campaign: r.c || '', spend: 0, porDia: {} })
          cj.spend += r.s
          cj.porDia[r.d] = (cj.porDia[r.d] || 0) + r.s
          spend += r.s
        }
        const campaigns = Object.entries(byName).map(([name, sp]) => ({ name, spend: sp }))
        if (cancel) return
        setSt({ loading: false, spend, campaigns, porDia, porConjunto, key })
        try {
          sessionStorage.setItem(ADS_CACHE_KEY + desde + '_' + today, JSON.stringify({ spend, campaigns, porDia, porConjunto, at: Date.now() }))
        } catch {
          /* no pasa nada */
        }
      })
      .catch(() => !cancel && setSt({ loading: false, spend: null, campaigns: [], key }))
    return () => {
      cancel = true
    }
  }, [st.loading, enabled, desde, today, key])
  return st
}

// Lo que Meta atribuye a sus anuncios con el píxel (compras y costo por compra), para un rango de fechas.
// Es el mismo endpoint "ads" que usa la pestaña Ads (más pesado que el historial de gasto); por eso solo
// se pide cuando el bloque "Ventas reales y anuncios" está visible.
function useAdsPixel(desde, hasta, enabled) {
  const key = desde + hasta
  const [st, setSt] = useState({ loading: true, total: null, key })
  useEffect(() => {
    if (!enabled) return
    let cancel = false
    fetchMeta('ads', { desde, hasta })
      .then((data) => !cancel && setSt({ loading: false, total: summarize(data?.total), ads: adsDesdeMeta(data), range: data?.range || null, key }))
      .catch(() => !cancel && setSt({ loading: false, total: null, key }))
    return () => {
      cancel = true
    }
  }, [desde, hasta, enabled, key])
  return st.key === key ? st : { loading: true, total: null, key }
}

// ---------- Qué se ve en el Inicio (cada socio elige el suyo) ----------
const HOME_ITEMS = [
  { group: 'Tarjetas', items: [
    ['kpi_ventas', 'Ventas del mes'],
    ['kpi_costo', 'Costo de lo vendido'],
    ['kpi_gastos', 'Gastos del mes'],
    ['kpi_neto', 'Ganancia neta del mes'],
    ['kpi_ads', 'Publicidad del mes'],
    ['kpi_netoads', 'Neto después de publicidad'],
    ['kpi_unidades', 'Unidades vendidas'],
    ['kpi_stock', 'Stock de kits'],
    ['kpi_recupero', 'Inversión recuperada'],
    ['kpi_seguidores', 'Seguidores (Instagram, Facebook y TikTok)'],
  ] },
  { group: 'Bloques', items: [
    ['metricas', 'Métricas clave (con mini-gráficos)'],
    ['lineas', 'Neto por combo'],
    ['mp', 'Mercado Pago (saldo y liquidaciones)'],
    ['misgraficos', 'Mis gráficos'],
    ['grafico', 'Gráfico de los últimos 30 días'],
    ['movimientos', 'Últimos movimientos'],
    ['dolar', 'Dólar de hoy'],
    ['contenido', 'Contenido de hoy'],
    ['notas', 'Notas fijadas'],
  ] },
]
// Seguidores por red al final del período elegido y cuánto cambió en ese período.
const REDES_SEG = [
  { key: 'instagram', label: 'Instagram', color: '#C1508A' },
  { key: 'facebook', label: 'Facebook', color: '#3B6FB6' },
  { key: 'tiktok', label: 'TikTok', color: '#2A201A' },
]
const PERIODOS_SEG = [
  { value: 'mes', label: 'Este mes' },
  { value: 'anterior', label: 'Mes anterior' },
  { value: 'semana', label: 'Esta semana' },
]
function seguidoresPeriodo(followers, today, periodo) {
  const orden = [...followers].filter((f) => f.date).sort((a, b) => (a.date < b.date ? -1 : 1))
  if (!orden.length) return null
  const mes = String(today).slice(0, 7)
  const [y, m] = mes.split('-').map(Number)
  const mesAnt = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
  const ultimoAntesDe = (fecha) => [...orden].reverse().find((f) => f.date < fecha)
  let fin, base
  if (periodo === 'anterior') {
    fin = ultimoAntesDe(`${mes}-01`)
    base = ultimoAntesDe(`${mesAnt}-01`)
  } else if (periodo === 'semana') {
    // Últimos 7 días: contra el último registro de hace una semana o antes.
    const hace7 = new Date(Date.parse(today) - 7 * 864e5).toISOString().slice(0, 10)
    fin = orden[orden.length - 1]
    base = [...orden].reverse().find((f) => f.date <= hace7) || null
  } else {
    fin = orden[orden.length - 1]
    base = ultimoAntesDe(`${mes}-01`)
  }
  if (!fin) return null
  const n = (f, k) => Number(f?.[k]) || 0
  const redes = REDES_SEG.map((r) => ({ ...r, valor: n(fin, r.key), cambio: base ? n(fin, r.key) - n(base, r.key) : null }))
  const total = redes.reduce((a, r) => a + r.valor, 0)
  const cambio = base ? redes.reduce((a, r) => a + r.cambio, 0) : null
  return { total, cambio, redes, desde: base?.date || null }
}

function SeguidoresCard({ followers, today, tint }) {
  const [periodo, setPeriodo] = useState('mes')
  const d = useMemo(() => seguidoresPeriodo(followers, today, periodo), [followers, today, periodo])
  const signo = (x) => (x > 0 ? `+${fmtNum(x)}` : x < 0 ? `−${fmtNum(-x)}` : '0')
  return (
    <div className={`card kpi hoverable seg-card ${tint?.className || ''}`} style={tint?.style}>
      <div className="row between" style={{ gap: 8, flexWrap: 'wrap' }}>
        <div className="kpi-label" style={{ margin: 0 }}>
          <IconUsers /> Seguidores
        </div>
        <div className="seg-periodos" role="radiogroup" aria-label="Período">
          {PERIODOS_SEG.map((p) => (
            <button key={p.value} type="button" role="radio" aria-checked={periodo === p.value} className={periodo === p.value ? 'active' : ''} onClick={() => setPeriodo(p.value)}>
              {p.label}
            </button>
          ))}
        </div>
      </div>
      {!d ? (
        <div className="kpi-foot mt-8">Todavía no hay datos de este período. Se cargan solos cada día desde Meta.</div>
      ) : (
        <>
          <div className="row" style={{ gap: 10, alignItems: 'baseline' }}>
            <div className="kpi-value">{fmtNum(d.total)}</div>
            {d.cambio !== null && <span className={`seg-delta ${d.cambio > 0 ? 'pos' : d.cambio < 0 ? 'neg' : ''}`}>{signo(d.cambio)}</span>}
          </div>
          <div className="seg-redes">
            {d.redes.map((r) => (
              <div key={r.key} className="seg-red" style={{ '--red': r.color }}>
                <span className="seg-red-nombre">{r.label}</span>
                <strong>{fmtNum(r.valor)}</strong>
                {r.cambio !== null && <span className={`seg-red-cambio ${r.cambio > 0 ? 'pos' : r.cambio < 0 ? 'neg' : ''}`}>{signo(r.cambio)}</span>}
              </div>
            ))}
          </div>
        </>
      )}
      <VerMas texto="Ver mensajes para responder"><Bandeja /></VerMas>
    </div>
  )
}

// Cada cuánto se vuelven a pedir mensajes y comentarios con el hub abierto.
const REFRESCO_MS = 2 * 60 * 1000

const haceCuanto = (f) => {
  const min = Math.round((Date.now() - Date.parse(f)) / 60000)
  return min < 60 ? `hace ${Math.max(1, min)} min` : min < 1440 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} d`
}

// Mensajes directos para responder. Se actualizan solos cada 2 minutos y al volver a la pestaña.
function Bandeja() {
  const [vuelta, setVuelta] = useState(0)
  useEffect(() => {
    const otra = () => document.visibilityState === 'visible' && setVuelta((v) => v + 1)
    const id = setInterval(otra, REFRESCO_MS)
    document.addEventListener('visibilitychange', otra)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', otra)
    }
  }, [])
  return (
    <>
      <MensajesDirectos vuelta={vuelta} onActualizar={() => setVuelta((v) => v + 1)} />
    </>
  )
}

const BANDEJA_LINK = { instagram: 'https://www.instagram.com/direct/inbox/', facebook: 'https://business.facebook.com/latest/inbox' }

function MensajesDirectos({ vuelta, onActualizar }) {
  const [d, setD] = useState(null)
  const [todos, setTodos] = useState(false)
  useEffect(() => {
    let cancel = false
    fetchMeta('mensajes', { v: Date.now() })
      .then((x) => !cancel && setD(x))
      .catch((e) => !cancel && setD({ error: e.message }))
    return () => {
      cancel = true
    }
  }, [vuelta])
  const pendientes = (d?.mensajes || []).filter((m) => !m.respondido)
  const ver = todos ? pendientes : pendientes.slice(0, 4)
  return (
    <div className="seg-coments">
      <div className="row between" style={{ gap: 8 }}>
        <span className="kpi-label" style={{ margin: 0 }}>Mensajes para responder</span>
        <span className="row" style={{ gap: 6 }}>
          {pendientes.length > 0 && <span className="small seg-coment-pend">{pendientes.length}</span>}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onActualizar} title="Actualizar ahora">↻</button>
        </span>
      </div>
      {!d && <span className="muted small">Trayendo mensajes…</span>}
      {d?.error && <span className="muted small" title={d.error}>No se pudieron leer los mensajes.</span>}
      {d?.sinPermiso && <span className="muted small">Falta darle permiso al búnker en Meta para leer los mensajes. Mientras tanto, abrilos desde acá abajo.</span>}
      {d && !d.error && !d.sinPermiso && !pendientes.length && <span className="muted small">Todo respondido 🙌</span>}
      {ver.map((m) => (
        <a key={m.id} className="seg-coment" href={BANDEJA_LINK[m.red]} target="_blank" rel="noreferrer" title="Abrir para responder">
          <span className="seg-coment-foto">
            <span className="seg-coment-sinfoto" style={{ display: 'grid', placeItems: 'center' }}>✉️</span>
            <i style={{ background: RED_COM[m.red].color }}>{RED_COM[m.red].txt}</i>
          </span>
          <span style={{ minWidth: 0 }}>
            <span className="seg-coment-txt">
              {m.usuario ? <b>{m.red === 'instagram' ? `@${m.usuario}` : m.usuario} </b> : null}
              {m.texto}
            </span>
            <span className="seg-coment-meta">{haceCuanto(m.fecha)}</span>
          </span>
        </a>
      ))}
      {pendientes.length > 4 && (
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTodos(!todos)}>
          {todos ? 'Ver menos' : `Ver los ${pendientes.length}`}
        </button>
      )}
      <div className="seg-coment-pie small muted">
        <a href={BANDEJA_LINK.instagram} target="_blank" rel="noreferrer">Instagram ↗</a> · <a href={BANDEJA_LINK.facebook} target="_blank" rel="noreferrer">Facebook ↗</a> ·{' '}
        <a href="https://www.tiktok.com/messages" target="_blank" rel="noreferrer">TikTok ↗</a>
      </div>
    </div>
  )
}

const RED_COM = {
  instagram: { txt: 'IG', color: '#d6249f' },
  facebook: { txt: 'FB', color: '#1877f2' },
}

// Columnitas: cuántas unidades de cada producto se vendieron en el mes.
// Lo de hoy, arriba del gráfico de Unidades vendidas: cuántas ventas y si el día va positivo o negativo.
// Mismo neto que el gráfico de neto por día: ventas − costo − packaging − comisión − gastos del día − publicidad de hoy.
// `pub`: lo gastado hoy en Meta (undefined mientras carga, null si no se pudo traer).
function VentasHoy({ hoy, pub }) {
  const neto = Math.round(hoy.ventas - hoy.costo - hoy.packaging - hoy.comision - hoy.gastosOperativos - (pub || 0))
  const tono = neto > 0 ? 'pos' : neto < 0 ? 'neg' : ''
  return (
    <div className="ventas-hoy">
      <div className="ventas-hoy-fila">
        <span>Ventas hoy</span>
        <b>{hoy.cant ? `${fmtNum(hoy.cant)} ${hoy.cant === 1 ? 'venta' : 'ventas'} · ${fmtNum(hoy.unidades)} ${hoy.unidades === 1 ? 'unidad' : 'unidades'}` : 'Todavía ninguna'}</b>
      </div>
      <div className="ventas-hoy-fila">
        <span title="Ventas de hoy menos costo, packaging, comisión, gastos de hoy y lo gastado hoy en Meta">Neto del día{pub ? ` (con ${fmtARS(pub)} de publi)` : ''}</span>
        <b className={tono}>{pub === undefined ? '…' : `${neto > 0 ? '+' : neto < 0 ? '− ' : ''}${fmtARS(Math.abs(neto))}`}</b>
      </div>
      {pub === null && <div className="ventas-hoy-nota">Sin la publicidad: no se pudo traer de Meta</div>}
    </div>
  )
}

// Ventas del mes (cantidad de compras) con una barra partida por canal: Tienda online, Mercado Libre, etc.
// Va dentro de "Unidades vendidas" (pedido de Santino); si esa tarjeta está oculta, en "Inversión recuperada".
function VentasPorCanal({ hubSales, titulo }) {
  if (!hubSales || !hubSales.all) return null
  const total = hubSales.channels.reduce((a, c) => a + c.n, 0) || 1
  return (
    <div className="recupero-ventas">
      <div className="recupero-ventas-head">
        <span className="kpi-label" style={{ margin: 0 }}>{titulo}</span>
        <span className="recupero-ventas-num">{fmtNum(hubSales.all)}</span>
      </div>
      <div className="canal-barra" role="img" aria-label={hubSales.channels.map((c) => `${c.name}: ${c.n}`).join(', ')}>
        {hubSales.channels.map((c, i) => (
          <span key={c.name} className={`canal-seg c${i % 4}`} style={{ width: `${(c.n / total) * 100}%` }} title={`${c.name}: ${c.n} · ${fmtARS(c.ars)}`} />
        ))}
      </div>
      <div className="canal-leyenda">
        {hubSales.channels.map((c, i) => (
          <span key={c.name} title={fmtARS(c.ars)}>
            <i className={`canal-punto c${i % 4}`} /> {c.name}: <b>{c.n}</b>
          </span>
        ))}
      </div>
    </div>
  )
}

// Debajo de la barra de "Inversión recuperada" (pedido de Santino, 6 dic 2026): las barras de ¿Es rentable?
// de este mes (Chapitas y Kit) y abajo lo que Meta atribuye a sus anuncios con el píxel.
function VentasAnuncios({ hubSales, pixel, conVentas, dePer }) {
  if (!hubSales) return null
  return (
    <>
      {conVentas && <VentasPorCanal hubSales={hubSales} titulo={`Ventas ${dePer}`} />}
      <div className="recupero-ventas">
        <span className="kpi-label" style={{ margin: 0 }}>¿Es rentable? {dePer === 'del mes' ? '· este mes' : dePer}</span>
        {pixel.loading ? <span className="muted small">Trayendo los anuncios…</span> : pixel.ads?.length && pixel.range ? <RentableLineas ads={pixel.ads} range={pixel.range} compacto /> : <span className="muted small">No se pudo traer de Meta.</span>}
        <div className="recupero-ventas-fila">
          <span title="Las compras que Meta atribuye a sus anuncios con el píxel">Compras que Meta atribuye a anuncios</span>
          <strong>{pixel.total ? `${fmtNum(pixel.total.purchases)} · ${fmtARS(pixel.total.costPerPurchase)} c/u` : pixel.loading ? '…' : '—'}</strong>
        </div>
      </div>
    </>
  )
}

function UnidadesPorProducto({ sales, products, desde, hasta }) {
  const filas = useMemo(() => {
    const por = new Map()
    for (const s of sales) if (s.date >= desde && s.date <= hasta) por.set(s.productId, (por.get(s.productId) || 0) + (Number(s.qty) || 0))
    return [...por.entries()]
      .filter(([, q]) => q > 0)
      .map(([id, q]) => ({ id, q, nombre: nombreProducto(products, id, id) }))
      .sort((a, b) => b.q - a.q)
      .slice(0, 8)
  }, [sales, products, desde, hasta])
  if (!filas.length) return null
  const max = Math.max(...filas.map((f) => f.q))
  return (
    <div className="unid-cols" role="img" aria-label={filas.map((f) => `${f.nombre}: ${f.q}`).join(', ')}>
      {filas.map((f) => (
        <div key={f.id} className="unid-col" title={`${f.nombre}: ${f.q}`}>
          <span className="unid-num">{f.q}</span>
          <span className="unid-pista">
            <span className="unid-barra" style={{ '--h': `${Math.max(6, (f.q / max) * 100)}%` }} />
          </span>
          <span className="unid-nombre">{f.nombre}</span>
        </div>
      ))}
    </div>
  )
}

const KPI_KEYS = HOME_ITEMS[0].items.map(([k]) => k)
// Bloques que se pueden mover en el Inicio (el gráfico va junto con Últimos movimientos y el dólar).
const BLOQUES_INICIO = [
  ['kpis', 'Tarjetas de arriba'],
  ['metricas', 'Métricas clave'],
  ['lineas', 'Neto por combo'],
  ['mp', 'Mercado Pago'],
  ['misgraficos', 'Mis gráficos'],
  ['grafico', 'Gráfico + movimientos + dólar'],
  ['contenido', 'Contenido de hoy'],
  ['notas', 'Notas fijadas'],
]

function HomeEditor({ open, onClose, hidden, colors }) {
  const { state, updateSettings } = useApp()
  const user = state.settings.currentUser
  const [picking, setPicking] = useState(null)
  // Copiar todo mi orden (menú, Inicio, gráficos) al otro socio (pedido de Santino, 5 dic 2026).
  const otro = user === 'santino' ? 'renzo' : 'santino'
  const otroNombre = state.partners?.[otro]?.name || (otro === 'renzo' ? 'Renzo' : 'Santino')
  const [copiado, setCopiado] = useState(false)
  const copiarAlOtro = () => {
    const st = state.settings
    const patch = {}
    for (const k of ['navLayout', 'homeOrder', 'homeHidden', 'homeColors', 'chartsHidden', 'homeCharts', 'adsOrder', 'adsHidden']) {
      if (st[k]?.[user] !== undefined) patch[k] = { ...(st[k] || {}), [otro]: JSON.parse(JSON.stringify(st[k][user])) }
    }
    updateSettings(patch)
    setCopiado(true)
  }
  const setColor = (key, color) => {
    const next = { ...colors }
    if (color) next[key] = color
    else delete next[key]
    updateSettings({ homeColors: { ...(state.settings.homeColors || {}), [user]: next } })
    setPicking(null)
  }
  const toggle = (key) => {
    const next = hidden.includes(key) ? hidden.filter((k) => k !== key) : [...hidden, key]
    updateSettings({ homeHidden: { ...(state.settings.homeHidden || {}), [user]: next } })
  }
  // Orden de los bloques: flechitas para subir o bajar cada uno.
  const guardado = state.settings.homeOrder?.[user] || []
  const ordenActual = [...guardado.filter((k) => BLOQUES_INICIO.some((b) => b[0] === k)), ...BLOQUES_INICIO.map((b) => b[0]).filter((k) => !guardado.includes(k))]
  const mover = (i, j) => {
    if (j < 0 || j >= ordenActual.length) return
    const next = [...ordenActual]
    const [k] = next.splice(i, 1)
    next.splice(j, 0, k)
    updateSettings({ homeOrder: { ...(state.settings.homeOrder || {}), [user]: next } })
  }
  return (
    <Modal open={open} onClose={onClose} title="Personalizar el Inicio" subtitle="Tocá el ojito para mostrar u ocultar, el circulito para ponerle color y las flechitas de abajo para cambiar el orden. Se guarda solo, para vos." size="narrow">
      {HOME_ITEMS.map((g) => (
        <div key={g.group} style={{ marginBottom: 16 }}>
          <div className="menu-editor-sep" style={{ borderTop: 0, marginTop: 0 }}>{g.group}</div>
          <div className="menu-editor">
            {g.items.map(([key, label]) => {
              const on = !hidden.includes(key)
              const color = colors[key]
              return (
                <div key={key}>
                  <div className={`menu-editor-row ${on ? '' : 'home-off'}`}>
                    <button type="button" className="menu-editor-icon home-eye" onClick={() => toggle(key)} title={on ? 'Ocultar' : 'Mostrar'} style={color ? { color, background: `${color}1f` } : undefined}>
                      {on ? <IconEye /> : <IconEyeOff />}
                    </button>
                    <span className="menu-editor-label" onClick={() => toggle(key)} style={{ cursor: 'pointer' }}>
                      {label}
                    </span>
                    <span className={`chip ${on ? 'green' : ''}`}>{on ? 'Se ve' : 'Oculto'}</span>
                    <button
                      type="button"
                      className="menu-editor-swatch"
                      style={color ? { background: color, borderColor: color } : undefined}
                      onClick={() => setPicking(picking === key ? null : key)}
                      aria-label={`Color de ${label}`}
                      title="Elegir color"
                    />
                  </div>
                  {picking === key && (
                    <div className="menu-editor-palette">
                      <button type="button" className={`menu-editor-color none ${!color ? 'selected' : ''}`} onClick={() => setColor(key, null)} title="Sin color" aria-label="Sin color">
                        <IconX />
                      </button>
                      {MENU_COLORS.map((c) => (
                        <button type="button" key={c.value} className={`menu-editor-color ${color === c.value ? 'selected' : ''}`} style={{ background: c.value }} onClick={() => setColor(key, c.value)} title={c.name} aria-label={c.name}>
                          {color === c.value && <IconCheck />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
      <div style={{ marginBottom: 16 }}>
        <div className="menu-editor-sep" style={{ borderTop: 0, marginTop: 0 }}>Orden de los bloques</div>
        <div className="menu-editor">
          {ordenActual.map((k, i) => (
            <div key={k} className="menu-editor-row">
              <span className="menu-editor-grip" aria-hidden>
                {i + 1}
              </span>
              <span className="menu-editor-label">{BLOQUES_INICIO.find((b) => b[0] === k)?.[1]}</span>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => mover(i, i - 1)} disabled={i === 0} aria-label="Subir">
                <IconChevronDown style={{ transform: 'rotate(180deg)' }} />
              </button>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => mover(i, i + 1)} disabled={i === ordenActual.length - 1} aria-label="Bajar">
                <IconChevronDown />
              </button>
            </div>
          ))}
        </div>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', marginTop: 8, gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-ghost btn-sm" onClick={copiarAlOtro} title="Copia el orden y los colores del menú, lo que se ve en el Inicio y Mis gráficos">
          {copiado ? `✓ Listo, ${otroNombre} ya lo tiene` : `Pasarle este mismo orden a ${otroNombre}`}
        </button>
        <button className="btn btn-primary" onClick={onClose}>
          <IconCheck /> Listo
        </button>
      </div>
    </Modal>
  )
}

// ---------- Neto por línea (por combo) ----------
// Cada línea es lo que la gente compró: Kit completo, cada Combo, Chapitas 3x2, chapitas sueltas y el resto.
// Lo que se vendió, menos material, packaging, comisión y la publicidad de sus anuncios.
// Packaging editable (por unidad): chapitas para las dos líneas de chapitas, resto para todo lo demás
// (kit incluido: la bolsa grande es la misma para combos, kits y demás — Renzo, 2026-12-18).
const LINES = [
  { key: 'chapitas', label: 'Chapitas' },
  { key: 'resto', label: 'Resto de productos' },
]
const PACK_DE = (linea) => (linea.startsWith('chapitas') ? 'chapitas' : 'resto')
const ORDEN_LINEAS = (k) => (k === 'kit' ? 0 : k.startsWith('combo:') ? 1 : k === 'chapitas3x2' ? 2 : k === 'chapitas' ? 3 : 4)
function nombreLinea(k) {
  if (k === 'kit') return 'Kit completo'
  if (k === 'chapitas3x2') return 'Chapitas 3x2'
  if (k === 'chapitas') return 'Chapitas sueltas'
  if (k.startsWith('combo:')) return k.slice(6)
  return 'Otros productos'
}
// Lo que eligió en la web viene en la nota de la venta: "Pedido web SZ-X · Combo Sol · …".
const itemDeVenta = (s) => (s.notes || '').match(/^Pedido web \S+ · ([^·]+)/)?.[1]?.trim() || ''
function lineaDeVenta(s, chapitasDe) {
  const item = itemDeVenta(s)
  if (s.productId === 'kit' || /^kit/i.test(item)) return 'kit'
  if (/^combo/i.test(item)) return `combo:${item.replace(/^combo/i, 'Combo')}`
  if (s.productId === 'chapita') return (chapitasDe.get(compraDe(s)) || 0) >= 3 ? 'chapitas3x2' : 'chapitas'
  return 'resto'
}
const compraDe = (s) => (s.webOrderId ? `o:${s.webOrderId}` : purchaseKey(s))

// Publicidad de cada línea, por el nombre de campaña + conjunto + anuncio en Meta. Lo de chapitas se reparte
// entre 3x2 y sueltas según lo vendido de cada una; "combo sol" va a ese combo; "kit" o "combo", al kit.
function adsPorLinea(campaigns, porLinea) {
  const out = {}
  const sumar = (k, v) => (out[k] = (out[k] || 0) + v)
  for (const c of campaigns || []) {
    const n = c.name || ''
    if (/chapit/i.test(n)) {
      const v3 = porLinea.chapitas3x2?.ventas || 0
      const vs = porLinea.chapitas?.ventas || 0
      if (v3 + vs > 0) {
        sumar('chapitas3x2', (c.spend * v3) / (v3 + vs))
        sumar('chapitas', (c.spend * vs) / (v3 + vs))
      } else sumar(/3x2/i.test(n) ? 'chapitas3x2' : 'chapitas', c.spend)
      continue
    }
    const combo = Object.keys(porLinea).find((k) => k.startsWith('combo:') && n.toLowerCase().includes(k.slice(6).toLowerCase()))
    if (combo) sumar(combo, c.spend)
    else if (/kit|combo/i.test(n)) sumar('kit', c.spend)
    else sumar('resto', c.spend)
  }
  return out
}


// Números de un rango de fechas (from/to 'AAAA-MM-DD', inclusive): totales y desglose por línea.
// Con webOrders, también la comisión de Mercado Pago de cada pedido web pagado, repartida entre sus líneas
// según lo que se cobró de cada una. Las ventas a mano (efectivo, transferencia) no pagan comisión.
function computeRange({ sales, expenses, products, rate, pack, from, to, webOrders, settings }) {
  const ms = sales.filter((s) => inRange(s.date, from, to))
  const me = expenses.filter((e) => inRange(e.date, from, to))
  // Ventas sin el envío: lo que se cobra de envío se le paga al Correo / Fácil Uno, no es ganancia. Va aparte (envios).
  const ventas = ms.reduce((a, s) => a + saleRevenue(s), 0)
  const envios = ms.reduce((a, s) => a + (Number(s.shipping) || 0), 0)
  const gastos = sumExpenses(me, rate)
  const gastosOperativos = sumExpenses(me.filter((e) => !STOCK_CATEGORIES.includes(e.category)), rate)
  const gastosPackaging = sumExpenses(me.filter((e) => e.category === 'Packaging'), rate)
  const costUnit = costosPorFecha(products, rate)
  const porLinea = {}
  // Chapitas por compra, para saber cuáles entraron en el 3x2.
  const chapitasDe = new Map()
  for (const s of ms) if (s.productId === 'chapita') chapitasDe.set(compraDe(s), (chapitasDe.get(compraDe(s)) || 0) + (Number(s.qty) || 0))
  const porPedido = new Map()
  for (const s of ms) {
    const key = lineaDeVenta(s, chapitasDe)
    const l = (porLinea[key] ||= { ventas: 0, costo: 0, packaging: 0, comision: 0, unidades: 0 })
    const q = Number(s.qty) || 0
    l.ventas += saleRevenue(s)
    l.costo += q * (costUnit.get(s.productId, s.date) || 0)
    l.packaging += q * (Number(pack[PACK_DE(key)]) || 0)
    l.unidades += q
    if (s.webOrderId) {
      const p = porPedido.get(s.webOrderId) || { total: 0, lineas: {} }
      p.total += saleRevenue(s)
      p.lineas[key] = (p.lineas[key] || 0) + saleRevenue(s)
      porPedido.set(s.webOrderId, p)
    }
  }
  if (webOrders?.length && porPedido.size) {
    const byId = new Map(webOrders.map((o) => [o.id, o]))
    for (const [id, p] of porPedido) {
      const fee = comisionPedidoMP(byId.get(id), settings)
      if (!fee) continue
      for (const [key, v] of Object.entries(p.lineas)) porLinea[key].comision += p.total ? (fee * v) / p.total : fee / Object.keys(p.lineas).length
    }
  }
  const lineas = Object.values(porLinea)
  const costo = lineas.reduce((a, l) => a + l.costo, 0)
  const packaging = lineas.reduce((a, l) => a + l.packaging, 0)
  const comision = lineas.reduce((a, l) => a + l.comision, 0)
  // Igual que el Total de Neto por combo (sin la publicidad): también descuenta la comisión de MP / ML.
  const neto = ventas - costo - packaging - comision - gastosOperativos
  return { ventas, envios, gastos, gastosOperativos, gastosPackaging, costo, packaging, comision, neto, porLinea, unidades: sumUnits(ms), cant: countPurchases(ms) }
}

function prevMonthKey(today) {
  const [y, mo] = today.slice(0, 7).split('-').map(Number)
  return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`
}
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const ROMANOS = ['I', 'II', 'III', 'IV']
const lastDayOf = (mk) => new Date(Number(mk.slice(0, 4)), Number(mk.slice(5, 7)), 0).getDate()
const dd = (n) => String(n).padStart(2, '0')
// Semanas del mes: I = 1 al 7, II = 8 al 14, III = 15 al 21, IV = 22 a fin de mes.
function weekRange(mk, i) {
  const from = 1 + i * 7
  const to = i === 3 ? lastDayOf(mk) : from + 6
  return { from: `${mk}-${dd(from)}`, to: `${mk}-${dd(to)}`, d1: from, d2: to }
}

const mesNombre = (k) => MONTHS_ES[Number(k.slice(5, 7)) - 1]

/**
 * Período elegido en Neto por combo (lo usa también el gráfico de abajo, así muestran lo mismo).
 * mes: 'actual' | 'anterior'. vista: 'hoy' | 'mes' | 'todo' (histórico, desde la primera venta) | 0..3 (semana I a IV).
 */
function periodoDe(mes, vista, today, desde = SANZO_FOUNDED_DATE) {
  const prevMk = prevMonthKey(today)
  const curMk = today.slice(0, 7)
  const mk = vista === 'mes' || typeof vista === 'number' ? (mes === 'actual' ? curMk : prevMk) : curMk
  if (vista === 'hoy') return { from: today, to: today, titulo: 'Hoy', mk, curMk, prevMk }
  if (vista === 'ayer') { const ay = addDays(today, -1); return { from: ay, to: ay, titulo: `Ayer (${fmtDate(ay).slice(0, 5)})`, mk, curMk, prevMk } }
  const ultimos = { u7: 7, u14: 14, u30: 30 }[vista]
  if (ultimos) return { from: addDays(today, -(ultimos - 1)), to: today, titulo: `Últimos ${ultimos} días`, mk, curMk, prevMk }
  if (vista === 'todo') return { from: desde, to: today, titulo: `Histórico (desde el ${fmtDate(desde)})`, mk, curMk, prevMk }
  if (vista === 'mes') return { from: `${mk}-01`, to: `${mk}-${dd(lastDayOf(mk))}`, titulo: mk === curMk ? 'Este mes' : `Mes anterior (${mesNombre(mk)})`, mk, curMk, prevMk }
  const w = weekRange(mk, vista)
  return { from: w.from, to: w.to, titulo: `Semana ${ROMANOS[vista]} de ${mesNombre(mk)} (${w.d1} al ${w.d2})`, mk, curMk, prevMk }
}

/** Publicidad del período: la suma por anuncio (la misma que se reparte por combo), o el total si no vino el detalle. */
const publicidadDe =(ads) => (ads.spend === null ? 0 : ads.campaigns?.length ? ads.campaigns.reduce((a, c) => a + c.spend, 0) : ads.spend || 0)

function Compara({ label, ahora, antes, num }) {
  const cambio = antes ? ((ahora - antes) / Math.abs(antes)) * 100 : null
  return (
    <span className="lineas-compara-item">
      {label}: <b>{num ? fmtNum(antes) : fmtARS(antes)}</b> → <b>{num ? fmtNum(ahora) : fmtARS(ahora)}</b>
      {cambio !== null && Math.abs(cambio) >= 0.5 && <span className={`mc-delta ${cambio > 0 ? 'up' : 'down'}`}>{cambio > 0 ? '+' : ''}{fmtDecimal(cambio, 0)}%</span>}
    </span>
  )
}

/** Botones de período del Inicio: mandan en los cuadraditos de arriba, Métricas clave y Neto por combo. */
function BarraPeriodo({ periodo, today, combos }) {
  const { mes, setMes, vista, setVista, curMk, prevMk, solo, setSolo } = periodo
  const mesCap = (k) => mesNombre(k).replace(/^./, (c) => c.toUpperCase())
  const semanaFutura = (i) => mes === 'actual' && weekRange(curMk, i).from > today
  const mesOSemana = vista === 'mes' || typeof vista === 'number'
  const opciones = [...new Set(['kit', 'chapitas3x2', 'chapitas', ...combos])].sort((a, b) => ORDEN_LINEAS(a) - ORDEN_LINEAS(b) || a.localeCompare(b))
  const chip = (on, onClick, label, disabled) => (
    <button key={label} type="button" className={`chip-toggle ${on ? 'on' : ''}`} onClick={onClick} disabled={disabled} style={disabled ? { opacity: 0.4, cursor: 'default' } : undefined}>
      {label}
    </button>
  )
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
      <select className={`select lineas-solo ${solo ? 'on' : ''}`} value={solo} onChange={(e) => setSolo(e.target.value)} title="Ver un solo combo en Neto por combo y sus gráficos">
        <option value="">Todos los combos</option>
        {opciones.map((k) => (
          <option key={k} value={k}>
            Solo {nombreLinea(k)}
          </option>
        ))}
      </select>
      {chip(vista === 'hoy', () => setVista('hoy'), 'Hoy')}
      {chip(vista === 'ayer', () => setVista('ayer'), 'Ayer')}
      {chip(vista === 'u7', () => setVista('u7'), '7 días')}
      {chip(vista === 'u14', () => setVista('u14'), '14 días')}
      {chip(vista === 'u30', () => setVista('u30'), '30 días')}
      {chip(mesOSemana && mes === 'actual', () => { setMes('actual'); if (!mesOSemana || semanaFutura(vista)) setVista('mes') }, 'Este mes')}
      {chip(mesOSemana && mes === 'anterior', () => { setMes('anterior'); if (!mesOSemana) setVista('mes') }, mesCap(prevMk))}
      {chip(vista === 'todo', () => setVista('todo'), 'Histórico')}
      <span style={{ width: 1, alignSelf: 'stretch', background: 'var(--border, #e5ddd3)', margin: '0 4px' }} />
      {ROMANOS.map((r, i) =>
        chip(vista === i, () => { if (!mesOSemana) setMes('actual'); setVista(vista === i ? 'mes' : i) }, `Sem ${r}`, (mesOSemana ? mes === 'actual' : true) && weekRange(curMk, i).from > today),
      )}
    </div>
  )
}

function NetoPorLinea({ periodo, ads, m, pack, tint, navigate, graficos, antes, ahora }) {
  const { state, updateSettings } = useApp()
  const lineasConInsumos = useMemo(() => new Set((state.settings.insumos || []).filter((i) => Number(i.costoUnitario) > 0).map((i) => i.linea).filter(Boolean)), [state.settings.insumos])
  const { titulo, solo, vista } = periodo
  const [editPack, setEditPack] = useState(false)
  const sinAds = ads.spend === null
  const adsByLine = sinAds ? {} : adsPorLinea(ads.campaigns, m.porLinea)
  const vacia = { ventas: 0, costo: 0, packaging: 0, comision: 0 }
  const todas = [...new Set([...Object.keys(m.porLinea), ...Object.keys(adsByLine)])].sort((a, b) => ORDEN_LINEAS(a) - ORDEN_LINEAS(b) || a.localeCompare(b))
  const allRows = todas.map((key) => {
    const d = m.porLinea[key] || vacia
    const pub = adsByLine[key] || 0
    return { key, label: nombreLinea(key), ventas: d.ventas, costo: d.costo, packaging: d.packaging, comision: d.comision, pub, neto: d.ventas - d.costo - d.packaging - d.comision - pub }
  })
  const rows = solo ? allRows.filter((r) => r.key === solo) : allRows
  const unaSola = solo ? rows[0] || { key: solo, label: nombreLinea(solo), ...vacia, pub: 0, neto: 0 } : null
  const sumLines = allRows.reduce((a, r) => a + r.neto, 0)
  const total = sumLines - m.gastosOperativos
  const money = (v, neg) => (v ? `${neg ? '− ' : ''}${fmtARS(v)}` : '—')
  const setPack = (key, v) => updateSettings({ packagingPorLinea: { ...pack, [key]: Math.max(0, Number(v) || 0) } })
  return (
    <div className={`card mt-24 ${tint.className}`} style={tint.style}>
      {graficos}
      <div className="card-head">
        <div>
          <div className="card-title">Neto por combo</div>
          <div className="card-sub">{titulo}: lo que se vendió, menos material, packaging, comisión de Mercado Pago y publicidad de cada combo</div>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('ads')}>
            Ver Ads <IconChevronRight />
          </button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table lineas-table">
          <thead>
            <tr>
              <th>Línea</th>
              <th className="num">Ventas</th>
              <th className="num">Material</th>
              <th className="num">Packaging</th>
              <th className="num" title="Mercado Pago en la web; en Mercado Libre, lo que se queda ML">Comisión MP / ML</th>
              <th className="num">Publicidad</th>
              <th className="num">Neto</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="strong">{r.label}</td>
                <td className="num">{money(r.ventas)}</td>
                <td className="num neg">{money(r.costo, true)}</td>
                <td className="num neg">{money(r.packaging, true)}</td>
                <td className="num neg">{money(r.comision, true)}</td>
                <td className="num neg">{sinAds ? '?' : money(r.pub, true)}</td>
                <td className={`num strong ${r.neto >= 0 ? 'pos' : 'neg'}`}>{fmtARS(r.neto)}</td>
              </tr>
            ))}
            {unaSola && !rows.length && (
              <tr>
                <td className="strong">{unaSola.label}</td>
                <td colSpan={6} className="small muted">Sin ventas ni publicidad en este período</td>
              </tr>
            )}
            {!solo && (
            <tr className="lineas-sub">
              <td>{vista === 'hoy' ? 'Otros gastos de hoy' : vista === 'ayer' ? 'Otros gastos de ayer' : vista === 'mes' ? 'Otros gastos del mes' : vista === 'todo' ? 'Otros gastos (todos)' : typeof vista === 'number' ? 'Otros gastos de la semana' : 'Otros gastos del período'}</td>
              <td colSpan={5} className="small muted">Envíos, apps, comisiones, etc. (sin stock ni packaging, que ya van arriba)</td>
              <td className="num neg">{money(m.gastosOperativos, true)}</td>
            </tr>
            )}
            {!solo && (
            <tr className="lineas-total">
              <td>Total</td>
              <td className="num">{fmtARS(m.ventas)}</td>
              <td className="num neg">{money(m.costo, true)}</td>
              <td className="num neg">{money(m.packaging, true)}</td>
              <td className="num neg">{money(m.comision, true)}</td>
              <td className="num neg">{sinAds ? '?' : money(publicidadDe(ads), true)}</td>
              <td className={`num ${total >= 0 ? 'pos' : 'neg'}`}>{fmtARS(total)}</td>
            </tr>
            )}
          </tbody>
        </table>
      </div>
      {antes && !solo && (antes.ventas > 0 || ahora.ventas > 0) && (
        <div className="lineas-compara small">
          <span className="muted">Contra los {antes.salta ? 'últimos ' : ''}{fmtDate(antes.desde).slice(0, 5) === fmtDate(antes.hasta).slice(0, 5) ? `del ${fmtDate(antes.desde).slice(0, 5)}` : `días del ${fmtDate(antes.desde).slice(0, 5)} al ${fmtDate(antes.hasta).slice(0, 5)}`}{antes.salta ? ', sin contar la pausa' : ''}:</span>
          <Compara label="Ventas" ahora={ahora.ventas} antes={antes.ventas} />
          <Compara label="Compras" ahora={ahora.cant} antes={antes.cant} num />
          <Compara label="Neto final" ahora={ahora.neto} antes={antes.neto} />
          {antes.sinAds && <span className="muted">(sin publicidad del período anterior)</span>}
        </div>
      )}
      <div className="row small muted" style={{ marginTop: 10, gap: 8, flexWrap: 'wrap' }}>
        <span>
          Packaging por unidad: chapita {fmtARS(pack.chapitas)} · resto (kits incluidos) {fmtARS(pack.resto)}
          {m.gastosPackaging > 0 && ` · en Gastos, este período se compraron ${fmtARS(m.gastosPackaging)} de packaging`}
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditPack((v) => !v)}>
          {editPack ? 'Listo' : 'Cambiar'}
        </button>
      </div>
      {editPack && (
        <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
          {LINES.map((l) =>
            lineasConInsumos.has(l.key) ? (
              <label key={l.key} className="field" style={{ minWidth: 180 }}>
                <span className="small">{l.label} ($ por unidad)</span>
                <span className="input" style={{ display: 'flex', alignItems: 'center', color: 'var(--caramel-dark)' }}>
                  {fmtARS(pack[l.key])} · se calcula solo
                </span>
              </label>
            ) : (
              <label key={l.key} className="field" style={{ minWidth: 140 }}>
                <span className="small">{l.label} ($ por unidad)</span>
                <input className="input" type="number" min="0" defaultValue={pack[l.key]} onBlur={(e) => setPack(l.key, e.target.value)} />
              </label>
            ),
          )}
          {lineasConInsumos.size > 0 && (
            <div className="small muted" style={{ width: '100%' }}>
              Las que tienen compras de packaging anotadas en Gastos no se editan acá: el costo sale solo.
            </div>
          )}
        </div>
      )}
      {sinAds && <div className="small muted" style={{ marginTop: 8 }}>{ads.loading ? 'Trayendo la publicidad de Meta…' : 'No se pudo traer la publicidad de Meta: el neto no la descuenta.'}</div>}
    </div>
  )
}

// Gráficos que cada socio fija desde la pestaña Gráficos (botón "Al Inicio").
function MisGraficos({ tint, navigate }) {
  const { state, updateSettings } = useApp()
  const user = state.settings.currentUser
  const pinned = state.settings.homeCharts?.[user] || []
  const [period, setPeriod] = useState('month')
  const unpin = (key) => updateSettings({ homeCharts: { ...(state.settings.homeCharts || {}), [user]: pinned.filter((k) => k !== key) } })
  return (
    <div className={`mt-24 ${tint.className}`} style={tint.style}>
      <div className="card mis-graficos-head">
        <div className="card-head" style={{ marginBottom: 0 }}>
          <div>
            <div className="card-title">Mis gráficos</div>
            <div className="card-sub">{pinned.length ? 'Los que fijaste desde Gráficos' : 'En Gráficos tocá "Al Inicio" en los que quieras tener acá'}</div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {pinned.length > 0 && (
              <div className="row" style={{ gap: 4 }}>
                {[['month', 'Este mes'], ['3m', '3 meses'], ['all', 'Todo']].map(([v, l]) => (
                  <button type="button" key={v} className={`chip-toggle ${period === v ? 'on' : ''}`} onClick={() => setPeriod(v)}>
                    {l}
                  </button>
                ))}
              </div>
            )}
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('graficos')}>
              {pinned.length ? 'Elegir' : 'Ir a Gráficos'} <IconChevronRight />
            </button>
          </div>
        </div>
      </div>
      {pinned.length > 0 && (
        <div className="mt-16">
          <ChartsGrid period={period} only={pinned} pinned={pinned} onPin={unpin} />
        </div>
      )}
    </div>
  )
}
