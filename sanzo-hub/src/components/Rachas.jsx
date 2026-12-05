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

const CORTO = { contenido: 'sem. publicando', ventas: 'sem. vendiendo', ventas5: 'sem. con 5+ ventas', dias: 'días con ventas' }

/** Versión chiquita para el encabezado del Inicio: una pastilla por racha, el detalle al pasar el mouse. */
export function RachasChips() {
  const { state } = useApp()
  const today = todayISO()
  const rachas = useMemo(() => calcularRachas({ contentPosts: state.contentPosts, sales: state.sales, webOrders: state.webOrders, today }), [state.contentPosts, state.sales, state.webOrders, today])
  return (
    <span className="rachas-chips">
      {rachas.map((r) => {
        const viva = r.n > 0
        return (
          <span key={r.key} className={`chip ink racha-chip ${viva ? 'viva' : 'apagada'} ${viva && !r.hechaAhora ? 'en-riesgo' : ''}`} title={`${r.n} ${r.label}. ${r.hechaAhora ? `Esta ${r.unidad} ya está.` : r.falta + '.'} Récord: ${r.record}.`}>
            <span className="racha-fuego" aria-hidden="true">{viva ? '🔥' : '🪵'}</span> <b>{r.n}</b> {CORTO[r.key]}
          </span>
        )
      })}
    </span>
  )
}
