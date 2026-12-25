// Pausa de ventas: el aviso del Inicio y las fechas en Ajustes. La cuenta está en lib/pausa.js.
import { useApp } from '../context/AppContext.jsx'
import { pausasDe, pausaDe, periodoPrevio } from '../lib/pausa.js'
import { todayISO, addDays, fmtDate } from '../utils/format.js'

const corta = (iso) => fmtDate(iso).slice(0, 5)

/** En el Inicio: durante la pausa, y la primera semana después de volver. */
export function AvisoPausa({ navigate }) {
  const { state, updateSettings, notify } = useApp()
  const hoy = todayISO()
  const pausas = pausasDe(state.settings)
  const ahora = pausaDe(hoy, pausas)
  const vuelta = ahora ? null : pausas.find((p) => p.hasta && hoy > p.hasta && hoy <= addDays(p.hasta, 7))
  const p = ahora || vuelta || pausas.find((x) => x.desde === addDays(hoy, 1))
  if (!p) return null
  const ultima = periodoPrevio(addDays(p.desde, -7), addDays(p.desde, -1), []) && { desde: addDays(p.desde, -7), hasta: addDays(p.desde, -1) }
  const volvimos = () => {
    const ayer = addDays(hoy, -1)
    updateSettings({ pausas: pausas.map((x) => (x === ahora ? { ...x, hasta: ayer } : x)).filter((x) => !x.hasta || x.hasta >= x.desde) })
    notify('Listo: desde hoy las métricas cuentan de nuevo')
  }
  return (
    <div className="banner pausa-aviso">
      <span>
        {vuelta ? (
          <>
            <b>Volvieron a vender el {corta(addDays(p.hasta, 1))}.</b> Se compara contra los últimos días que trabajaron, antes del {corta(p.desde)}.
          </>
        ) : (
          <>
            <b>
              Ventas en pausa desde el {corta(p.desde)}
              {p.hasta ? ` hasta el ${corta(p.hasta)}` : ''}.
            </b>{' '}
            Estos días no cuentan para comparar. Al volver, la primera semana se compara contra la última que trabajaron ({corta(ultima.desde)} al {corta(ultima.hasta)}).
          </>
        )}
      </span>
      <span className="spacer" />
      <button className="btn btn-ghost btn-sm" onClick={() => navigate('ajustes')}>
        Cambiar fechas
      </button>
      {ahora && (
        <button className="btn btn-soft btn-sm" onClick={volvimos}>
          Ya volvimos a vender
        </button>
      )}
    </div>
  )
}

/** En Ajustes: las fechas de cada pausa. */
export function PausaAjustes() {
  const { state, updateSettings } = useApp()
  const pausas = pausasDe(state.settings)
  const guardar = (lista) => updateSettings({ pausas: lista })
  const cambiar = (i, patch) => guardar(pausas.map((p, j) => (j === i ? { ...p, ...patch } : p)))
  return (
    <div className="card mb-16">
      <div className="card-head">
        <div>
          <div className="card-title">Pausa de ventas</div>
          <div className="card-sub">Los días que no venden no cuentan para comparar ni cortan las rachas. Los totales no cambian.</div>
        </div>
      </div>
      <div className="stack" style={{ gap: 10 }}>
        {pausas.map((p, i) => (
          <div className="row" key={i} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="small">Del</span>
            <input className="input" style={{ width: 160 }} type="date" aria-label="Primer día sin vender" value={p.desde} max={p.hasta || undefined} onChange={(e) => e.target.value && cambiar(i, { desde: e.target.value })} />
            <span className="small">al</span>
            <input className="input" style={{ width: 160 }} type="date" aria-label="Último día sin vender" value={p.hasta || ''} min={p.desde} onChange={(e) => cambiar(i, { hasta: e.target.value })} />
            {!p.hasta && <span className="small muted">Sin fecha de vuelta todavía</span>}
            <button className="btn btn-ghost btn-sm" onClick={() => guardar(pausas.filter((_, j) => j !== i))}>
              Quitar
            </button>
          </div>
        ))}
        <div>
          <button className="btn btn-soft btn-sm" onClick={() => guardar([...pausas, { desde: todayISO(), hasta: '' }])}>
            Agregar una pausa
          </button>
        </div>
      </div>
    </div>
  )
}
