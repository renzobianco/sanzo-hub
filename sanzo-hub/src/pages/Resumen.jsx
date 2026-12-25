// Sanzo madre (Santino, 2026-12-24): cómo vienen Pets y Grabados, uno al lado del otro, y qué se publica en cada cuenta.
import { useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader } from '../components/ui/Primitives.jsx'
import { AvisoPausa } from '../components/PausaVentas.jsx'
import { RUBROS, deMarca, nombreMarca, rubrosDe, elegirRubro } from '../lib/rubro.js'
import { estaDespachada } from '../lib/entrega.js'
import { purchaseKey, saleRevenue } from '../utils/calc.js'
import { todayISO, addDays, fmtARS, fmtDate, fmtMonthLong } from '../utils/format.js'

const compras = (ventas) => new Set(ventas.map((s) => (s.webOrderId ? `o:${s.webOrderId}` : purchaseKey(s)))).size

export default function Resumen({ navigate }) {
  const { state } = useApp()
  const hoy = todayISO()
  const mes = hoy.slice(0, 7)

  const marcas = useMemo(
    () =>
      ['pets', 'grabados'].map((id) => {
        const suyas = state.sales.filter((s) => rubrosDe([s])[id])
        const delMes = suyas.filter((s) => s.date?.startsWith(mes) && s.date <= hoy)
        const porHacer = suyas.filter((s) => !estaDespachada(s))
        return { id, vendido: delMes.reduce((a, s) => a + saleRevenue(s), 0), compras: compras(delMes), hoy: compras(delMes.filter((s) => s.date === hoy)), porHacer: compras(porHacer) }
      }),
    [state.sales, mes, hoy],
  )

  const cuentas = useMemo(
    () =>
      RUBROS.map((r) => ({
        id: r.id,
        sigue: deMarca(state.contentPosts, r.id)
          .filter((p) => p.date >= hoy && p.date <= addDays(hoy, 14) && p.status !== 'Publicado')
          .sort((a, b) => `${a.date}${a.time || ''}`.localeCompare(`${b.date}${b.time || ''}`))
          .slice(0, 4),
      })),
    [state.contentPosts, hoy],
  )

  const ir = (marca, seccion) => {
    navigate(seccion)
    elegirRubro(marca)
  }

  return (
    <div>
      <PageHeader title="Sanzo madre" subtitle={`Todas las marcas juntas · ${fmtMonthLong(mes)}`} />
      <AvisoPausa navigate={navigate} />

      <div className="resumen-marcas mt-16">
        {marcas.map((m) => (
          <div key={m.id} className="card">
            <div className="card-head">
              <div className="card-title">{nombreMarca(m.id)}</div>
              <button className="btn btn-ghost btn-sm" onClick={() => ir(m.id, 'ventas')}>
                Ver ventas
              </button>
            </div>
            <div className="resumen-num">{fmtARS(m.vendido)}</div>
            <p className="small muted">
              {m.compras} {m.compras === 1 ? 'compra' : 'compras'} este mes · {m.hoy} hoy
            </p>
            <p className="small mt-8">{m.porHacer ? `${m.porHacer} ${m.porHacer === 1 ? 'pedido' : 'pedidos'} por despachar` : 'Nada por despachar'}</p>
          </div>
        ))}
      </div>

      <div className="card mt-24">
        <div className="card-head">
          <div>
            <div className="card-title">Lo que se publica</div>
            <div className="card-sub">Los próximos 14 días en cada cuenta</div>
          </div>
        </div>
        <div className="stack" style={{ gap: 18 }}>
          {cuentas.map((c) => (
            <div key={c.id}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <b>{nombreMarca(c.id)}</b>
                <button className="btn btn-ghost btn-sm" onClick={() => ir(c.id, 'calendario')}>
                  Abrir calendario
                </button>
              </div>
              {c.sigue.length ? (
                <ul className="stack mt-8" style={{ gap: 6, listStyle: 'none', padding: 0, margin: 0 }}>
                  {c.sigue.map((p) => (
                    <li key={p.id} className="small">
                      <b>
                        {fmtDate(p.date).slice(0, 5)} {p.time || ''}
                      </b>{' '}
                      {p.title || 'Sin título'} <span className="muted">· {p.format} · {p.status}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="small muted">Nada cargado todavía.</p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
