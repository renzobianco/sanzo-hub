import { useEffect, useState } from 'react'
import { fmtARS, fmtDate, todayISO, addDays } from '../utils/format.js'

/**
 * Bloque del Inicio: plata en Mercado Pago. Saldo disponible, lo que falta liberar y en qué día entra cada parte
 * (la "liquidación" de cada cobro: Mercado Pago la libera unos días después de la venta). Lee /api/mp.
 */
export default function MercadoPagoCard({ tint }) {
  const [d, setD] = useState(null) // null = cargando
  useEffect(() => {
    let cancel = false
    fetch('/api/mp')
      .then((r) => r.json().catch(() => ({ error: `Error ${r.status}` })))
      .then((x) => !cancel && setD(x))
      .catch((e) => !cancel && setD({ error: e.message }))
    return () => {
      cancel = true
    }
  }, [])

  const hoy = todayISO()
  const pendientes = (d?.pagos || []).filter((p) => !p.liberado && p.liberaEl)
  const aLiberar = pendientes.reduce((a, p) => a + p.neto, 0)
  // Agrupado por día de liberación, del más cercano al más lejano.
  const porDia = new Map()
  for (const p of pendientes) {
    const dia = p.liberaEl.slice(0, 10)
    const x = porDia.get(dia) || { dia, neto: 0, n: 0 }
    x.neto += p.neto
    x.n += 1
    porDia.set(dia, x)
  }
  const dias = [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia))
  const cuando = (dia) => (dia === hoy ? 'Hoy' : dia === addDays(hoy, 1) ? 'Mañana' : fmtDate(dia).slice(0, 5))
  const liberado7 = (d?.pagos || []).filter((p) => p.liberado && p.liberaEl && p.liberaEl.slice(0, 10) >= addDays(hoy, -6)).reduce((a, p) => a + p.neto, 0)

  return (
    <div className={`card mt-24 mp-card ${tint.className}`} style={tint.style}>
      <div className="card-head">
        <div>
          <div className="card-title">Mercado Pago</div>
          <div className="card-sub">Saldo y cuándo entra la plata de cada venta (ya sin la comisión)</div>
        </div>
        <a className="btn btn-ghost btn-sm" href="https://www.mercadopago.com.ar/activities" target="_blank" rel="noreferrer">
          Abrir Mercado Pago ↗
        </a>
      </div>

      {d === null ? (
        <p className="muted small">Trayendo los datos de Mercado Pago…</p>
      ) : d.error === 'sin_clave' ? (
        <p className="small">
          Falta conectar Mercado Pago al Hub: en Vercel, proyecto <b>sanzo-hub</b> → Settings → Environment Variables, agregá <b>MP_ACCESS_TOKEN</b> con la misma clave que tiene el proyecto
          sanzo-web, y volvé a publicar.
        </p>
      ) : d.error ? (
        <p className="small neg">No se pudo leer Mercado Pago: {d.error}</p>
      ) : (
        <>
          <div className="mp-numeros">
            {d.saldo?.disponible !== null && d.saldo?.disponible !== undefined && (
              <div>
                <span className="kpi-label">Disponible ahora</span>
                <b className="pos">{fmtARS(d.saldo.disponible)}</b>
              </div>
            )}
            <div>
              <span className="kpi-label">Falta liberar</span>
              <b>{fmtARS(aLiberar)}</b>
              <span className="muted small">
                {pendientes.length} {pendientes.length === 1 ? 'cobro' : 'cobros'}
              </span>
            </div>
            <div>
              <span className="kpi-label">Liberado últimos 7 días</span>
              <b>{fmtARS(liberado7)}</b>
            </div>
          </div>
          {dias.length > 0 ? (
            <div className="mp-liquidaciones">
              <div className="kpi-label" style={{ marginBottom: 6 }}>
                Próximas liquidaciones
              </div>
              {dias.slice(0, 8).map((x) => (
                <div key={x.dia} className="mp-liq">
                  <span className="mp-liq-dia">{cuando(x.dia)}</span>
                  <span className="muted small">
                    {x.n} {x.n === 1 ? 'cobro' : 'cobros'}
                  </span>
                  <b>{fmtARS(x.neto)}</b>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted small">No hay plata pendiente de liberar: todo lo cobrado ya está disponible.</p>
          )}
        </>
      )}
    </div>
  )
}
