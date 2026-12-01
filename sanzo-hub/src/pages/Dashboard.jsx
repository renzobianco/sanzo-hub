import { useEffect, useMemo, useState } from 'react'
import { Modal } from '../components/ui/Primitives.jsx'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'
import { useApp } from '../context/AppContext.jsx'
import { ImageUpload } from '../components/ui/ImageUpload.jsx'
import { ChartTooltip, EmptyState, ProgressBar, ContentStatus, ContentThumb } from '../components/ui/Primitives.jsx'
import { ExchangeRate, DolarTodayCard } from '../components/ui/ExchangeRate.jsx'
import { IconPaw, IconTag, IconReceipt, IconTrendUp, IconBox, IconCoins, IconWallet, IconCalendar, IconChevronRight, IconAlert, IconCheck, IconFlame, IconEye, IconEyeOff, IconX } from '../components/ui/Icons.jsx'
import { fmtARS, fmtNum, fmtPct, fmtDate, todayISO, fmtMonthLong, fmtDecimal, daysBetween } from '../utils/format.js'
import { sumSales, sumExpenses, sumUnits, inRange, dailySeries, recovery, countPurchases, currentPhase, saleTotal, expenseARS, contentTodayAlert, contentCode, sortNotes, noteProgress, STOCK_EXPENSE_CATEGORIES, lineOfProduct, packagingPerLine } from '../utils/calc.js'
import { NOTE_COLORS, SANZO_FOUNDED_DATE } from '../data/defaults.js'
import { fetchMeta, summarize } from '../lib/meta.js'
import { MENU_COLORS } from '../lib/menu.js'
import { ChartsGrid } from './Graficos.jsx'

// Compras de stock: ya están dentro del costo de cada producto vendido, así que no se
// vuelven a restar en la ganancia neta (si no, se descontarían dos veces).
const STOCK_CATEGORIES = [...STOCK_EXPENSE_CATEGORIES, 'Packaging']

