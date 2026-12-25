// Fueguitos de racha en el Inicio (lib/rachas.js).
import { useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { calcularRachas } from '../lib/rachas.js'
import { pausasDe } from '../lib/pausa.js'
import { todayISO } from '../utils/format.js'

export default function Rachas({ tint }) {
  const { state } = useApp()
  const today = todayISO()
  const rachas = useMemo(() => calcularRachas({ contentPosts: state.contentPosts, sales: state.sales, webOrders: state.webOrders, pausas: pausasDe(state.settings), today }), [state.contentPosts, state.sales, state.webOrders, state.settings, today])
  return (
    <div className={`rachas mt-16 ${tint?.className || ''}`} style={tint?.style}>
      {rachas.map((r) => {
        const viva = r.n > 0
        return (
          <div key={r.key} className={`racha ${viva ? 'viva' : 'apagada'} ${viva && !r.hechaAhora && !r.enPausa ? 'en-riesgo' : ''}`} title={`${r.hechaAhora ? `¡Esta ${r.unidad} ya está!` : r.enPausa ? 'En pausa: no se corta' : r.falta}. Récord: ${r.record}.`}>
            <span className="racha-fuego" aria-hidden="true">{viva ? '🔥' : '🪵'}</span>
            <span className="racha-num">{r.n}</span>
            <span className="racha-texto">
              <b>{r.label}</b>
              <span className="small muted">{r.hechaAhora ? `✓ esta ${r.unidad} ya está` : r.enPausa ? 'en pausa' : viva ? `⚠ ${r.falta}` : r.falta} · récord {r.record}</span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

const MINI = [
  { key: 'dias', color: 'verde', nombre: 'Días seguidos con al menos una venta', unidad: ['día', 'días'] },
  { key: 'contenido', color: 'naranja', nombre: 'Semanas seguidas publicando', unidad: ['semana', 'semanas'] },
]

// Llama dibujada (sin emoji) para poder pintarla y poner el número adentro.
function Llama({ n, color, apagada }) {
  return (
    <svg className={`llama ${color} ${apagada ? 'apagada' : ''}`} viewBox="0 0 32 40" aria-hidden="true">
      <path d="M16 1c1.5 6.5 9.5 10.5 11.8 18.2C30.3 27.6 24.6 39 16 39S1.7 31.4 4.3 22.6C5.7 17.9 9.4 15.4 10 9.5c3.1 2.6 3.7 6.4 3.3 9.2C17.4 15.3 17.5 7.6 16 1z" />
      <text x="16" y="31" textAnchor="middle">{n}</text>
    </svg>
  )
}

// Bolsita con el número adentro, del mismo tamaño que los fueguitos.
function Bolsa({ n }) {
  return (
    <svg className={`llama bolsa ${n ? '' : 'apagada'}`} viewBox="0 0 32 40" aria-hidden="true">
      <path className="asa" d="M10.5 15V11a5.500 6 0 0 1 11 0v4" />
      <path d="M5 13h22l2.200 22.500a3 3 0 0 1-3 3.500H5.800a3 3 0 0 1-3-3.500z" />
      <text x="16" y="31" textAnchor="middle">{n}</text>
    </svg>
  )
}

/** Encabezado del Inicio: las ventas de hoy (bolsita) y dos fueguitos sin texto. Verde = días seguidos con venta, naranja = semanas publicando.
 * El azul (semanas seguidas con venta) se sacó a pedido de Santino (2026-12-09). */
export function RachasChips({ ventasHoy }) {
  const { state } = useApp()
  const today = todayISO()
  const rachas = useMemo(() => calcularRachas({ contentPosts: state.contentPosts, sales: state.sales, webOrders: state.webOrders, pausas: pausasDe(state.settings), today }), [state.contentPosts, state.sales, state.webOrders, state.settings, today])
  return (
    <span className="rachas-mini">
      <span className="racha-llama" title={`Ventas de hoy: ${ventasHoy}`} role="img" aria-label={`Ventas de hoy: ${ventasHoy}`}>
        <Bolsa n={ventasHoy} />
      </span>
      {MINI.map((m) => {
        const r = rachas.find((x) => x.key === m.key)
        return (
          <span key={m.key} className={`racha-llama ${r.n > 0 && !r.hechaAhora && !r.enPausa ? 'en-riesgo' : ''}`} title={`${m.nombre}: ${r.n}. ${r.hechaAhora ? `${r.unidad === 'día' ? 'Hoy' : 'Esta semana'} ya está.` : r.enPausa ? 'En pausa: no se corta.' : r.falta + '.'} Récord: ${r.record} ${m.unidad[r.record === 1 ? 0 : 1]}.`}>
            <Llama n={r.n} color={m.color} apagada={r.n === 0} />
          </span>
        )
      })}
    </span>
  )
}
