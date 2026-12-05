// Ads → Recorrido del cliente: de dónde vino cada compra de la web y cuántas veces entró antes de comprar.
import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { resumenRecorridos, fuenteInfo } from '../lib/recorrido.js'
import { fmtNum, fmtDecimal, fmtDate, todayISO, addDays } from '../utils/format.js'

export function RecorridoLinea({ r }) {
  return (
    <span className="recorrido-linea">
      {r.visitas.map((v, i) => {
        const f = fuenteInfo(v.fuente)
        return (
          <span key={i} className="recorrido-paso" title={`${fmtDate(v.fecha.slice(0, 10))} · ${f.texto}${v.detalle ? ` · ${v.detalle}` : ''}`}>
            {f.emoji} <span className="small">{v.fuente === 'anuncio' && v.detalle ? v.detalle : f.texto.split(' (')[0]}</span>
          </span>
        )
      })}
      <span className="recorrido-paso compra">🛍 compró</span>
    </span>
  )
}

export default function RecorridoCliente() {
  const { state } = useApp()
  const [dias, setDias] = useState(30)
  const desde = addDays(todayISO(), -(dias - 1))
  const res = useMemo(() => resumenRecorridos(state.webOrders, desde), [state.webOrders, desde])
  const barras = (lista) => {
    const max = Math.max(1, ...lista.map((x) => x.n))
    return lista.slice(0, 6).map((x) => {
      const f = fuenteInfo(x.fuente)
      return (
        <div key={x.fuente} className="recorrido-barra">
          <span>{f.emoji} {f.texto}</span>
          <span className="gp-barra"><span style={{ width: `${(x.n / max) * 100}%` }} /></span>
          <b>{fmtNum(x.n)}</b>
        </div>
      )
    })
  }
  return (
    <div className="card mt-24">
      <div className="card-head">
        <div>
          <div className="card-title">Recorrido del cliente</div>
          <div className="card-sub">De dónde vino cada compra de la web y cuántas veces entró antes de comprar. Se anota desde el 5/12/2026: los pedidos de antes no tienen este dato.</div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          {[7, 30, 90].map((d) => (
            <button key={d} type="button" className={`chip-toggle ${dias === d ? 'on' : ''}`} onClick={() => setDias(d)}>{d} días</button>
          ))}
        </div>
      </div>
      {res.conDatos === 0 ? (
        <p className="muted small">Todavía no hay compras con recorrido en estos días ({fmtNum(res.total)} compras web pagadas). Aparece solo con las próximas compras.</p>
      ) : res.conDatos < 5 ? (
        <>
          <p className="muted small">
            Recién empezó a anotarse: {fmtNum(res.conDatos)} de {fmtNum(res.total)} compras web tienen recorrido. Los promedios aparecen cuando haya 5 o más.
          </p>
          {res.ultimos.map(({ o, r }) => (
            <div key={o.id} className="recorrido-fila">
              <span className="small"><b>{o.cliente?.nombre || o.numero}</b> <span className="muted">· {fmtDate(String(o.createdAt).slice(0, 10)).slice(0, 5)} · {r.n} {r.n === 1 ? 'visita' : 'visitas'}{r.dias ? ` en ${r.dias} ${r.dias === 1 ? 'día' : 'días'}` : ''}</span></span>
              <RecorridoLinea r={r} />
            </div>
          ))}
        </>
      ) : (
        <>
          <div className="grid grid-4">
            <div><div className="kpi-label">Compras con recorrido</div><div className="kpi-value sm">{fmtNum(res.conDatos)}</div><div className="kpi-foot">de {fmtNum(res.total)} compras web</div></div>
            <div><div className="kpi-label">Visitas antes de comprar</div><div className="kpi-value sm">{fmtDecimal(res.visitasProm, 1)}</div><div className="kpi-foot">en promedio</div></div>
            <div><div className="kpi-label">Días hasta comprar</div><div className="kpi-value sm">{fmtDecimal(res.diasProm, 1)}</div><div className="kpi-foot">desde la primera vez que entró</div></div>
            <div><div className="kpi-label">Cuándo compran</div>{res.tramos.map((t) => <div key={t.label} className="small">{t.label}: <b>{fmtNum(t.n)}</b></div>)}</div>
          </div>
          <div className="grid grid-2 mt-16">
            <div><div className="kpi-label" style={{ marginBottom: 6 }}>La primera vez llegó por</div>{barras(res.primera)}</div>
            <div><div className="kpi-label" style={{ marginBottom: 6 }}>Y la última, antes de comprar</div>{barras(res.ultima)}</div>
          </div>
          <div className="kpi-label mt-16" style={{ marginBottom: 6 }}>Últimas compras</div>
          {res.ultimos.map(({ o, r }) => (
            <div key={o.id} className="recorrido-fila">
              <span className="small"><b>{o.cliente?.nombre || o.numero}</b> <span className="muted">· {fmtDate(String(o.createdAt).slice(0, 10)).slice(0, 5)} · {r.n} {r.n === 1 ? 'visita' : 'visitas'}{r.dias ? ` en ${r.dias} ${r.dias === 1 ? 'día' : 'días'}` : ''}</span></span>
              <RecorridoLinea r={r} />
            </div>
          ))}
        </>
      )}
    </div>
  )
}