export default function Dashboard({ navigate }) {
  const { state, updateSettings } = useApp()
  const { sales, expenses, products, settings, partners, phases, contentPosts, notes } = state
  const today = todayISO()
  const partner = partners[settings.currentUser]
  const hidden = settings.homeHidden?.[settings.currentUser] || []
  const show = (key) => !hidden.includes(key)
  const homeColors = settings.homeColors?.[settings.currentUser] || {}
  // Color elegido para un bloque: borde de arriba e ícono de ese color.
  const tint = (key) => (homeColors[key] ? { className: 'home-tint', style: { '--home-color': homeColors[key] } } : { className: '', style: undefined })
  const [editing, setEditing] = useState(false)

  const pack = useMemo(() => packagingPerLine(settings), [settings])
  const monthData = (mk) => computeMonth({ sales, expenses, products, rate: settings.exchangeRate, pack, mk })
  const m = useMemo(() => monthData(today.slice(0, 7)), [sales, expenses, products, settings.exchangeRate, pack, today]) // eslint-disable-line react-hooks/exhaustive-deps
  const ads = useAdSpend(today.slice(0, 8) + '01', today, show('kpi_ads') || show('kpi_netoads') || show('lineas'))
  const netoAds = ads.spend === null ? null : m.neto - ads.spend

  const kit = products.find((p) => p.isKit)
  const rec = useMemo(() => recovery(state), [state])
  const phase = useMemo(() => currentPhase(phases, today), [phases, today])
  const trend = useMemo(() => dailySeries(sales, 30, today), [sales, today])
  const trendTotal = trend.reduce((a, d) => a + d.ventas, 0)

  const movements = useMemo(() => {
    const productName = (id) => products.find((p) => p.id === id)?.name || 'Producto'
    const all = [
      ...sales.map((s) => ({ id: `s${s.id}`, kind: 'sale', date: s.date, createdAt: s.createdAt, title: `${fmtNum(s.qty)} × ${productName(s.productId)}`, sub: [s.channel, s.clientName || (s.clientHandle ? `@${s.clientHandle.replace(/^@/, '')}` : null)].filter(Boolean).join(' · '), amount: saleTotal(s) })),
      ...expenses.map((e) => ({ id: `e${e.id}`, kind: 'expense', date: e.date, createdAt: e.createdAt, title: e.description || e.category, sub: e.category + (e.currency === 'USD' ? ` · USD ${fmtDecimal(e.amount)}` : ''), amount: expenseARS(e, settings.exchangeRate) })),
    ]
    return all.sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || ''))).slice(0, 5)
  }, [sales, expenses, products, settings.exchangeRate])

  const visibleKpis = KPI_KEYS.filter(show).length
  const showChart = show('grafico')
  const sideBlocks = show('movimientos') || show('dolar')

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Buen día' : hour < 19 ? 'Buenas tardes' : 'Buenas noches'

  return (
    <div>
      <div className="cover">
        <ImageUpload value={settings.coverImage} onChange={(v) => updateSettings({ coverImage: v })} shape="rounded" size={{ width: '100%', height: '100%' }} text="Subí una foto de portada" maxSize={1400} />
        {settings.coverImage && (
          <div className="cover-overlay">
            <h2>
              {greeting}, {partner?.name}
            </h2>
          </div>
        )}
      </div>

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
        <div className="page-header-actions">
          <SanzoAgeChip today={today} />
          <PhaseChip phase={phase} onClick={() => navigate('objetivos')} />
          <ExchangeRate />
          <button className="btn btn-soft btn-sm" onClick={() => setEditing(true)} title="Elegir qué se ve en el Inicio">
            <IconEye /> Personalizar
          </button>
        </div>
      </div>

      {visibleKpis > 0 && (
        <div className="grid grid-kpi">
          {show('kpi_ventas') && <Kpi key="kpi_ventas" tint={tint('kpi_ventas')} icon={IconTag} label="Ventas del mes" value={fmtARS(m.ventas)} foot={`${fmtNum(m.cant)} ${m.cant === 1 ? 'venta' : 'ventas'} este mes`} tone={m.ventas > 0 ? 'pos' : ''} />}
          {show('kpi_costo') && <Kpi key="kpi_costo" tint={tint('kpi_costo')} icon={IconBox} label="Costo de lo vendido" value={fmtARS(m.costo + m.packaging)} foot={`Material ${fmtARS(m.costo, { compact: true })} + packaging ${fmtARS(m.packaging, { compact: true })}`} tone={m.costo > 0 ? 'neg' : ''} />}
          {show('kpi_gastos') && <Kpi key="kpi_gastos" tint={tint('kpi_gastos')} icon={IconReceipt} label="Gastos del mes" value={fmtARS(m.gastos)} foot={m.gastos !== m.gastosOperativos ? `${fmtARS(m.gastos - m.gastosOperativos, { compact: true })} son stock y packaging (ya van en el costo)` : 'Convertidos al tipo de cambio cargado'} tone={m.gastos > 0 ? 'neg' : ''} />}
          {show('kpi_neto') && <Kpi key="kpi_neto" tint={tint('kpi_neto')} icon={IconTrendUp} label="Ganancia neta del mes" value={fmtARS(m.neto)} foot="Ventas − costo y packaging de lo vendido − gastos" tone={m.neto > 0 ? 'pos' : m.neto < 0 ? 'neg' : ''} />}
          {show('kpi_ads') && <Kpi key="kpi_ads" tint={tint('kpi_ads')} icon={IconFlame} label="Publicidad del mes" value={ads.spend === null ? '—' : fmtARS(ads.spend)} foot={ads.loading ? 'Trayendo lo gastado en Meta…' : ads.spend === null ? 'No se pudo traer de Meta Ads' : 'Gastado en Meta Ads desde el 1°'} tone={ads.spend > 0 ? 'neg' : ''} />}
          {show('kpi_netoads') && <Kpi key="kpi_netoads" tint={tint('kpi_netoads')} icon={IconWallet} label="Neto después de publicidad" value={netoAds === null ? '—' : fmtARS(netoAds)} foot="Ganancia neta − publicidad" tone={netoAds > 0 ? 'pos' : netoAds < 0 ? 'neg' : ''} />}
          {show('kpi_unidades') && <Kpi key="kpi_unidades" tint={tint('kpi_unidades')} icon={IconBox} label="Unidades vendidas" value={fmtNum(m.unidades)} foot="Este mes, todos los productos" />}
          {show('kpi_stock') && <Kpi key="kpi_stock" tint={tint('kpi_stock')} icon={IconCoins} label="Stock de kits" value={fmtNum(kit?.stock || 0)} foot={kit?.initialStock ? `de ${fmtNum(kit.initialStock)} del lote` : 'Cargá el lote en Productos'} tone={kit && kit.stock > 0 && kit.stock < settings.stockThreshold ? 'neg' : ''} />}
          {show('kpi_recupero') && <Kpi key="kpi_recupero" tint={tint('kpi_recupero')} icon={IconWallet} label="Inversión recuperada" value={fmtPct(rec.pct)} foot={`Ganancia bruta ${fmtARS(rec.profitARS, { compact: true })} de USD ${fmtNum(rec.investmentUSD)}`} tone={rec.pct >= 100 ? 'pos' : ''} progress={rec.pct} />}
        </div>
      )}

      {show('lineas') && <NetoPorLinea mActual={m} adsActual={ads} monthData={monthData} today={today} pack={pack} tint={tint('lineas')} navigate={navigate} />}

      {show('misgraficos') && <MisGraficos tint={tint('misgraficos')} navigate={navigate} />}

      {(showChart || sideBlocks) && (
      <div className={`grid ${showChart ? 'grid-3' : 'grid-2'} mt-24`}>
        {showChart && (
        <div className={`card span-2 ${tint('grafico').className}`} style={tint('grafico').style}>
          <div className="card-head">
            <div>
              <div className="card-title">Últimos 30 días</div>
              <div className="card-sub">Tendencia de ventas diarias · total {fmtARS(trendTotal)}</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('graficos')}>
              Ver gráficos <IconChevronRight />
            </button>
          </div>
          {trendTotal > 0 ? (
            <div className="chart-box" style={{ height: 220 }}>
              <ResponsiveContainer>
                <AreaChart data={trend} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gCaramel" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#956037" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#956037" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8a7a6d' }} axisLine={false} tickLine={false} interval={4} />
                  <YAxis hide />
                  <Tooltip content={<ChartTooltip formatter={(v) => fmtARS(v)} />} cursor={{ stroke: '#D5B9A2' }} />
                  <Area type="monotone" dataKey="ventas" name="Ventas" stroke="#956037" strokeWidth={2.2} fill="url(#gCaramel)" dot={false} activeDot={{ r: 5, fill: '#956037', stroke: '#fff', strokeWidth: 2 }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState compact title="Todavía no hay ventas" text="Cuando registres la primera, acá vas a ver cómo evoluciona día a día." action={() => navigate('ventas')} actionLabel="Cargar una venta" />
          )}
        </div>
        )}

        {sideBlocks && (
        <div className={showChart ? 'stack' : 'grid grid-2 span-all'} style={showChart ? { gap: 24 } : { gridColumn: '1 / -1' }}>
          {show('movimientos') && (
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
        <div className={tint('contenido').className} style={tint('contenido').style}>
          <ContentToday contentPosts={contentPosts} today={today} navigate={navigate} />
        </div>
      )}
      {show('notas') && (
        <div className={tint('notas').className} style={tint('notas').style}>
          <PinnedNotes notes={notes} navigate={navigate} />
        </div>
      )}

      <HomeEditor open={editing} onClose={() => setEditing(false)} hidden={hidden} colors={homeColors} />
    </div>
  )
}

function PinnedNotes({ notes, navigate }) {
  const pinned = useMemo(() => sortNotes(notes.filter((n) => n.pinned)).slice(0, 3), [notes])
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
                className="card"
                style={{ background: NOTE_COLORS.find((c) => c.key === n.color)?.bg || '#F7F1EA', padding: 14, cursor: 'pointer' }}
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

function Kpi({ icon: Icon, label, value, foot, tone = '', progress, tint }) {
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

function PhaseChip({ phase, onClick }) {
  if (!phase) return null
  const label = phase.upcoming ? `Arranca Fase ${phase.code} en ${phase.daysToStart} días` : `Fase ${phase.code} · ${phase.name}`
  const dates = phase.end ? `${fmtDate(phase.start)} – ${fmtDate(phase.end)}` : `desde ${fmtDate(phase.start)}`
  return (
    <button className="chip ink chip-btn" onClick={onClick} style={{ padding: '9px 14px', fontSize: 13 }} title={dates}>
      <IconCalendar style={{ width: 14, height: 14 }} /> {label}
      {phase.active && phase.daysLeft !== null && <span style={{ opacity: 0.7 }}>· {phase.daysLeft} días</span>}
    </button>
  )
}


// Lo gastado en Meta Ads en el mes (mismo endpoint que la pestaña Ads). Se guarda un rato
// en la sesión para no pedirlo de nuevo cada vez que se vuelve al Inicio.
const ADS_CACHE_KEY = 'sanzo_ads_'
function readAdsCache(desde, hasta) {
  try {
    const c = JSON.parse(sessionStorage.getItem(ADS_CACHE_KEY + desde + '_' + hasta) || 'null')
    if (c && Array.isArray(c.campaigns) && Date.now() - c.at < 15 * 60 * 1000) return { loading: false, spend: c.spend, campaigns: c.campaigns, key: desde + hasta }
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
    fetchMeta('ads', { desde, hasta: today })
      .then((data) => {
        const spend = summarize(data.total)?.spend || 0
        const byName = {}
        for (const r of data.byAd || []) {
          const name = r.campaign_name || 'Sin nombre'
          byName[name] = (byName[name] || 0) + (Number(r.spend) || 0)
        }
        const campaigns = Object.entries(byName).map(([name, sp]) => ({ name, spend: sp }))
        if (cancel) return
        setSt({ loading: false, spend, campaigns, key })
        try {
          sessionStorage.setItem(ADS_CACHE_KEY + desde + '_' + today, JSON.stringify({ spend, campaigns, at: Date.now() }))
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
  ] },
  { group: 'Bloques', items: [
    ['lineas', 'Neto por línea'],
    ['misgraficos', 'Mis gráficos'],
    ['grafico', 'Gráfico de los últimos 30 días'],
    ['movimientos', 'Últimos movimientos'],
    ['dolar', 'Dólar de hoy'],
    ['contenido', 'Contenido de hoy'],
    ['notas', 'Notas fijadas'],
  ] },
]
const KPI_KEYS = HOME_ITEMS[0].items.map(([k]) => k)

function HomeEditor({ open, onClose, hidden, colors }) {
  const { state, updateSettings } = useApp()
  const user = state.settings.currentUser
  const [picking, setPicking] = useState(null)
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
  return (
    <Modal open={open} onClose={onClose} title="Personalizar el Inicio" subtitle="Tocá el ojito para mostrar u ocultar y el circulito para ponerle color. Se guarda solo, para vos." size="narrow">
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
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 8 }}>
        <button className="btn btn-primary" onClick={onClose}>
          <IconCheck /> Listo
        </button>
      </div>
    </Modal>
  )
}

// ---------- Neto por línea ----------
// Cada línea: lo que se vendió, menos lo que costó el material, menos la publicidad de sus campañas.
// La campaña se asigna por su nombre en Meta: si dice "chapita" va a Chapitas; "kit" o "combo", a Kits.
const LINES = [
  { key: 'chapitas', label: 'Chapitas' },
  { key: 'kits', label: 'Kits' },
  { key: 'resto', label: 'Resto de productos' },
]
function lineOfCampaign(name = '') {
  if (/chapit/i.test(name)) return 'chapitas'
  if (/kit|combo/i.test(name)) return 'kits'
  return 'resto'
}


// Números de un mes (mk = 'AAAA-MM'): totales y desglose por línea.
function computeMonth({ sales, expenses, products, rate, pack, mk }) {
  const from = `${mk}-01`
  const to = `${mk}-31`
  const ms = sales.filter((s) => inRange(s.date, from, to))
  const me = expenses.filter((e) => inRange(e.date, from, to))
  const ventas = sumSales(ms)
  const gastos = sumExpenses(me, rate)
  const gastosOperativos = sumExpenses(me.filter((e) => !STOCK_CATEGORIES.includes(e.category)), rate)
  const gastosPackaging = sumExpenses(me.filter((e) => e.category === 'Packaging'), rate)
  const costUnit = new Map(products.map((p) => [p.id, (Number(p.costUSD) || 0) * (Number(rate) || 0)]))
  const porLinea = Object.fromEntries(LINES.map((l) => [l.key, { ventas: 0, costo: 0, packaging: 0, unidades: 0 }]))
  for (const s of ms) {
    const key = lineOfProduct(s.productId)
    const l = porLinea[key]
    const q = Number(s.qty) || 0
    l.ventas += saleTotal(s)
    l.costo += q * (costUnit.get(s.productId) || 0)
    l.packaging += q * (Number(pack[key]) || 0)
    l.unidades += q
  }
  const costo = LINES.reduce((a, l) => a + porLinea[l.key].costo, 0)
  const packaging = LINES.reduce((a, l) => a + porLinea[l.key].packaging, 0)
  const neto = ventas - costo - packaging - gastosOperativos
  return { ventas, gastos, gastosOperativos, gastosPackaging, costo, packaging, neto, porLinea, unidades: sumUnits(ms), cant: countPurchases(ms) }
}

function prevMonthKey(today) {
  const [y, mo] = today.slice(0, 7).split('-').map(Number)
  return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, '0')}`
}
const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function NetoPorLinea({ mActual, adsActual, monthData, today, pack, tint, navigate }) {
  const { updateSettings } = useApp()
  const [which, setWhich] = useState('actual')
  const [editPack, setEditPack] = useState(false)
  const prevMk = prevMonthKey(today)
  const prevTo = `${prevMk}-${String(new Date(Number(prevMk.slice(0, 4)), Number(prevMk.slice(5, 7)), 0).getDate()).padStart(2, '0')}`
  const adsPrev = useAdSpend(`${prevMk}-01`, prevTo, which === 'anterior')
  const m = which === 'actual' ? mActual : monthData(prevMk)
  const ads = which === 'actual' ? adsActual : adsPrev
  const mesNombre = (mk) => MONTHS_ES[Number(mk.slice(5, 7)) - 1]

  const adsByLine = { chapitas: 0, kits: 0, resto: 0 }
  for (const c of ads.campaigns || []) adsByLine[lineOfCampaign(c.name)] += c.spend
  const sinAds = ads.spend === null
  const rows = LINES.map((l) => {
    const d = m.porLinea[l.key]
    const pub = sinAds ? 0 : adsByLine[l.key]
    return { ...l, ventas: d.ventas, costo: d.costo, packaging: d.packaging, pub, neto: d.ventas - d.costo - d.packaging - pub }
  }).filter((r) => r.ventas || r.costo || r.pub || r.key !== 'resto')
  const sumLines = rows.reduce((a, r) => a + r.neto, 0)
  const total = sumLines - m.gastosOperativos
  const money = (v, neg) => (v ? `${neg ? '− ' : ''}${fmtARS(v)}` : '—')
  const setPack = (key, v) => updateSettings({ packagingPorLinea: { ...pack, [key]: Math.max(0, Number(v) || 0) } })
  return (
    <div className={`card mt-24 ${tint.className}`} style={tint.style}>
      <div className="card-head">
        <div>
          <div className="card-title">Neto por línea</div>
          <div className="card-sub">
            {which === 'actual' ? 'Este mes' : `Mes anterior (${mesNombre(prevMk)})`}: lo que se vendió, menos material, packaging y publicidad de cada línea
          </div>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className={`chip-toggle ${which === 'actual' ? 'on' : ''}`} onClick={() => setWhich('actual')}>
            Este mes
          </button>
          <button type="button" className={`chip-toggle ${which === 'anterior' ? 'on' : ''}`} onClick={() => setWhich('anterior')}>
            {mesNombre(prevMk).replace(/^./, (c) => c.toUpperCase())}
          </button>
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
                <td className="num neg">{sinAds ? '?' : money(r.pub, true)}</td>
                <td className={`num strong ${r.neto >= 0 ? 'pos' : 'neg'}`}>{fmtARS(r.neto)}</td>
              </tr>
            ))}
            <tr className="lineas-sub">
              <td>Otros gastos del mes</td>
              <td colSpan={4} className="small muted">Envíos, apps, comisiones, etc. (sin stock ni packaging, que ya van arriba)</td>
              <td className="num neg">{money(m.gastosOperativos, true)}</td>
            </tr>
            <tr className="lineas-total">
              <td>Total</td>
              <td className="num">{fmtARS(m.ventas)}</td>
              <td className="num neg">{money(m.costo, true)}</td>
              <td className="num neg">{money(m.packaging, true)}</td>
              <td className="num neg">{sinAds ? '?' : money(ads.spend, true)}</td>
              <td className={`num ${total >= 0 ? 'pos' : 'neg'}`}>{fmtARS(total)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="row small muted" style={{ marginTop: 10, gap: 8, flexWrap: 'wrap' }}>
        <span>
          Packaging por unidad: chapita {fmtARS(pack.chapitas)} · kit {fmtARS(pack.kits)} · resto {fmtARS(pack.resto)}
          {m.gastosPackaging > 0 && ` · en Gastos, este período se compraron ${fmtARS(m.gastosPackaging)} de packaging`}
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditPack((v) => !v)}>
          {editPack ? 'Listo' : 'Cambiar'}
        </button>
      </div>
      {editPack && (
        <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
          {LINES.map((l) => (
            <label key={l.key} className="field" style={{ minWidth: 140 }}>
              <span className="small">{l.label} ($ por unidad)</span>
              <input className="input" type="number" min="0" defaultValue={pack[l.key]} onBlur={(e) => setPack(l.key, e.target.value)} />
            </label>
          ))}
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
