import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { analyzeAds, RINDE_LINES } from '../lib/rinde.js'
import { fetchMeta } from '../lib/meta.js'
import { fmtNum, fmtDate } from '../utils/format.js'

// "Cómo fueron las campañas": el mismo semáforo, pero para cualquier período (calendario) comparado con otro,
// y un mes a mes para ver si las campañas mejoraron o empeoraron.
// Los datos de Meta se traen UNA vez (gasto de cada anuncio día por día) y todo lo demás se calcula acá.

const fmtARS = (v) => `${v < 0 ? '− ' : ''}$ ${Math.round(Math.abs(v || 0)).toLocaleString('es-AR')}`
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

// Fecha de hoy en Argentina (UTC-3), como yyyy-mm-dd.
const hoyAR = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10)
const addDays = (iso, n) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10)
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1
const finDeMes = (y, m) => new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10)
const minISO = (a, b) => (a < b ? a : b)

function mesDe(iso) {
  const [y, m] = iso.split('-').map(Number)
  const since = `${y}-${String(m).padStart(2, '0')}-01`
  return { since, until: minISO(finDeMes(y, m - 1), hoyAR()), label: `${MESES[m - 1]} ${y}` }
}
const mesSiguiente = (iso) => {
  const [y, m] = iso.split('-').map(Number)
  return mesDe(addDays(finDeMes(y, m - 1), 1))
}
const mesAnterior = (iso) => mesDe(addDays(mesDe(iso).since, -1))
// Mismo largo, justo antes.
const periodoAnterior = (r) => {
  const n = diasEntre(r.since, r.until)
  return { since: addDays(r.since, -n), until: addDays(r.since, -1) }
}

// Suma el gasto día por día de cada anuncio dentro del período, en el formato que espera analyzeAds.
function adsEnRango(rows, range) {
  const m = new Map()
  for (const r of rows) {
    if (r.d < range.since || r.d > range.until) continue
    const a = m.get(r.id) || { id: r.id, name: r.n, adsetId: r.as, adset: r.asn, campaign: r.c, s: { spend: 0 } }
    a.s.spend += r.s
    m.set(r.id, a)
  }
  return [...m.values()]
}

// Números de una línea en un período (aunque no haya gastado nada).
function resumen(r, key) {
  const l = r.lines.find((x) => x.key === key)
  if (!l) return null
  const ganancia = l.sales * l.margin - l.spend
  return { ...l, ganancia, ganPorVenta: l.sales ? l.margin - l.cpa : null }
}

