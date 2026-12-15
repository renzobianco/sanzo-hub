// Productos y stock: cuántos anillos quedan. Si se rompen o comprás más, se escribe el número que hay.
import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { anillosQueQuedan } from '../lib/anillos.js'
import { fmtNum } from '../utils/format.js'

export default function Anillos() {
  const { state, updateSettings, notify } = useApp()
  const { quedan, usados } = anillosQueQuedan(state)
  const [nuevo, setNuevo] = useState(null) // null = no se está corrigiendo

  const guardar = (e) => {
    e.preventDefault()
    if (nuevo === '') return
    const cantidad = Math.max(0, Math.round(Number(nuevo) || 0))
    updateSettings({ anillos: { cantidad, desde: new Date().toISOString() } })
    notify(`Anillos: quedan ${fmtNum(cantidad)}`)
    setNuevo(null)
  }

  return (
    <div className="card mb-16 anillos">
      <div>
        <div className="card-title">Anillos para chapitas: {fmtNum(quedan)}</div>
        <div className="card-sub">Se descuenta uno por cada chapita vendida{usados ? ` (van ${fmtNum(usados)} desde el último conteo)` : ''}. Las compras se suman solas desde Gastos → Anotar compra.</div>
      </div>
      {nuevo === null ? (
        <button type="button" className="btn btn-soft btn-sm" onClick={() => setNuevo('')}>
          Corregir cantidad
        </button>
      ) : (
        <form className="row" style={{ gap: 6 }} onSubmit={guardar}>
          <input className="input" type="number" min="0" autoFocus value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="¿Cuántos hay?" style={{ width: 150 }} />
          <button className="btn btn-primary btn-sm">Guardar</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNuevo(null)}>
            Cancelar
          </button>
        </form>
      )}
    </div>
  )
}
