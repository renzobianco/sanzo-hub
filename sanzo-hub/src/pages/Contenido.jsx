import { useCallback, useEffect, useMemo, useState } from 'react'
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { PageHeader, Segmented, ChartTooltip, EmptyState } from '../components/ui/Primitives.jsx'
import { IconRefresh, IconSparkle } from '../components/ui/Icons.jsx'
import { fmtNum, fmtPct, fmtDecimal, fmtDate } from '../utils/format.js'
import { fetchMeta, igPost, contentSuggestions } from '../lib/meta.js'
import CompetitorsTab from './Competencia.jsx'
import CrearHistorias from '../components/CrearHistorias.jsx'
import ParaTuOk, { paraAprobar } from '../components/ParaTuOk.jsx'
import { useApp } from '../context/AppContext.jsx'
import { deMarca, useRubro } from '../lib/rubro.js'

const axisTick = { fontSize: 11, fill: '#8a7a6d' }
const gridProps = { stroke: '#EFE6DB', vertical: false }
const PERIODS = [
  { value: '7', label: '7 días' },
  { value: '14', label: '14 días' },
  { value: '30', label: '30 días' },
]
const isoDaysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10)

// Contenido tiene tres partes (Santino, 2026-12-18 y 24):
//  - Para tu OK: las piezas que arma Claude con el material que le pasan, para cada cuenta.
//  - Crear: el editor de historias (foto/video crudo → historia lista para IG).
//  - Análisis: Instagram de cada cuenta y, en Pets, Competencia y oportunidades (solo lectura de Meta).
// Crear historias y Competencia son de Pets: en las otras marcas no se ven.
export default function Contenido() {
  const { state } = useApp()
  const rubro = useRubro()
  const esPets = rubro === 'pets'
  const esperan = paraAprobar(deMarca(state.contentPosts, rubro)).filter((p) => p.status === 'En revisión').length
  const [parte, setParte] = useState(esPets && !esperan ? 'crear' : 'ok')
  const [tab, setTab] = useState('ig')
  return (
    <div>
      <PageHeader
        eyebrow={{ ok: 'Tandas de la semana', crear: 'Crear', analisis: 'Meta · solo lectura' }[parte]}
        title="Contenido"
        subtitle={{ ok: 'Lo que armó Claude con el material que le pasaron. Sin tu OK no sale nada.', crear: 'Subí una foto o un video crudo y bajalo listo para las historias.', analisis: 'Lo que pasa con las publicaciones de Instagram y la competencia.' }[parte]}
      >
        <Segmented
          options={[
            { value: 'ok', label: `Para tu OK${esperan ? ` (${esperan})` : ''}` },
            ...(esPets ? [{ value: 'crear', label: 'Crear historias' }] : []),
            { value: 'analisis', label: 'Análisis' },
          ]}
          value={parte}
          onChange={setParte}
        />
      </PageHeader>
      {parte === 'ok' && <ParaTuOk />}
      {parte === 'crear' && <CrearHistorias />}
      {parte === 'analisis' && (
        <>
          {esPets && <div className="contenido-subtabs">
            <Segmented
              options={[
                { value: 'ig', label: 'Instagram' },
                { value: 'comp', label: 'Competencia y oportunidades' },
              ]}
              value={tab}
              onChange={setTab}
            />
          </div>}
          {tab === 'ig' && <InstagramTab marca={rubro} />}
          {tab === 'comp' && <CompetitorsTab />}
        </>
      )}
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
          <div className="card-title">{noToken ? 'Falta conectar Meta' : error.code === 'cuenta_sin_conectar' ? 'Falta conectar esta cuenta' : 'No se pudieron traer los datos'}</div>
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

function Kpi({ label, value, foot, tone = '' }) {
  return (
    <div className="card kpi">
      <div className="kpi-label">{label}</div>
      <div>
        <div className={`kpi-value sm ${tone}`}>{value}</div>
        {foot && <div className="kpi-foot">{foot}</div>}
      </div>
    </div>
  )
}

// ---------- Instagram ----------

function InstagramTab({ marca }) {
  const [period, setPeriod] = useState('30')
  const params = useMemo(() => ({ marca, cantidad: '30', desde: isoDaysAgo(Number(period) - 1), hasta: isoDaysAgo(0) }), [marca, period])
  const { loading, data, error, reload } = useMeta('instagram', params)
  const posts = useMemo(() => (data?.media || []).map(igPost), [data])
  const acc = data?.account
  const reachDaily = (acc?.daily?.reach || []).map((r) => ({ label: fmtDate(r.date).slice(0, 5), alcance: Number(r.value) || 0 }))
  const newFollowers = (acc?.daily?.followers || []).reduce((a, r) => a + (Number(r.value) || 0), 0)
  const tips = useMemo(() => contentSuggestions(posts, acc), [posts, acc])
  const t = acc?.totals || {}
  const reels = posts.filter((p) => p.kind === 'Reel')
  const avg = (arr, k) => (arr.length ? arr.reduce((a, p) => a + p[k], 0) / arr.length : 0)
  const chart = reels
    .slice()
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .map((p) => ({ label: fmtDate(p.timestamp.slice(0, 10)).slice(0, 5), segundos: Number(p.avgWatch.toFixed(1)), vistas: p.views }))

  return (
    <div>
      <div className="row between mt-8">
        <div className="row" style={{ gap: 12 }}>
          <Segmented options={PERIODS} value={period} onChange={setPeriod} />
          <span className="muted small">{data?.profile ? `@${data.profile.username}` : ''}</span>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={reload} disabled={loading}>
          <IconRefresh /> {loading ? 'Cargando…' : 'Actualizar'}
        </button>
      </div>

      {error && <div className="mt-16"><MetaError error={error} onRetry={reload} /></div>}

      {data && (
        <>
          <div className="grid grid-kpi mt-16">
            <Kpi label="Seguidores" value={fmtNum(data.profile.followers_count)} foot={acc?.daily?.followers ? `${newFollowers >= 0 ? '+' : ''}${fmtNum(newFollowers)} en el período` : `${fmtNum(data.profile.media_count)} publicaciones en total`} />
            <Kpi label="Visitas al perfil" value={t.profile_views != null ? fmtNum(t.profile_views) : '—'} foot="En el período" />
            <Kpi label="Clics al link de la web" value={t.website_clicks != null ? fmtNum(t.website_clicks) : '—'} foot={t.profile_views ? `${fmtPct((t.website_clicks / t.profile_views) * 100, 1)} de las visitas al perfil` : 'Desde la bio'} />
            <Kpi label="Cuentas que interactuaron" value={t.accounts_engaged != null ? fmtNum(t.accounts_engaged) : '—'} foot={t.total_interactions != null ? `${fmtNum(t.total_interactions)} interacciones` : 'En el período'} />
            <Kpi label="Vistas promedio por reel" value={fmtNum(avg(reels, 'views'))} foot={`Tiempo visto: ${fmtDecimal(avg(reels, 'avgWatch'), 1)} s en promedio`} />
            <Kpi label="Compartidos y guardados" value={`${fmtDecimal(avg(posts, 'shares'), 1)} · ${fmtDecimal(avg(posts, 'saved'), 1)}`} foot="Promedio por publicación" />
          </div>

          <div className="grid grid-3 mt-24">
            <div className="card span-2">
              <div className="card-head">
                <div>
                  <div className="card-title">Alcance de la cuenta por día</div>
                  <div className="card-sub">Cuántas cuentas distintas vieron algo de Sanzo cada día</div>
                </div>
              </div>
              {reachDaily.length ? (
                <div className="chart-box" style={{ height: 220 }}>
                  <ResponsiveContainer>
                    <AreaChart data={reachDaily} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                      <YAxis tick={axisTick} axisLine={false} tickLine={false} width={44} />
                      <Tooltip content={<ChartTooltip formatter={(v) => fmtNum(v)} />} />
                      <Area type="monotone" dataKey="alcance" name="Alcance" stroke="#956037" strokeWidth={2.2} fill="#956037" fillOpacity={0.12} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="muted small">Meta no devolvió el alcance diario para este período.</div>
              )}
            </div>
            <div className="card">
              <div className="card-head">
                <div>
                  <div className="card-title">
                    <IconSparkle style={{ width: 16, height: 16 }} /> Sugerencias de contenido
                  </div>
                  <div className="card-sub">Salen de cómo rindieron las publicaciones</div>
                </div>
              </div>
              {tips.length ? (
                <div className="list">
                  {tips.map((tip, i) => (
                    <div className="list-item" key={i}>
                      <div className="body">
                        <div className="title" style={{ whiteSpace: 'normal', fontWeight: 500 }}>{tip.text}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="muted small">Hacen falta algunas publicaciones más para comparar.</div>
              )}
            </div>
          </div>

          {chart.length > 0 && (
            <div className="card mt-24">
              <div className="card-head">
                <div>
                  <div className="card-title">Segundos vistos por reel</div>
                  <div className="card-sub">Tiempo promedio que la gente se queda en cada reel, del más viejo al más nuevo</div>
                </div>
              </div>
              <div className="chart-box" style={{ height: 220 }}>
                <ResponsiveContainer>
                  <BarChart data={chart} margin={{ top: 10, right: 6, left: 0, bottom: 0 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="label" tick={axisTick} axisLine={false} tickLine={false} />
                    <YAxis tick={axisTick} axisLine={false} tickLine={false} width={32} tickFormatter={(v) => `${v}s`} />
                    <Tooltip content={<ChartTooltip formatter={(v, n) => (n === 'Segundos' ? `${fmtDecimal(v, 1)} s` : fmtNum(v))} />} />
                    <Bar dataKey="segundos" name="Segundos" fill="#956037" radius={[10, 10, 4, 4]} maxBarSize={48} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="grid grid-2 mt-24">
            <WhenToPost posts={posts} />
            <FormatCompare posts={posts} />
          </div>

          {acc?.demographics && <Demographics d={acc.demographics} />}

          <PostsGallery posts={posts} />
        </>
      )}
    </div>
  )
}
// ---------- piezas visuales de Instagram ----------
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
const arParts = (ts) => {
  const d = new Date(Date.parse(ts) - 3 * 3600 * 1000)
  return { wd: d.getUTCDay(), h: d.getUTCHours() }
}
const BANDS = [
  { label: 'Mañana (6 a 12)', from: 6, to: 12 },
  { label: 'Tarde (12 a 18)', from: 12, to: 18 },
  { label: 'Noche (18 a 24)', from: 18, to: 24 },
  { label: 'Madrugada (0 a 6)', from: 0, to: 6 },
]

function WhenToPost({ posts }) {
  // Se mide con el alcance de cada publicación, según el día y la hora (Argentina) en que salió.
  const withReach = posts.filter((p) => p.reach > 0 && p.kind !== 'Historia')
  if (withReach.length < 5) return <div />
  const byDay = WEEKDAYS.map((name, i) => {
    const arr = withReach.filter((p) => arParts(p.timestamp).wd === i)
    return { name, n: arr.length, avg: arr.length ? arr.reduce((a, p) => a + p.reach, 0) / arr.length : 0 }
  })
  const byBand = BANDS.map((b) => {
    const arr = withReach.filter((p) => {
      const { h } = arParts(p.timestamp)
      return h >= b.from && h < b.to
    })
    return { name: b.label, n: arr.length, avg: arr.length ? arr.reduce((a, p) => a + p.reach, 0) / arr.length : 0 }
  })
  const max = Math.max(...byDay.map((d) => d.avg), ...byBand.map((d) => d.avg), 1)
  const bestDay = [...byDay].filter((d) => d.n >= 2).sort((a, b) => b.avg - a.avg)[0]
  const bestBand = [...byBand].filter((d) => d.n >= 2).sort((a, b) => b.avg - a.avg)[0]
  const Row = ({ r, best }) => (
    <div className={`funnel-row ${best ? 'best' : ''}`}>
      <div className="funnel-label">{r.name}</div>
      <div className="funnel-bar">
        <div style={{ width: `${Math.max(2, (r.avg / max) * 100)}%` }} />
      </div>
      <div className="funnel-num">
        <strong>{r.n ? fmtNum(Math.round(r.avg)) : '—'}</strong>
        <span className="muted small">{r.n} posts</span>
      </div>
    </div>
  )
  return (
    <div className="card" style={{ minWidth: 0 }}>
      <div className="card-head">
        <div>
          <div className="card-title">Cuándo publicar</div>
          <div className="card-sub">
            Alcance promedio según cuándo salió cada post
            {bestDay && bestBand ? `. Lo que mejor anda: ${bestDay.name.toLowerCase()} a la ${bestBand.name.split(' ')[0].toLowerCase()}` : ''}
          </div>
        </div>
      </div>
      <div className="funnel">
        {byDay.map((r) => (
          <Row key={r.name} r={r} best={r === bestDay} />
        ))}
      </div>
      <div className="funnel mt-16">
        {byBand.map((r) => (
          <Row key={r.name} r={r} best={r === bestBand} />
        ))}
      </div>
    </div>
  )
}

function FormatCompare({ posts }) {
  const kinds = ['Reel', 'Carrusel', 'Foto']
    .map((k) => {
      const arr = posts.filter((p) => p.kind === k && p.reach > 0)
      const avg = (key) => (arr.length ? arr.reduce((a, p) => a + p[key], 0) / arr.length : 0)
      return { k, n: arr.length, reach: avg('reach'), shares: avg('shares'), saved: avg('saved'), likes: avg('likes') }
    })
    .filter((r) => r.n > 0)
  if (!kinds.length) return <div />
  const best = (key) => [...kinds].sort((a, b) => b[key] - a[key])[0].k
  const winners = { reach: best('reach'), shares: best('shares'), saved: best('saved'), likes: best('likes') }
  return (
    <div className="card" style={{ minWidth: 0 }}>
      <div className="card-head">
        <div>
          <div className="card-title">Reels, carruseles o fotos</div>
          <div className="card-sub">Promedio por publicación de cada formato. En marrón, el que gana en cada cosa</div>
        </div>
      </div>
      <div className="format-compare">
        {kinds.map((r) => (
          <div key={r.k} className="format-col">
            <div className="format-head">
              <strong>{r.k === 'Foto' ? 'Fotos' : `${r.k}s`}</strong>
              <span className="muted small">{r.n} posts</span>
            </div>
            {[
              ['reach', 'alcance'],
              ['likes', 'me gusta'],
              ['shares', 'compartidos'],
              ['saved', 'guardados'],
            ].map(([key, label]) => (
              <div key={key} className={`format-cell ${winners[key] === r.k && kinds.length > 1 ? 'win' : ''}`}>
                <strong>{key === 'reach' || key === 'likes' ? fmtNum(Math.round(r[key])) : fmtDecimal(r[key], 1)}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

const GENDER = { F: 'Mujeres', M: 'Hombres', U: 'Sin dato' }
function Demographics({ d }) {
  const cities = (d.city || []).slice(0, 8)
  const ages = (d.age || []).slice().sort((a, b) => String(a.key).localeCompare(String(b.key)))
  const genders = d.gender || []
  if (!cities.length && !ages.length && !genders.length) return null
  const totalG = genders.reduce((a, g) => a + g.value, 0) || 1
  const maxC = cities[0]?.value || 1
  const maxA = Math.max(...ages.map((a) => a.value), 1)
  return (
    <div className="card mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">Quiénes te siguen</div>
          <div className="card-sub">Ciudad, edad y género de los seguidores de @sanzo_pets</div>
        </div>
      </div>
      {genders.length > 0 && (
        <div className="gender-bar">
          {genders.map((g) => (
            <div key={g.key} className={`g-${g.key}`} style={{ width: `${(g.value / totalG) * 100}%` }}>
              {GENDER[g.key] || g.key} {fmtPct((g.value / totalG) * 100, 0)}
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-2 mt-16">
        <div className="funnel">
          {cities.map((c) => (
            <div className="funnel-row" key={c.key}>
              <div className="funnel-label">{String(c.key).split(',')[0]}</div>
              <div className="funnel-bar">
                <div style={{ width: `${Math.max(2, (c.value / maxC) * 100)}%` }} />
              </div>
              <div className="funnel-num">
                <strong>{fmtNum(c.value)}</strong>
              </div>
            </div>
          ))}
        </div>
        <div className="funnel">
          {ages.map((a) => (
            <div className="funnel-row" key={a.key}>
              <div className="funnel-label">{a.key} años</div>
              <div className="funnel-bar">
                <div style={{ width: `${Math.max(2, (a.value / maxA) * 100)}%` }} />
              </div>
              <div className="funnel-num">
                <strong>{fmtNum(a.value)}</strong>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function PostsGallery({ posts }) {
  const [sort, setSort] = useState('fecha')
  if (!posts.length)
    return (
      <div className="card mt-24">
        <EmptyState compact title="Sin publicaciones" text="No se encontraron publicaciones en la cuenta." />
      </div>
    )
  const top = (k) => [...posts].sort((a, b) => b[k] - a[k])[0]
  const tags = {}
  const tag = (p, t) => p && p[t[1]] > 0 && (tags[p.id] = [...(tags[p.id] || []), t[0]])
  tag(top('views'), ['Más visto', 'views'])
  tag(top('shares'), ['Más compartido', 'shares'])
  tag(top('saved'), ['Más guardado', 'saved'])
  tag(top('avgWatch'), ['Más retiene', 'avgWatch'])
  const sorted = [...posts].sort((a, b) => (sort === 'fecha' ? b.timestamp.localeCompare(a.timestamp) : b[sort] - a[sort]))
  return (
    <>
      <div className="row between mt-24" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h3 className="section-title">Tus publicaciones</h3>
          <div className="muted small">La curva segundo a segundo de un reel orgánico solo la da la app de Instagram; en los anuncios sí está (solapa Anuncios).</div>
        </div>
        <Segmented
          options={[
            { value: 'fecha', label: 'Recientes' },
            { value: 'views', label: 'Más vistas' },
            { value: 'shares', label: 'Compartidas' },
            { value: 'saved', label: 'Guardadas' },
          ]}
          value={sort}
          onChange={setSort}
        />
      </div>
      <div className="gallery-grid mt-12">
        {sorted.map((p) => (
          <a key={p.id} className="gallery-item" href={p.permalink} target="_blank" rel="noreferrer" title={(p.caption || '').slice(0, 200)}>
            <div className="comp-thumb">
              {p.thumbnail_url || p.media_url ? <img src={p.thumbnail_url || p.media_url} alt="" loading="lazy" /> : <div className="comp-thumb-empty">{p.kind}</div>}
              {tags[p.id] && <span className="comp-badge hot">{tags[p.id].join(' · ')}</span>}
              {p.kind !== 'Foto' && <span className="comp-kind">{p.kind}</span>}
            </div>
            <div className="post-stats">
              <div><strong>{p.views ? fmtNum(p.views) : fmtNum(p.reach)}</strong><span>{p.views ? 'vistas' : 'alcance'}</span></div>
              <div><strong>{p.avgWatch ? `${fmtDecimal(p.avgWatch, 1)} s` : fmtNum(p.likes)}</strong><span>{p.avgWatch ? 'visto prom.' : 'me gusta'}</span></div>
              <div><strong>{fmtNum(p.shares)}</strong><span>compart.</span></div>
              <div><strong>{fmtNum(p.saved)}</strong><span>guard.</span></div>
            </div>
            <div className="muted small" style={{ padding: '0 8px 8px' }}>{fmtDate(p.timestamp.slice(0, 10))}</div>
          </a>
        ))}
      </div>
    </>
  )
}