export default function AdsHistorial() {
  const { state } = useApp()
  const [hist, setHist] = useState({ loading: true, data: null, error: null })
  const hoy = hoyAR()
  const [a, setA] = useState(() => ({ since: addDays(hoy, -29), until: hoy }))
  const [b, setB] = useState(null) // null = el período anterior del mismo largo

  useEffect(() => {
    let vivo = true
    fetchMeta('historial')
      .then((data) => vivo && setHist({ loading: false, data, error: null }))
      .catch((error) => vivo && setHist({ loading: false, data: null, error }))
    return () => {
      vivo = false
    }
  }, [])

  const rows = useMemo(() => hist.data?.rows || [], [hist.data])
  const bReal = b || periodoAnterior(a)
  const rA = useMemo(() => analyzeAds({ ads: adsEnRango(rows, a), range: a, state }), [rows, a, state])
  const rB = useMemo(() => analyzeAds({ ads: adsEnRango(rows, bReal), range: bReal, state }), [rows, bReal.since, bReal.until, state]) // eslint-disable-line react-hooks/exhaustive-deps

  // Mes a mes, desde el primer mes con gasto en anuncios.
  const meses = useMemo(() => {
    if (!rows.length) return []
    const primero = rows.reduce((min, r) => (r.d < min ? r.d : min), rows[0].d)
    const out = []
    let m = mesDe(primero)
    while (m.since <= hoy) {
      const r = analyzeAds({ ads: adsEnRango(rows, m), range: m, state })
      out.push({ ...m, lineas: RINDE_LINES.map((l) => resumen(r, l.key)) })
      m = mesSiguiente(m.since)
    }
    return out.reverse()
  }, [rows, state, hoy])

  return (
    <div className="card mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">Cómo fueron las campañas</div>
          <div className="card-sub">Elegí un período y comparalo con otro para ver si los anuncios mejoraron o empeoraron. Cuenta igual que el semáforo de arriba.</div>
        </div>
      </div>

      {hist.loading && <div className="muted small">Trayendo el gasto de los anuncios día por día…</div>}
      {hist.error && <div className="muted small">No se pudo traer el historial de Meta: {hist.error.message}</div>}

      {hist.data && (
        <>
          <div className="hist-periodos">
            <PeriodoPicker titulo="Período" value={a} onChange={setA} hoy={hoy} />
            <PeriodoPicker
              titulo="Comparado con"
              value={bReal}
              onChange={setB}
              hoy={hoy}
              extra={[
                { label: 'Período anterior', on: !b, pick: () => setB(null) },
                { label: 'Mes anterior', on: false, pick: () => setB(mesAnterior(a.since)) },
              ]}
            />
          </div>

          <div className="hist-grid mt-16">
            {RINDE_LINES.map((l) => (
              <Comparacion key={l.key} label={l.label} A={resumen(rA, l.key)} B={resumen(rB, l.key)} a={a} b={bReal} />
            ))}
          </div>

          {meses.length > 0 && (
            <div className="mt-24">
              <div className="kpi-label">Mes a mes</div>
              <div className="table-wrap mt-8">
                <table className="table hist-tabla">
                  <thead>
                    <tr>
                      <th>Mes</th>
                      {RINDE_LINES.map((l) => (
                        <th key={l.key} colSpan={4} className="hist-linea">{l.label}</th>
                      ))}
                    </tr>
                    <tr className="hist-sub">
                      <th />
                      {RINDE_LINES.map((l) => [
                        <th key={l.key + 'g'}>Gastó</th>,
                        <th key={l.key + 'v'}>Ventas</th>,
                        <th key={l.key + 'c'}>C/venta</th>,
                        <th key={l.key + 'r'}>Ganancia</th>,
                      ])}
                    </tr>
                  </thead>
                  <tbody>
                    {meses.map((m) => (
                      <tr key={m.since} className="hist-fila" onClick={() => setA({ since: m.since, until: m.until })} title="Ver este mes arriba">
                        <td className="hist-mes">{m.label}</td>
                        {m.lineas.map((x, i) =>
                          x
                            ? [
                                <td key={i + 'g'}>{fmtARS(x.spend)}</td>,
                                <td key={i + 'v'}>{fmtNum(x.sales)}</td>,
                                <td key={i + 'c'}>
                                  <span className={`rinde-mini rinde-${x.verdict.color}`} title={x.verdict.label} /> {x.cpa !== null ? fmtARS(x.cpa) : '—'}
                                </td>,
                                <td key={i + 'r'} className={x.ganancia >= 0 ? 'pos' : 'neg'}>{fmtARS(x.ganancia)}</td>,
                              ]
                            : [<td key={i + 'g'}>—</td>, <td key={i + 'v'}>—</td>, <td key={i + 'c'}>—</td>, <td key={i + 'r'}>—</td>],
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="muted small mt-8">
                "C/venta" = lo que costó cada venta en publicidad. "Ganancia" = lo que dejaron las ventas (ya sin material, packaging ni Mercado Pago) menos lo gastado en publicidad. Tocá un mes para verlo arriba.
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function PeriodoPicker({ titulo, value, onChange, hoy, extra = [] }) {
  const esteMes = mesDe(hoy)
  const mesPasado = mesAnterior(hoy)
  const igual = (r) => r.since === value.since && r.until === value.until
  const set = (k, v) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return
    const next = { ...value, [k]: v }
    if (next.since > next.until) next[k === 'since' ? 'until' : 'since'] = v
    onChange(next)
  }
  const chips = extra.length
    ? extra
    : [
        { label: 'Este mes', on: igual(esteMes), pick: () => onChange(esteMes) },
        { label: 'Mes anterior', on: igual(mesPasado), pick: () => onChange(mesPasado) },
        { label: 'Últimos 30 días', on: igual({ since: addDays(hoy, -29), until: hoy }), pick: () => onChange({ since: addDays(hoy, -29), until: hoy }) },
      ]
  return (
    <div className="hist-picker">
      <div className="kpi-label">{titulo}</div>
      <div className="row mt-8" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        <label className="small muted row" style={{ gap: 6 }}>
          Desde <input className="input" type="date" value={value.since} max={hoy} onChange={(e) => set('since', e.target.value)} />
        </label>
        <label className="small muted row" style={{ gap: 6 }}>
          Hasta <input className="input" type="date" value={value.until} max={hoy} onChange={(e) => set('until', e.target.value)} />
        </label>
      </div>
      <div className="row mt-8" style={{ gap: 6, flexWrap: 'wrap' }}>
        {chips.map((c) => (
          <button key={c.label} type="button" className={`chip-toggle ${c.on ? 'on' : ''}`} onClick={c.pick}>
            {c.label}
          </button>
        ))}
      </div>
    </div>
  )
}

// Una línea: período elegido contra el de comparación, con flechita de si mejoró o empeoró.
function Comparacion({ label, A, B, a, b }) {
  const vacio = { spend: 0, sales: 0, cpa: null, margin: null, ganancia: 0, ganPorVenta: null, verdict: null }
  const x = A || vacio
  const y = B || vacio
  const filas = [
    { label: 'Gastado', fx: fmtARS(x.spend), fy: fmtARS(y.spend), cambio: null },
    { label: 'Ventas pagadas', fx: fmtNum(x.sales), fy: fmtNum(y.sales), cambio: cmp(x.sales, y.sales, true) },
    { label: 'Cada venta costó', fx: x.cpa !== null ? fmtARS(x.cpa) : '—', fy: y.cpa !== null ? fmtARS(y.cpa) : '—', cambio: cmp(x.cpa, y.cpa, false) },
    { label: 'Ganancia por venta', fx: x.ganPorVenta !== null ? fmtARS(x.ganPorVenta) : '—', fy: y.ganPorVenta !== null ? fmtARS(y.ganPorVenta) : '—', cambio: cmp(x.ganPorVenta, y.ganPorVenta, true) },
    { label: 'Ganancia después del anuncio', fx: fmtARS(x.ganancia), fy: fmtARS(y.ganancia), cambio: x.spend || y.spend ? cmp(x.ganancia, y.ganancia, true) : null, fuerte: true },
  ]
  return (
    <div className="card hist-card">
      <div className="row between" style={{ alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
        <div className="kpi-label">{label}</div>
        {x.verdict && (
          <span className={`hist-verdict rinde-${x.verdict.color}`}>
            <span className={`rinde-mini rinde-${x.verdict.color}`} /> {x.verdict.label}
          </span>
        )}
      </div>
      <table className="hist-comp mt-8">
        <thead>
          <tr>
            <th />
            <th>{fmtDate(a.since).slice(0, 5)} al {fmtDate(a.until).slice(0, 5)}</th>
            <th>{fmtDate(b.since).slice(0, 5)} al {fmtDate(b.until).slice(0, 5)}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.label} className={f.fuerte ? 'fuerte' : ''}>
              <td className="muted">{f.label}</td>
              <td>{f.fx}</td>
              <td className="muted">{f.fy}</td>
              <td className={f.cambio ? f.cambio.tone : ''}>{f.cambio ? f.cambio.txt : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!x.spend && !y.spend && <div className="muted small mt-8">No hubo anuncios de esta línea en ninguno de los dos períodos.</div>}
    </div>
  )
}

// Mejoró / empeoró. subirEsBueno: más ventas es mejor; más costo por venta es peor.
function cmp(x, y, subirEsBueno) {
  if (x === null || y === null || x === undefined || y === undefined) return null
  if (Math.round(x) === Math.round(y)) return { txt: 'igual', tone: 'muted' }
  const mejor = x > y === subirEsBueno
  return { txt: mejor ? '▲ mejoró' : '▼ empeoró', tone: mejor ? 'pos' : 'neg' }
}
