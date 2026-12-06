import { useCallback, useEffect, useMemo, useState } from 'react'
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader, Segmented, ChartTooltip, EmptyState, Modal } from '../components/ui/Primitives.jsx'
import { IconRefresh, IconAlert, IconSparkle, IconEye, IconEyeOff, IconChevronDown, IconCheck } from '../components/ui/Icons.jsx'
import { fmtARS, fmtNum, fmtPct, fmtDecimal, fmtDate, fmtAxis } from '../utils/format.js'
import { fetchMeta, summarize, suggestionsFor, biggestDrop, pctChange } from '../lib/meta.js'
import AdsRinde from './AdsRinde.jsx'
import AdsHistorial from './AdsHistorial.jsx'
import { analyzeAds } from '../lib/rinde.js'
import { saleRevenue } from '../utils/calc.js'
import RecorridoCliente from '../components/RecorridoCliente.jsx'

const axisTick = { fontSize: 11, fill: '#8a7a6d' }
const gridProps = { stroke: '#EFE6DB', vertical: false }
const PERIODS = [
  { value: '7', label: '7 días' },
  { value: '14', label: '14 días' },
  { value: '30', label: '30 días' },
  { value: 'mes', label: 'Este mes' },
]
// Bloques de la pestaña Ads: cada socio elige cuáles ve y en qué orden (settings.adsOrder / adsHidden por socio).
const BLOQUES_ADS = [
  ['rentable', '¿Es rentable? (cuánto puede costar cada compra)'],
  ['kpis', 'Números principales (gasto, clics, compras, ROAS)'],
  ['semaforo', '¿Subo, mantengo o bajo? (semáforo)'],
  ['camino', 'El camino hasta la compra'],
  ['anuncios', 'Anuncios (galería y retención)'],
  ['sugerencias', 'Sugerencias'],
  ['gastoDia', 'Gasto por día y campañas'],
  ['recorrido', 'Recorrido del cliente'],
  ['historial', 'Cómo fueron las campañas (mes a mes)'],
  ['publico', 'Dónde se vio y a quién le llegó'],
  ['horas', 'Horas y provincias'],
]
const OCULTOS_DEFAULT = ['recorrido']
const ordenDe = (guardado = []) => [...guardado.filter((k) => BLOQUES_ADS.some((b) => b[0] === k)), ...BLOQUES_ADS.map((b) => b[0]).filter((k) => !guardado.includes(k))]

function AdsEditor({ open, onClose }) {
  const { state, updateSettings } = useApp()
  const user = state.settings.currentUser
  const orden = ordenDe(state.settings.adsOrder?.[user])
  const ocultos = state.settings.adsHidden?.[user] || OCULTOS_DEFAULT
  const toggle = (k) => {
    const next = ocultos.includes(k) ? ocultos.filter((x) => x !== k) : [...ocultos, k]
    updateSettings({ adsHidden: { ...(state.settings.adsHidden || {}), [user]: next } })
  }
  const mover = (i, j) => {
    if (j < 0 || j >= orden.length) return
    const next = [...orden]
    const [k] = next.splice(i, 1)
    next.splice(j, 0, k)
    updateSettings({ adsOrder: { ...(state.settings.adsOrder || {}), [user]: next } })
  }
  return (
    <Modal open={open} onClose={onClose} title="Personalizar Ads" subtitle="El ojito muestra u oculta cada bloque y las flechitas lo suben o bajan. Se guarda solo, para vos." size="narrow">
      <div className="menu-editor">
        {orden.map((k, i) => {
          const on = !ocultos.includes(k)
          return (
            <div key={k} className={`menu-editor-row ${on ? '' : 'home-off'}`}>
              <button type="button" className="menu-editor-icon home-eye" onClick={() => toggle(k)} title={on ? 'Ocultar' : 'Mostrar'}>
                {on ? <IconEye /> : <IconEyeOff />}
              </button>
              <span className="menu-editor-label" onClick={() => toggle(k)} style={{ cursor: 'pointer' }}>
                {BLOQUES_ADS.find((b) => b[0] === k)?.[1]}
              </span>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => mover(i, i - 1)} disabled={i === 0} aria-label="Subir">
                <IconChevronDown style={{ transform: 'rotate(180deg)' }} />
              </button>
              <button type="button" className="btn btn-icon btn-sm" onClick={() => mover(i, i + 1)} disabled={i === orden.length - 1} aria-label="Bajar">
                <IconChevronDown />
              </button>
            </div>
          )
        })}
      </div>
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
        <button className="btn btn-primary" onClick={onClose}>
          <IconCheck /> Listo
        </button>
      </div>
    </Modal>
  )
}

const isoDaysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)

// ¿Es rentable? Lo más importante de Ads (pedido de Santino, 5 dic 2026): por línea, cuánto costó cada compra real
// contra lo máximo que puede costar (lo que deja una venta) y lo ideal (70% de eso, para poder subir presupuesto).
function RentableCard({ ads, range }) {
  const { state } = useApp()
  const r = useMemo(() => analyzeAds({ ads, range, state }), [ads, range, state])
  if (!r.lines.length) return null
  const plata = (v) => fmtARS(Math.round(v)).replace(/,00$/, '')
  return (
    <div className="card mt-16 rentable">
      <div className="card-head">
        <div>
          <div className="card-title">¿Es rentable?</div>
          <div className="card-sub">Cada compra pagada de la web contra lo máximo que puede costar sin perder plata (ya sin material, packaging ni Mercado Pago).</div>
        </div>
      </div>
      <div className="rentable-grid">
        {r.lines.map((l) => {
          const techo = Math.max(0, l.margin)
          const ideal = techo * 0.7
          const ganancia = l.sales * l.margin - l.spend
          const estado =
            l.cpa === null
              ? l.spend < techo
                ? ['Muy pronto', 'gris', 'Todavía gastó menos de lo que deja una venta.']
                : ['Pierde plata', 'rojo', `Gastó ${plata(l.spend)} y no hubo ventas.`]
              : l.cpa <= ideal
                ? ['Rentable', 'verde', 'Se puede subir presupuesto.']
                : l.cpa <= techo
                  ? ['Justo', 'amarillo', 'Gana, pero poco por venta. Mantener.']
                  : ['Pierde plata', 'rojo', 'Cada compra cuesta más de lo que deja.']
          const pos = l.cpa === null ? 0 : Math.min(100, (l.cpa / (techo * 1.5 || 1)) * 100)
          return (
            <div key={l.key} className={`rentable-linea ${estado[1]}`}>
              <div className="row between">
                <div className="strong">{l.label}</div>
                <span className={`rentable-estado ${estado[1]}`}>{estado[0]}</span>
              </div>
              <div className="rentable-cpa">
                {l.cpa === null ? '—' : plata(l.cpa)}
                <span className="muted small"> por compra · {fmtNum(l.sales)} {l.sales === 1 ? 'compra' : 'compras'} · {plata(l.spend)} gastado</span>
              </div>
              <div className="rentable-barra" title="Verde: ideal · Amarillo: justo · Rojo: pierde">
                <span style={{ width: `${(0.7 / 1.5) * 100}%` }} className="z-verde" />
                <span style={{ width: `${(0.3 / 1.5) * 100}%` }} className="z-amarillo" />
                <span style={{ width: `${(0.5 / 1.5) * 100}%` }} className="z-rojo" />
                {l.cpa !== null && <i style={{ left: `${pos}%` }} />}
              </div>
              <div className="rentable-limites small">
                <span>Ideal: hasta <b>{plata(ideal)}</b></span>
                <span>Máximo: <b>{plata(techo)}</b></span>
              </div>
              <div className="small mt-8">
                <span className="muted">{estado[2]} </span>
                {l.sales > 0 && <span className={ganancia >= 0 ? 'pos' : 'neg'}>{ganancia >= 0 ? 'Ganancia' : 'Pérdida'} del período: {plata(Math.abs(ganancia))}</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Instagram y Competencia y oportunidades viven aparte, en la página "Contenido" (src/pages/Contenido.jsx).
export default function Ads() {
  return (
    <div>
      <PageHeader eyebrow="Meta · solo lectura" title="Ads" subtitle="Lo que pasa con los anuncios: gasto, resultados y qué subir, mantener o bajar." />
      <AdsTab />
    </div>
  )
}

// ---------- carga de datos ----------
function useMeta(tipo, params) {
  const key = JSON.stringify(params)
  const [st, setSt] = useState({ loading: true, data: null, error: null })
  const load = useCallback(() => {
    setSt((s) => ({ ...s, loading: true, error: null }))
    fetchMeta(tipo, JSON.parse(key))
      .then((data) => setSt({ loading: false, data, error: null }))
      .catch((error) => setSt({ loading: false, data: null, error }))
  }, [tipo, key])
  useEffect(() => {
    load()
  }, [load])
  return { ...st, reload: load }
}

function MetaError({ error, onRetry }) {
  const noToken = ['sin_token', 'token_invalido', 'sin_api'].includes(error.code)
  return (
    <div className="card">
      <div className="card-head">
        <div>
          <div className="card-title">{noToken ? 'Falta conectar Meta' : 'No se pudieron traer los datos'}</div>
          <div className="card-sub">{error.message}</div>
        </div>
        <button className="btn btn-soft btn-sm" onClick={onRetry}>
          <IconRefresh /> Reintentar
        </button>
      </div>
      {noToken && (
        <p className="muted small">
          El hub lee Meta con un token de usuario del sistema (solo lectura). Va en la variable <code>META_ACCESS_TOKEN</code> de Vercel y en el
          archivo <code>.env</code> de la compu. Si ya está cargado y aparece este cartel, puede haber vencido o faltar algún permiso.
        </p>
      )}
    </div>
  )
}

function Kpi({ label, value, foot, tone = '', delta = null, upIsGood = true }) {
  const good = delta === null ? null : delta >= 0 === upIsGood
  return (
    <div className="card kpi">
      <div className="kpi-label">{label}</div>
      <div>
        <div className={`kpi-value sm ${tone}`}>
          {value}
          {delta !== null && Math.abs(delta) >= 1 && (
            <span className="small" style={{ marginLeft: 8, fontSize: 12, color: good ? '#6B8F5E' : '#B5533C' }} title="Contra el período anterior de la misma duración">
              {delta > 0 ? '▲' : '▼'} {fmtDecimal(Math.abs(delta), 0)}%
            </span>
          )}
        </div>
        {foot && <div className="kpi-foot">{foot}</div>}
      </div>
    </div>
  )
}

// ---------- Anuncios ----------
function AdsTab() {
  const [period, setPeriod] = useState('7')
  // "Este mes" = mismo período que Métricas clave del Inicio (ahí el ROAS tiene que dar igual).
  const params = useMemo(() => ({ desde: period === 'mes' ? isoDaysAgo(0).slice(0, 8) + '01' : isoDaysAgo(Number(period) - 1), hasta: isoDaysAgo(0) }), [period])
  const { loading, data, error, reload } = useMeta('ads', params)
  const [selected, setSelected] = useState(null)

  const { state } = useApp()
  const [editando, setEditando] = useState(false)
  const orden = ordenDe(state.settings.adsOrder?.[state.settings.currentUser])
  const ocultos = state.settings.adsHidden?.[state.settings.currentUser] || OCULTOS_DEFAULT
  const total = useMemo(() => summarize(data?.total), [data])
  const prev = useMemo(() => summarize(data?.previous), [data])
  const d = (k) => (total && prev ? pctChange(total[k], prev[k]) : null)
  // ROAS con las ventas reales del hub (sin envíos), igual que en Métricas clave del Inicio: así no se contradicen.
  // El de Meta (lo que el píxel le atribuye a los anuncios) queda abajo como dato aparte.
  const vendidoHub = useCallback(
    (r) => (r ? (state.sales || []).filter((s) => s.date >= r.since && s.date <= r.until).reduce((a, s) => a + saleRevenue(s), 0) : 0),
    [state.sales],
  )
  const roasReal = useMemo(() => {
    if (!data?.range || !total?.spend) return null
    const ventas = vendidoHub(data.range)
    const antes = prev?.spend ? vendidoHub(data.previousRange) / prev.spend : null
    const roas = ventas / total.spend
    return { ventas, roas, delta: antes ? pctChange(roas, antes) : null }
  }, [data, total, prev, vendidoHub])
  const placements = useMemo(
    () =>
      (data?.placements || [])
        .map((r) => ({ name: placementLabel(r.publisher_platform, r.platform_position), s: summarize(r) }))
        .filter((r) => r.s.impressions > 0)
        .sort((a, b) => b.s.spend - a.s.spend),
    [data],
  )
  const demo = useMemo(() => {
    const ages = {}
    for (const r of data?.demo || []) {
      const s = summarize(r)
      const row = (ages[r.age] ||= { age: r.age, Mujeres: 0, Hombres: 0, Otros: 0, clics: 0, compras: 0 })
      row[r.gender === 'female' ? 'Mujeres' : r.gender === 'male' ? 'Hombres' : 'Otros'] += s.reach
      row.clics += s.linkClicks
      row.compras += s.purchases
    }
    return Object.values(ages).sort((a, b) => a.age.localeCompare(b.age))
  }, [data])
  const daily = useMemo(
    () =>
      (data?.daily || []).map((d) => {
        const s = summarize(d)
        return { label: fmtDate(d.date_start).slice(0, 5), gasto: s.spend, clics: s.linkClicks, compras: s.purchases }
      }),
    [data],
  )
  const ads = useMemo(() => {
    const thumbs = Object.fromEntries((data?.ads || []).map((a) => [a.id, a]))
    const thumbByName = Object.fromEntries((data?.ads || []).filter((a) => a.creative?.thumbnail_url).map((a) => [a.name, a.creative.thumbnail_url]))
    return (data?.byAd || [])
      .map((r) => ({ id: r.ad_id, name: r.ad_name, campaign: r.campaign_name, adset: r.adset_name, adsetId: r.adset_id, status: thumbs[r.ad_id]?.effective_status, thumb: thumbs[r.ad_id]?.creative?.thumbnail_url || thumbByName[r.ad_name], s: summarize(r) }))
      .sort((a, b) => b.s.spend - a.s.spend)
  }, [data])
  const hours = useMemo(() => {
    const out = Array.from({ length: 24 }, (_, h) => ({ hora: `${h}h`, clics: 0, compras: 0, gasto: 0 }))
    for (const r of data?.hours || []) {
      const h = parseInt(String(r.hourly_stats_aggregated_by_advertiser_time_zone || '').slice(0, 2), 10)
      if (Number.isNaN(h)) continue
      const s = summarize(r)
      out[h].clics += s.linkClicks
      out[h].compras += s.purchases
      out[h].gasto += s.spend
    }
    return out.some((r) => r.clics || r.compras) ? out : []
  }, [data])
  const regions = useMemo(
    () =>
      (data?.regions || [])
        .map((r) => ({ name: r.region, s: summarize(r) }))
        .filter((r) => r.s.reach > 0)
        .sort((a, b) => b.s.reach - a.s.reach)
        .slice(0, 8),
    [data],
  )
  const tips = useMemo(() => suggestionsFor(total, ads), [total, ads])
  const current = ads.find((a) => a.id === selected) || ads.find((a) => a.s.curve.length) || null

  const bloques = data
    ? {
        kpis: (
        <>
          <div className="grid grid-kpi mt-16">
            <Kpi label="Gastado" value={`$ ${fmtNum(total?.spend)}`} foot={`${fmtDate(data.range.since)} al ${fmtDate(data.range.until)}`} delta={d('spend')} upIsGood={false} />
            <Kpi label="Clics al enlace" value={fmtNum(total?.linkClicks)} foot={`CTR ${fmtPct(total?.ctr, 2)} · ${fmtARS(total?.cpc)} por clic`} delta={d('linkClicks')} />
            <Kpi label="Compras (píxel)" value={fmtNum(total?.purchases)} foot={total?.purchases ? `${fmtARS(total.costPerPurchase)} cada una` : 'Las que Meta atribuye al anuncio'} tone={total?.purchases ? 'pos' : ''} delta={d('purchases')} />
            <Kpi
              label="ROAS"
              value={roasReal ? fmtDecimal(roasReal.roas, 2) : '—'}
              foot={roasReal ? `Vendido ${fmtARS(roasReal.ventas)} (ventas del hub) ÷ gastado${total?.purchases ? ` · Meta dice ${fmtDecimal(total.roas, 2)}` : ''}` : 'Sin gasto en el período'}
              tone={roasReal?.roas >= 1 ? 'pos' : ''}
              delta={roasReal?.delta ?? null}
            />
          </div>
          {prev && prev.spend > 0 && (
            <div className="muted small mt-8">Las flechitas comparan con {fmtDate(data.previousRange.since)} al {fmtDate(data.previousRange.until)}.</div>
          )}
        </>
      ),
        semaforo: <AdsRinde ads={ads} range={data.range} />,
        rentable: <RentableCard ads={ads} range={data.range} />,
        camino: <FunnelCard t={total} />,
        anuncios: (
          <>
            <AdsGallery ads={ads} current={current} onSelect={setSelected} />
            {current && current.s.curve.length > 0 && <RetentionCard ad={current} />}
          </>
        ),
        sugerencias: (
        <>
          <div className="card mt-24">
            <div className="card-head">
              <div>
                <div className="card-title">
                  <IconSparkle style={{ width: 16, height: 16 }} /> Sugerencias
                </div>
                <div className="card-sub">Salen solas de los números del período</div>
              </div>
            </div>
            {tips.length ? (
              <div className="list">
                {tips.map((t, i) => (
                  <div className="list-item" key={i}>
                    <div className={`icon ${t.level === 'warn' ? 'expense' : 'sale'}`}>{t.level === 'warn' ? <IconAlert /> : <IconSparkle />}</div>
                    <div className="body">
                      <div className="title" style={{ whiteSpace: 'normal', fontWeight: 500 }}>{t.text}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="muted small">Todavía no hay datos suficientes para sugerir algo.</div>
            )}
          </div>
        </>
      ),
        gastoDia: (
        <>
          <div className="grid grid-3 mt-24">
            <div className="card span-2">
              <div className="card-head">
                <div>
                  <div className="card-title">Gasto por día</div>
                  <div className="card-sub">Cuánto se invirtió cada día del período</div>
                </div>
              </div>
              {daily.length ? (
                <div className="chart-box" style={{ height: 220 }}>
                  <ResponsiveContainer>
                    <AreaChart data={daily} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                      <YAxis tick={axisTick} axisLine={false} tickLine={false} tickFormatter={fmtAxis} width={56} />
                      <Tooltip content={<ChartTooltip formatter={(v, n) => (n === 'Gasto' ? fmtARS(v) : fmtNum(v))} />} />
                      <Area type="monotone" dataKey="gasto" name="Gasto" stroke="#956037" strokeWidth={2.2} fill="#956037" fillOpacity={0.12} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState compact title="Sin gasto en este período" text="Cuando la campaña empiece a gastar, acá aparece día por día." />
              )}
            </div>
            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">Campañas</div>
                  <div className="card-sub">Todas las de la cuenta {data.account?.name}</div>
                </div>
              </div>
              <div className="list">
                {data.campaigns.map((c) => (
                  <div className="list-item" key={c.id}>
                    <div className="body">
                      <div className="title">{c.name}</div>
                      <div className="sub">
                        {statusLabel(c.effective_status)}
                        {c.daily_budget ? ` · ${fmtARS(Number(c.daily_budget) / 100)} por día` : ''}
                        {c.lifetime_budget ? ` · ${fmtARS(Number(c.lifetime_budget) / 100)} en total` : ''}
                      </div>
                    </div>
                  </div>
                ))}
                {data.campaigns.length === 0 && <div className="muted small">No hay campañas.</div>}
              </div>
            </div>
          </div>
        </>
      ),
        recorrido: <RecorridoCliente />,
        historial: <AdsHistorial />,
        publico: (
        <>
          {(placements.length > 0 || demo.length > 0) && (
            <div className="grid grid-2 mt-24">
              <div className="card" style={{ minWidth: 0 }}>
                <div className="card-head">
                  <div>
                    <div className="card-title">Dónde se vio</div>
                    <div className="card-sub">Por ubicación: qué rinde más, Reels, Feed o Historias</div>
                  </div>
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Ubicación</th>
                        <th className="num">Gastado</th>
                        <th className="num">CTR</th>
                        <th className="num">Costo/clic</th>
                        <th className="num">Compras</th>
                      </tr>
                    </thead>
                    <tbody>
                      {placements.map((p) => (
                        <tr key={p.name}>
                          <td>{p.name}</td>
                          <td className="num">{fmtARS(p.s.spend)}</td>
                          <td className="num">{fmtPct(p.s.ctr, 2)}</td>
                          <td className="num">{p.s.linkClicks ? fmtARS(p.s.spend / p.s.linkClicks) : '—'}</td>
                          <td className="num">{fmtNum(p.s.purchases)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="card" style={{ minWidth: 0 }}>
                <div className="card-head">
                  <div>
                    <div className="card-title">A quién le llegó</div>
                    <div className="card-sub">Alcance por edad y sexo</div>
                  </div>
                </div>
                <div className="chart-box" style={{ height: 240 }}>
                  <ResponsiveContainer>
                    <BarChart data={demo} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="age" tick={axisTick} axisLine={false} tickLine={false} />
                      <YAxis tick={axisTick} axisLine={false} tickLine={false} width={40} />
                      <Tooltip content={<ChartTooltip formatter={(v) => fmtNum(v)} />} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Bar dataKey="Mujeres" stackId="a" fill="#956037" isAnimationActive={false} />
                      <Bar dataKey="Hombres" stackId="a" fill="#D5B9A2" isAnimationActive={false} />
                      <Bar dataKey="Otros" stackId="a" fill="#8A7A6D" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </>
      ),
        horas: (
        <>
          {(hours.length > 0 || regions.length > 0) && (
            <div className="grid grid-2 mt-24">
              <HoursCard hours={hours} />
              <RegionsCard regions={regions} />
            </div>
          )}
        </>
      ),
      }
    : {}

  return (
    <div>
      <div className="row between mt-8">
        <Segmented options={PERIODS} value={period} onChange={setPeriod} />
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setEditando(true)}>
            <IconEye /> Personalizar
          </button>
          <button className="btn btn-ghost btn-sm" onClick={reload} disabled={loading}>
            <IconRefresh /> {loading ? 'Cargando…' : 'Actualizar'}
          </button>
        </div>
        <AdsEditor open={editando} onClose={() => setEditando(false)} />
      </div>

      {error && <div className="mt-16"><MetaError error={error} onRetry={reload} /></div>}

      {data && (
        <>
          {orden.filter((k) => !ocultos.includes(k)).map((k) => (
            <div key={k}>{bloques[k]}</div>
          ))}
        </>
      )}
    </div>
  )
}

function RetentionCard({ ad }) {
  const drop = biggestDrop(ad.s.curve)
  const steps = [
    { label: '25%', v: ad.s.p25 },
    { label: '50%', v: ad.s.p50 },
    { label: '75%', v: ad.s.p75 },
    { label: '100%', v: ad.s.p100 },
  ]
  return (
    <div className="grid grid-3 mt-24">
      <div className="card span-2">
        <div className="card-head">
          <div>
            <div className="card-title">Retención del video · {ad.name}</div>
            <div className="card-sub">
              Qué porcentaje sigue mirando en cada segundo
              {drop ? ` · la mayor fuga es en el segundo ${drop.second} (−${fmtDecimal(drop.drop, 0)} puntos)` : ''}
            </div>
          </div>
        </div>
        <div className="chart-box" style={{ height: 240 }}>
          <ResponsiveContainer>
            <AreaChart data={ad.s.curve} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
              <CartesianGrid {...gridProps} />
              <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} interval={1} />
              <YAxis tick={axisTick} axisLine={false} tickLine={false} domain={[0, 100]} tickFormatter={(v) => `${v}%`} width={40} />
              <Tooltip content={<ChartTooltip formatter={(v) => fmtPct(v, 0)} />} />
              <Area type="monotone" dataKey="pct" name="Siguen mirando" stroke="#6B8F5E" strokeWidth={2.2} fill="#6B8F5E" fillOpacity={0.15} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Hasta dónde llegan</div>
            <div className="card-sub">Reproducciones que pasaron cada parte del video</div>
          </div>
        </div>
        <div className="list">
          <div className="list-item">
            <div className="body"><div className="title">Miraron 3 segundos</div></div>
            <div className="amount">{fmtNum(ad.s.plays3s)}</div>
          </div>
          {steps.map((s) => (
            <div className="list-item" key={s.label}>
              <div className="body"><div className="title">Llegaron al {s.label}</div></div>
              <div className="amount">{fmtNum(s.v)}</div>
            </div>
          ))}
          <div className="list-item">
            <div className="body"><div className="title">Tiempo promedio</div></div>
            <div className="amount">{fmtDecimal(ad.s.avgWatch, 1)} s</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function placementLabel(platform, position) {
  const plat = { instagram: 'Instagram', facebook: 'Facebook', messenger: 'Messenger', audience_network: 'Audience Network', threads: 'Threads' }[platform] || platform
  const pos =
    {
      instagram_reels: 'Reels',
      facebook_reels: 'Reels',
      feed: 'Feed',
      instagram_stories: 'Historias',
      facebook_stories: 'Historias',
      instagram_explore: 'Explorar',
      instagram_explore_grid_home: 'Explorar',
      instagram_profile_feed: 'Perfil',
      marketplace: 'Marketplace',
      video_feeds: 'Videos',
      search: 'Búsqueda',
      an_classic: 'Apps',
      rewarded_video: 'Videos con premio',
    }[position] || (position || '').replaceAll('_', ' ')
  return `${plat} · ${pos}`
}

function statusLabel(s) {
  return (
    {
      ACTIVE: 'Activa',
      PAUSED: 'Pausada',
      CAMPAIGN_PAUSED: 'Campaña pausada',
      ADSET_PAUSED: 'Conjunto pausado',
      IN_PROCESS: 'En revisión',
      PENDING_REVIEW: 'En revisión',
      DISAPPROVED: 'Rechazada',
      WITH_ISSUES: 'Con problemas',
      ARCHIVED: 'Archivada',
      DELETED: 'Borrada',
    }[s] || s || '—'
  )
}

// ---------- piezas visuales de Anuncios ----------
function FunnelCard({ t }) {
  if (!t || !t.impressions) return null
  const steps = [
    { label: 'Lo vieron', value: t.reach, hint: 'personas alcanzadas' },
    { label: 'Tocaron el enlace', value: t.linkClicks },
    { label: 'Llegaron a la web', value: t.landing },
    { label: 'Agregaron al carrito', value: t.addToCart },
    { label: 'Compraron', value: t.purchases, hint: 'según el píxel' },
  ]
  const max = steps[0].value || 1
  // El paso con peor conversión es donde más gente se pierde.
  let worst = null
  for (let i = 1; i < steps.length; i++) {
    const rate = steps[i - 1].value ? steps[i].value / steps[i - 1].value : 0
    if (i >= 2 && steps[i - 1].value >= 20 && (!worst || rate < worst.rate)) worst = { i, rate }
  }
  return (
    <div className="card mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">El camino hasta la compra</div>
          <div className="card-sub">Cuánta gente pasa de un paso al siguiente{worst ? `. Donde más se pierde: "${steps[worst.i].label}"` : ''}</div>
        </div>
      </div>
      <div className="funnel">
        {steps.map((st, i) => {
          const rate = i > 0 && steps[i - 1].value ? (st.value / steps[i - 1].value) * 100 : null
          return (
            <div className={`funnel-row ${worst?.i === i ? 'leak' : ''}`} key={st.label}>
              <div className="funnel-label">
                <span>{st.label}</span>
                {st.hint && <span className="muted small"> · {st.hint}</span>}
              </div>
              <div className="funnel-bar">
                <div style={{ width: `${Math.max(2, (st.value / max) * 100)}%` }} />
              </div>
              <div className="funnel-num">
                <strong>{fmtNum(st.value)}</strong>
                {rate !== null && <span className="muted small">{fmtPct(rate, rate < 10 ? 1 : 0)}</span>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function AdsGallery({ ads, current, onSelect }) {
  if (!ads.length)
    return (
      <div className="card mt-24">
        <EmptyState compact title="Sin datos por anuncio" text="Meta todavía no informó números para este período." />
      </div>
    )
  const withImp = ads.filter((a) => a.s.impressions >= 300)
  const best = (k) => (withImp.length >= 2 ? [...withImp].sort((x, y) => y.s[k] - x.s[k])[0]?.id : null)
  const bestCtr = best('ctr')
  const bestHook = best('hookRate')
  const mostSales = ads.some((a) => a.s.purchases > 0) ? [...ads].sort((x, y) => y.s.purchases - x.s.purchases)[0].id : null
  return (
    <>
      <div className="row mt-24" style={{ gap: 8, alignItems: 'baseline' }}>
        <h3 className="section-title">Tus anuncios</h3>
        <span className="muted small">Tocá uno con video para ver en qué segundo se va la gente</span>
      </div>
      <div className="comp-grid mt-12">
        {ads.map((a) => {
          const tags = []
          if (a.id === mostSales) tags.push('Más compras')
          if (a.id === bestCtr) tags.push('Mejor CTR')
          if (a.id === bestHook && a.s.plays3s) tags.push('Mejor enganche')
          return (
            <button type="button" key={a.id} className={`opp-card anuncio-card ${current?.id === a.id ? 'selected' : ''}`} onClick={() => onSelect(a.id)}>
              <div className="comp-thumb" style={{ aspectRatio: '16 / 10' }}>
                {a.thumb ? <img src={a.thumb} alt="" loading="lazy" /> : <div className="comp-thumb-empty">Anuncio</div>}
                {tags[0] && <span className="comp-badge hot">{tags.join(' · ')}</span>}
                <span className="comp-kind">{statusLabel(a.status)}</span>
              </div>
              <div className="opp-body">
                <div className="opp-title">{a.name}</div>
                <div className="anuncio-stats">
                  <div><strong>{fmtARS(a.s.spend)}</strong><span>gastado</span></div>
                  <div><strong>{fmtPct(a.s.ctr, 2)}</strong><span>CTR</span></div>
                  <div><strong>{fmtNum(a.s.purchases)}</strong><span>compras</span></div>
                  <div><strong>{a.s.plays3s ? fmtPct(a.s.hookRate, 0) : '—'}</strong><span>enganche 3 s</span></div>
                </div>
                <div className="muted small">
                  {fmtNum(a.s.reach)} personas · {a.s.cpc ? `${fmtARS(a.s.cpc)} por clic` : 'sin clics'}
                  {a.s.avgWatch ? ` · visto ${fmtDecimal(a.s.avgWatch, 1)} s` : ''}
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </>
  )
}

function HoursCard({ hours }) {
  if (!hours.length) return <div />
  const top = [...hours].sort((a, b) => b.clics + b.compras * 10 - (a.clics + a.compras * 10))[0]
  return (
    <div className="card" style={{ minWidth: 0 }}>
      <div className="card-head">
        <div>
          <div className="card-title">A qué hora responden</div>
          <div className="card-sub">Clics al enlace por hora del día{top?.clics ? `. Pico: ${top.hora}` : ''}</div>
        </div>
      </div>
      <div className="chart-box" style={{ height: 220 }}>
        <ResponsiveContainer>
          <BarChart data={hours} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="hora" tick={axisTick} axisLine={false} tickLine={false} interval={2} />
            <YAxis tick={axisTick} axisLine={false} tickLine={false} width={32} allowDecimals={false} />
            <Tooltip content={<ChartTooltip formatter={(v, n) => (n === 'Gasto' ? fmtARS(v) : fmtNum(v))} />} />
            <Bar dataKey="clics" name="Clics" fill="#956037" radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={18} />
            <Bar dataKey="compras" name="Compras" fill="#6b8f5e" radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function RegionsCard({ regions }) {
  if (!regions.length) return <div />
  const max = regions[0].s.reach || 1
  return (
    <div className="card" style={{ minWidth: 0 }}>
      <div className="card-head">
        <div>
          <div className="card-title">De dónde son</div>
          <div className="card-sub">Alcance por provincia, con clics y compras</div>
        </div>
      </div>
      <div className="funnel">
        {regions.map((r) => (
          <div className="funnel-row" key={r.name}>
            <div className="funnel-label">{r.name.replace(/ Province$/, '')}</div>
            <div className="funnel-bar">
              <div style={{ width: `${Math.max(2, (r.s.reach / max) * 100)}%` }} />
            </div>
            <div className="funnel-num">
              <strong>{fmtNum(r.s.reach)}</strong>
              <span className="muted small">
                {fmtNum(r.s.linkClicks)} clics{r.s.purchases ? ` · ${fmtNum(r.s.purchases)} compras` : ''}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
