// Ads: lo que dice Meta vs lo que vendimos de verdad, por campaña (idea de Escalafy, código propio).
// Real = pedidos web PAGADOS que llegaron con el link del anuncio (utm), en el mismo período.
import { useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { fmtARS, fmtNum, fmtDecimal } from '../utils/format.js'
import { summarize } from '../lib/meta.js'
import { isAdOrder, isPaid, arDay } from '../lib/rinde.js'

export default function MetaVsReal({ data }) {
  const { state } = useApp()
  const sinLink = useMemo(() => ({ n: 0, ars: 0 }), [data, state.webOrders, state.sales])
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
    sinLink.n = 0
    sinLink.ars = 0
    for (const o of state.webOrders || []) {
      if (!isPaid(o)) continue
      const d = fecha.get(o.id) || arDay(o.createdAt)
      if (!d || d < data.range.since || d > data.range.until) continue
      if (o.canal === 'mercadolibre') continue
      if (!isAdOrder(o)) {
        sinLink.n += 1
        sinLink.ars += Number(o.total) || 0
        continue
      }
      const u = o.meta?.utm || {}
      const cid = adsetCamp.get(u.utm_term) || (camp.has(u.utm_id) ? u.utm_id : null) || [...camp.values()].find((c) => u.utm_campaign && c.name?.toLowerCase().includes(String(u.utm_campaign).toLowerCase()))?.id
      const f = cid ? camp.get(cid) : fila('_sin', 'Sin campaña reconocida')
      f.realN += 1
      f.realARS += Number(o.total) || 0
    }
    return [...camp.values()].filter((f) => f.spend > 0 || f.realN > 0).sort((a, b) => b.spend - a.spend)
  }, [data, state.webOrders, state.sales, sinLink])
  if (!filas.length) return null
  const roas = (v, g) => (g ? fmtDecimal(v / g, 1) : '—')
  const plata = (v) => fmtARS(Math.round(v)).replace(/,00$/, '')
  const t = filas.reduce((a, f) => ({ spend: a.spend + f.spend, metaN: a.metaN + f.metaN, metaARS: a.metaARS + f.metaARS, realN: a.realN + f.realN, realARS: a.realARS + f.realARS }), { spend: 0, metaN: 0, metaARS: 0, realN: 0, realARS: 0 })
  const dif = (f) => {
    const d = f.realN - f.metaN
    if (!d) return <span className="muted">igual</span>
    return d > 0 ? <span className="pos">{`+${d} que Meta no vio`}</span> : <span className="muted">{`Meta cuenta ${-d} de más`}</span>
  }
  const Fila = ({ f, nombre, cls = '' }) => (
    <tr className={cls}>
      <td className={cls ? '' : 'strong'}>{nombre}</td>
      <td className="num">{plata(f.spend)}</td>
      <td className="num">
        <b>{fmtNum(f.realN)}</b> <span className="muted small">· Meta {fmtNum(f.metaN)}</span>
      </td>
      <td className="num">
        <b>{plata(f.realARS)}</b>
      </td>
      <td className="num">
        <b>{roas(f.realARS, f.spend)}</b> <span className="muted small">· Meta {roas(f.metaARS, f.spend)}</span>
      </td>
      <td className="small">{dif(f)}</td>
    </tr>
  )
  return (
    <div className="card beige mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">Meta vs lo que vendimos de verdad</div>
          <div className="card-sub">El número grande es lo real (pedidos web pagados con el link del anuncio); al lado, en gris, lo que dice Meta.</div>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Campaña</th>
              <th className="num">Gasto</th>
              <th className="num">Ventas</th>
              <th className="num">Facturado</th>
              <th className="num">ROAS</th>
              <th>Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => <Fila key={f.id} f={f} nombre={f.name} />)}
            {sinLink.n > 0 && (
              <tr>
                <td className="muted" title="Pagaron en la web pero no entraron con el link del anuncio (bio, DM, guardaron la página...). Muchas igual vieron el anuncio antes.">Ventas web sin el link</td>
                <td />
                <td className="num">{fmtNum(sinLink.n)}</td>
                <td className="num">{plata(sinLink.ars)}</td>
                <td colSpan={2} className="small muted">Meta puede contar algunas de estas</td>
              </tr>
            )}
            <Fila f={t} nombre="Total" cls="lineas-total" />
          </tbody>
        </table>
      </div>
    </div>
  )
}
