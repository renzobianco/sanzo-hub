// Productos y stock: cuántas chapitas quedan de cada tipo. Se cuentan una vez y después se descuentan solas.
import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { chapitasPorTipo } from '../lib/chapitas.js'
import { fmtNum } from '../utils/format.js'

export default function ChapitasTipos() {
  const { state, updateSettings, updateProduct, notify } = useApp()
  const tipos = chapitasPorTipo(state)
  const [nuevo, setNuevo] = useState(null) // null = no se está contando; { huesito: '40', … }
  const falta = tipos.filter((t) => !t.contado)
  const umbral = Number(state.settings.stockThreshold) || 0
  const total = nuevo ? tipos.reduce((a, t) => a + (Number(nuevo[t.id]) || 0), 0) : 0
  const completo = !!nuevo && tipos.every((t) => nuevo[t.id] !== '')

  const guardar = (e) => {
    e.preventDefault()
    if (!completo) return
    const desde = new Date().toISOString()
    updateSettings({ chapitasTipos: Object.fromEntries(tipos.map((t) => [t.id, { cantidad: Math.max(0, Math.round(Number(nuevo[t.id]) || 0)), desde }])) })
    // El total de chapitas es la suma de los tipos, así los dos números coinciden.
    updateProduct('chapita', { stock: total })
    notify(`Chapitas contadas: ${fmtNum(total)} en total`)
    setNuevo(null)
  }

  return (
    <div className="card mb-16">
      <div className="card-head" style={{ marginBottom: 12 }}>
        <div>
          <div className="card-title">Chapitas por tipo</div>
          <div className="card-sub">
            {falta.length ? 'Contá cuántas tenés de cada una y guardalo: desde ahí se descuentan solas con cada venta web.' : 'Cada venta web descuenta la de su tipo. Las compras se suman desde Gastos → Anotar compra.'}
          </div>
        </div>
        {!nuevo && (
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setNuevo(Object.fromEntries(tipos.map((t) => [t.id, t.contado ? String(Math.max(0, t.quedan)) : ''])))}>
            {falta.length ? 'Contar' : 'Corregir cantidades'}
          </button>
        )}
      </div>
      <form onSubmit={guardar}>
        <div className="chapitas-tipos">
          {tipos.map((t) => (
            <label key={t.id} className={`chapitas-tipo ${t.contado && t.quedan < umbral ? 'bajo' : ''}`}>
              <span>
                {t.emoji} {t.nombre}
              </span>
              {nuevo ? (
                <input className="input" type="number" min="0" step="1" placeholder="¿Cuántas?" value={nuevo[t.id]} onChange={(e) => setNuevo({ ...nuevo, [t.id]: e.target.value })} aria-label={`Cuántas ${t.nombre} hay`} />
              ) : (
                <b>{t.quedan === null ? '—' : fmtNum(t.quedan)}</b>
              )}
              {!nuevo && <small className="muted">{t.contado ? (t.quedan < 0 ? 'vendidas sin stock' : t.vendidas ? `${fmtNum(t.vendidas)} vendidas desde el conteo` : 'recién contadas') : t.parcial ? 'falta contar las que ya había' : 'sin contar'}</small>}
            </label>
          ))}
        </div>
        {nuevo && (
          <div className="row" style={{ gap: 8, marginTop: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-sm" disabled={!completo}>
              Guardar
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNuevo(null)}>
              Cancelar
            </button>
            <span className="muted small">{completo ? `El stock de chapitas queda en ${fmtNum(total)}.` : 'Completá las cuatro (si no hay, poné 0).'}</span>
          </div>
        )}
      </form>
    </div>
  )
}
