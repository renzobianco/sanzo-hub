// Fueguitos de racha en el Inicio (lib/rachas.js).
import { useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { calcularRachas } from '../lib/rachas.js'
import { todayISO } from '../utils/format.js'

export default function Rachas({ tint }) {
  const { state } = useApp()
  const today = todayISO()
  const rachas = useMemo(() => calcularRachas({ contentPosts: state.contentPosts, sales: state.sales, webOrders: state.webOrders, today }), [state.contentPosts, state.sales, state.webOrders, today])
  return (
    <div className={`rachas mt-16 ${tint?.className || ''}`} style={tint?.style}>
      {rachas.map((r) => {
        const viva = r.n > 0
        return (
          <div key={r.key} className={`racha ${viva ? 'viva' : 'apagada'} ${viva && !r.hechaAhora ? 'en-riesgo' : ''}`} title={`${r.hechaAhora ? `¡Esta ${r.unidad} ya está!` : r.falta}. Récord: ${r.record}.`}>
            <span className="racha-fuego" aria-hidden="true">{viva ? '🔥' : '🪵'}</span>
            <span className="racha-num">{r.n}</span>
            <span className="racha-texto">
              <b>{r.label}</b>
              <span className="small muted">{r.hechaAhora ? `✓ esta ${r.unidad} ya está` : viva ? `⚠ ${r.falta}` : r.falta} · récord {r.record}</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

const MINI = [
  { key: 'ventas', icono: '🛍', nombre: 'Ventas' },
  { key: 'contenido', icono: '📸', nombre: 'Publicaciones' },
]

/** Encabezado del Inicio: dos fueguitos mínimos (ventas y publicaciones), el detalle al pasar el mouse. */
export function RachasChips() {
  const { state } = useApp()
  const today = todayISO()
  const rachas = useMemo(() => calcularRachas({ contentPosts: state.contentPosts, sales: state.sales, webOrders: state.webOrders, today }), [state.contentPosts, state.sales, state.webOrders, today])
  return (
    <span className="rachas-mini">
      {MINI.map((m) => {
        const r = rachas.find((x) => x.key === m.key)
        const viva = r.n > 0
        return (
          <span key={m.key} className={`racha-mini ${viva ? 'viva' : 'apagada'} ${viva && !r.hechaAhora ? 'en-riesgo' : ''}`} title={`${m.nombre}: ${r.n} ${r.n === 1 ? 'semana' : 'semanas'} seguidas. ${r.hechaAhora ? 'Esta semana ya está.' : r.falta + '.'} Récord: ${r.record}.`}>
            <span className="racha-fuego" aria-hidden="true">{viva ? '🔥' : '🪵'}</span>
            <b>{r.n}</b>
            <span className="racha-mini-ico" aria-label={m.nombre}>{m.icono}</span>
          </span>
        )
      })}
    </span>
  )
}
