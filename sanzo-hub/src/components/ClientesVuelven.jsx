// Clientes que vuelven: cohortes por mes de primera compra (idea de Escalafy, código propio).
import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { fmtARS, fmtNum, fmtDecimal, fmtMonth } from '../utils/format.js'
import { cohortes } from '../lib/clientesVuelven.js'
import { fetchMeta } from '../lib/meta.js'

export default function ClientesVuelven() {
  const { state } = useApp()
  const { sales, webOrders } = state
  const [gasto, setGasto] = useState({})
  const [acumulado, setAcumulado] = useState(true)
  useEffect(() => {
    let cancel = false
    fetchMeta('historial')
      .then((d) => {
        const g = {}
        for (const r of d.rows || []) if (r.d) g[r.d.slice(0, 7)] = (g[r.d.slice(0, 7)] || 0) + (Number(r.s) || 0)
        if (!cancel) setGasto(g)
      })
      .catch(() => {})
    return () => {
      cancel = true
    }
  }, [])
  const filas = useMemo(() => cohortes(sales, webOrders || [], gasto), [sales, webOrders, gasto])
  if (!filas.length) return null
  const tot = filas.reduce((a, f) => ({ clientes: a.clientes + f.clientes, volvieron: a.volvieron + f.volvieron }), { clientes: 0, volvieron: 0 })
  const pct = (r) => (r ? `${Math.round(r.pct)}%` : '—')
  const maxMes = Math.max(1, ...filas.flatMap((f) => f.meses.filter((v) => v !== null)))
  return (
    <div className="card mb-16 clientes-vuelven">
      <div className="card-head">
        <div>
          <div className="card-title">Clientes que vuelven</div>
          <div className="card-sub">
            Agrupados por el mes de su primera compra. De {fmtNum(tot.clientes)} clientes, {fmtNum(tot.volvieron)} volvieron a comprar ({tot.clientes ? Math.round((tot.volvieron / tot.clientes) * 100) : 0}%).
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className={`chip-toggle ${acumulado ? 'on' : ''}`} onClick={() => setAcumulado(true)}>Acumulado</button>
          <button type="button" className={`chip-toggle ${!acumulado ? 'on' : ''}`} onClick={() => setAcumulado(false)}>Por mes</button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table cohortes">
          <thead>
            <tr>
              <th>Primera compra</th>
              <th className="num">Clientes</th>
              <th className="num" title="Lo que gastaron en su primera compra">1ª compra</th>
              {[1, 2, 3, 4, 5, 6].map((m) => (
                <th key={m} className="num" title={acumulado ? `Lo que dejó la cohorte hasta el mes ${m}` : `Lo que recompraron en el mes ${m}`}>Mes {m}</th>
              ))}
              <th className="num" title="Lo que dejó cada cliente en promedio, sumando todas sus compras">Por cliente</th>
              <th className="num" title="De los que ya tuvieron 30 / 60 / 90 días, qué % volvió a comprar en ese plazo">Vuelven 30 / 60 / 90 d</th>
              <th className="num" title="Gasto en Meta de ese mes ÷ clientes nuevos de ese mes">Costo por cliente nuevo</th>
              <th className="num" title="Lo que deja un cliente ÷ lo que costó conseguirlo. Más de 1 = se paga solo">LTV / costo</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => {
              let acc = 0
              return (
                <tr key={f.mes}>
                  <td className="strong">{fmtMonth(f.mes)}</td>
                  <td className="num">{fmtNum(f.clientes)}</td>
                  <td className="num">{fmtARS(f.primera)}</td>
                  {[1, 2, 3, 4, 5, 6].map((m) => {
                    const v = f.meses[m]
                    if (v === null) return <td key={m} className="num muted">·</td>
                    acc = (m === 1 ? f.meses[0] : acc) + v
                    const val = acumulado ? acc : v
                    const intensidad = Math.min(1, v / maxMes)
                    return (
                      <td key={m} className="num cohorte-celda" style={v > 0 ? { '--int': intensidad } : undefined}>
                        {v > 0 || acumulado ? fmtARS(val, { compact: true }) : '—'}
                      </td>
                    )
                  })}
                  <td className="num strong">{fmtARS(f.ltv)}</td>
                  <td className="num">
                    {pct(f.recompra[30])} / {pct(f.recompra[60])} / {pct(f.recompra[90])}
                  </td>
                  <td className="num">{f.ncpa === null ? '—' : fmtARS(f.ncpa)}</td>
                  <td className={`num ${f.ltvCac === null ? '' : f.ltvCac >= 1 ? 'pos' : 'neg'}`}>{f.ltvCac === null ? '—' : fmtDecimal(f.ltvCac, 2)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="small muted" style={{ marginTop: 8 }}>
        Se reconoce a la misma persona por celular, mail, @ o nombre. "·" = ese mes todavía no llegó.
      </div>
    </div>
  )
}
