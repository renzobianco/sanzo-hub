// Abajo de Gastos: cuánto se gastó (gastos cargados + publicidad de Meta).
import { useEffect, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { useApp } from '../context/AppContext.jsx'
import { Segmented } from './ui/Primitives.jsx'
import { fetchMeta } from '../lib/meta.js'
import { sumExpenses } from '../utils/calc.js'
import { fmtARS, fmtAxis, fmtDate, fmtMonth, todayISO, toISO, parseISO } from '../utils/format.js'

const COLOR_GASTOS = '#c08a5c'
const COLOR_PUBLI = '#4a86c5'

const haceDias = (hoy, n) => {
  const d = parseISO(hoy)
  d.setDate(d.getDate() - n)
  return toISO(d)
}

/** Lo gastado en Meta por día desde el principio. null mientras carga; error si no se pudo traer. */
function usePublicidadPorDia() {
  const [r, setR] = useState({ porDia: null, error: false })
  useEffect(() => {
    let cancel = false
    fetchMeta('historial')
      .then((d) => {
        const porDia = {}
        for (const x of d.rows || []) porDia[x.d] = (porDia[x.d] || 0) + x.s
        if (!cancel) setR({ porDia, error: false })
      })
      .catch(() => !cancel && setR({ porDia: null, error: true }))
    return () => {
      cancel = true
    }
  }, [])
  return r
}

export default function ResumenGastos() {
  const publi = usePublicidadPorDia()
  const { state } = useApp()
  const rate = state.settings.exchangeRate
  const [periodo, setPeriodo] = useState('mes')
  const hoy = todayISO()
  const porDia = publi.porDia || {}
  const desde = periodo === '7' ? haceDias(hoy, 6) : periodo === 'mes' ? `${hoy.slice(0, 7)}-01` : ''
  const enRango = (f) => f && f >= desde && f <= hoy
  const gastos = state.expenses.filter((e) => enRango(e.date))
  const fechasPubli = Object.keys(porDia).filter(enRango)
  const totalGastos = sumExpenses(gastos, rate)
  const totalPubli = fechasPubli.reduce((a, f) => a + porDia[f], 0)

  // Barras: por día en 7 días y en el mes; por mes en el histórico.
  const porMes = periodo === 'todo'
  const clave = (f) => (porMes ? f.slice(0, 7) : f)
  const barras = new Map()
  const barra = (k) => {
    if (!barras.has(k)) barras.set(k, { k, label: porMes ? fmtMonth(k) : fmtDate(k).slice(0, 5), gastos: 0, publicidad: 0 })
    return barras.get(k)
  }
  if (!porMes) for (let f = desde; f <= hoy; f = haceDias(f, -1)) barra(f)
  for (const e of gastos) barra(clave(e.date)).gastos += sumExpenses([e], rate)
  for (const f of fechasPubli) barra(clave(f)).publicidad += porDia[f]
  const datos = [...barras.values()].sort((a, b) => a.k.localeCompare(b.k))

  return (
    <div className="card mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">Cuánto gastamos</div>
          <div className="card-sub">Los gastos cargados acá más la publicidad de Meta.</div>
        </div>
        <Segmented value={periodo} onChange={setPeriodo} options={[{ value: '7', label: '7 días' }, { value: 'mes', label: 'Este mes' }, { value: 'todo', label: 'Histórico' }]} />
      </div>
      <div className="gasto-totales">
        <Total label="Total" valor={totalGastos + totalPubli} grande />
        <Total label="Gastos cargados" valor={totalGastos} color={COLOR_GASTOS} />
        <Total label="Publicidad (Meta)" valor={publi.porDia ? totalPubli : null} color={COLOR_PUBLI} />
      </div>
      {publi.error && <div className="muted small mt-8">No se pudo traer la publicidad de Meta: el total es solo de los gastos cargados.</div>}
      <div style={{ width: '100%', height: 220, marginTop: 14 }}>
        <ResponsiveContainer>
          <BarChart data={datos} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="rgba(213,185,162,.22)" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8a7a6d' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <YAxis width={62} tickFormatter={fmtAxis} tick={{ fontSize: 11, fill: '#8a7a6d' }} axisLine={false} tickLine={false} />
            <Tooltip cursor={{ fill: 'rgba(149,96,55,.08)' }} formatter={(v, n) => [fmtARS(v), n]} contentStyle={{ background: 'var(--white)', border: '1px solid var(--line)', borderRadius: 10, fontSize: 13 }} />
            <Bar dataKey="gastos" name="Gastos" stackId="t" fill={COLOR_GASTOS} maxBarSize={44} isAnimationActive={false} />
            <Bar dataKey="publicidad" name="Publicidad" stackId="t" fill={COLOR_PUBLI} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function Total({ label, valor, color, grande }) {
  return (
    <div className={`gasto-total ${grande ? 'grande' : ''}`}>
      <div className="kpi-label" style={{ margin: 0 }}>
        {color && <i style={{ background: color }} />}
        {label}
      </div>
      <strong>{valor === null ? '…' : fmtARS(valor)}</strong>
    </div>
  )
}
