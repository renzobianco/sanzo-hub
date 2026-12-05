// Ads: lo que dice Meta vs lo que vendimos de verdad, por campaña (idea de Escalafy, código propio).
// Real = pedidos web PAGADOS que llegaron con el link del anuncio (utm), en el mismo período.
import { useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { fmtARS, fmtNum, fmtDecimal } from '../utils/format.js'
import { summarize } from '../lib/meta.js'
import { isAdOrder, isPaid, arDay } from '../lib/rinde.js'

export default function MetaVsReal({ data }) {
  const { state } = useApp()
  const filas = useMemo(() => {
    if (!data?.byAd) return []
    const camp = new Map()
    const fila = (id, name) => {
      if (!camp.has(id)) camp.set(id, { id, name, spend: 0, metaN: 0, metaARS: 0, realN: 0, realARS: 0 })
      return camp.get(id)
    }
    const adsetCamp = new Map()
    for (const r of data.byAd) {
      const s = summarize(r)
      const f = fila(r.campaign_id, r.campaign_name)
      f.spend += s.spend
      f.metaN += s.purchases
      f.metaARS += s.revenue
      if (r.adset_id) adsetCamp.set(r.adset_id, r.campaign_id)
    }
    const fecha = new Map()
    for (const s of state.sales || []) if (s.webOrderId && !fecha.has(s.webOrderId)) fecha.set(s.webOrderId, s.date)
    for (const o of state.webOrders || []) {
      if (!isAdOrder(o) || !isPaid(o)) continue
      const d = fecha.get(o.id) || arDay(o.createdAt)
      if (!d || d < data.range.since || d > data.range.until) continue
      const u = o.meta?.utm || {}
      const cid = adsetCamp.get(u.utm_term) || (camp.has(u.utm_id) ? u.utm_id : null) || [...camp.values()].find((c) => u.utm_campaign && c.name?.toLowerCase().includes(String(u.utm_campaign).toLowerCase()))?.id
      const f = cid ? camp.get(cid) : fila('_sin', 'Sin campaña reconocida')
      f.realN += 1
      f.realARS += Number(o.total) || 0
    }
    return [...camp.values()].filter((f) => f.spend > 0 || f.realN > 0).sort((a, b) => b.spend - a.spend)
  }, [data, state.webOrders, state.sales])
  if (!filas.length) return null
  const roas = (v, g) => (g ? fmtDecimal(v / g, 2) : '—')
  const t = filas.reduce((a, f) => ({ spend: a.spend + f.spend, metaN: a.metaN + f.metaN, metaARS: a.metaARS + f.metaARS, realN: a.realN + f.realN, realARS: a.realARS + f.realARS }), { spend: 0, metaN: 0, metaARS: 0, realN: 0, realARS: 0 })
  const dif = (f) => {
    const d = f.realN - f.metaN
    if (!d) return <span className="muted">igual</span>
    return <span className={d > 0 ? 'pos' : 'neg'}>{d > 0 ? `+${d} que Meta no vio` : `${-d} que Meta contó de más`}</span>
  }
  return (
    <div className="card mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">Meta vs lo que vendimos de verdad</div>
          <div className="card-sub">Por campaña. "Real" = pedidos web pagados que entraron con el link del anuncio. Si Meta cuenta menos, el píxel se está perdiendo ventas; si cuenta más, se las atribuye de más.</div>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Campaña</th>
              <th className="num">Gasto</th>
              <th className="num">Meta: ventas</th>
              <th className="num">Meta: facturado</th>
              <th className="num">Meta: ROAS</th>
              <th className="num">Real: ventas</th>
              <th className="num">Real: facturado</th>
              <th className="num">Real: ROAS</th>
              <th>Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => (
              <tr key={f.id}>
                <td className="strong">{f.name}</td>
                <td className="num">{fmtARS(f.spend)}</td>
                <td className="num">{fmtNum(f.metaN)}</td>
                <td className="num">{fmtARS(f.metaARS)}</td>
                <td className="num">{roas(f.metaARS, f.spend)}</td>
                <td className="num strong">{fmtNum(f.realN)}</td>
                <td className="num strong">{fmtARS(f.realARS)}</td>
                <td className="num strong">{roas(f.realARS, f.spend)}</td>
                <td className="small">{dif(f)}</td>
              </tr>
            ))}
            <tr className="lineas-total">
              <td>Total</td>
              <td className="num">{fmtARS(t.spend)}</td>
              <td className="num">{fmtNum(t.metaN)}</td>
              <td className="num">{fmtARS(t.metaARS)}</td>
              <td className="num">{roas(t.metaARS, t.spend)}</td>
              <td className="num">{fmtNum(t.realN)}</td>
              <td className="num">{fmtARS(t.realARS)}</td>
              <td className="num">{roas(t.realARS, t.spend)}</td>
              <td className="small">{dif(t)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
