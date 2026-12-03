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
  // Solo cobros de ventas: sin transferencias que entran ni plata que movemos nosotros.
  const cobros = (d?.pagos || []).filter((p) => !p.tipo || p.tipo === 'regular_payment')
  const pendientes = cobros.filter((p) => !p.liberado && p.liberaEl)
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
  // Últimos cobros, como "Últimas actividades" de Mercado Pago.
  const ultimos = [...cobros].filter((p) => p.monto > 0).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 5)
  const horaODia = (iso) => (String(iso).slice(0, 10) === hoy ? new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : fmtDate(String(iso).slice(0, 10)).slice(0, 5))
  const liberado7 = cobros.filter((p) => p.liberado && p.liberaEl && p.liberaEl.slice(0, 10) >= addDays(hoy, -6)).reduce((a, p) => a + p.neto, 0)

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
              {dias.map((x) => (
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
          {ultimos.length > 0 && (
            <div className="mp-actividades">
              <div className="row between" style={{ marginBottom: 6 }}>
                <span className="kpi-label">Últimas actividades</span>
                <a className="small" href="https://www.mercadopago.com.ar/activities" target="_blank" rel="noreferrer">Ver todas ↗</a>
              </div>
              {ultimos.map((p) => (
                <a key={p.id} className="mp-act" href="https://www.mercadopago.com.ar/activities" title="Abre la actividad de Mercado Pago (buscá la operación por su número)" target="_blank" rel="noreferrer">
                  <span className="mp-act-cuando">{horaODia(p.fecha)}</span>
                  <span className="mp-act-icono" aria-hidden="true">🛍</span>
                  <span className="mp-act-texto">
                    <b>{/^SZ-/.test(p.pedido) ? `Venta web · ${p.pedido}` : /^\d+$/.test(p.pedido) ? 'Venta en Mercado Libre' : 'Venta'}</b>
                    <span className="muted small">{p.detalle || 'Cobro'}</span>
                  </span>
                  <span className="mp-act-op muted small">Operación {p.id}</span>
                  <span className="mp-act-estado">✓ Aprobado</span>
                  <b className="pos mp-act-monto">+{fmtARS(p.monto)}</b>
                </a>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
