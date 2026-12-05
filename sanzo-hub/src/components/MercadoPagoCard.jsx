import { useEffect, useMemo, useState } from 'react'
import { fmtARS, fmtDate, fmtNum, fmtDecimal, todayISO, addDays } from '../utils/format.js'
import { useApp } from '../context/AppContext.jsx'
import { saleTotal, expenseARS } from '../utils/calc.js'
import { isPaid } from '../lib/rinde.js'

// Medio de pago legible a partir del id que da Mercado Pago (payment_method_id).
const MARCAS = { visa: 'Visa', master: 'Mastercard', amex: 'Amex', naranja: 'Naranja', cabal: 'Cabal', maestro: 'Maestro', tarshop: 'Tarjeta Shopping', cencosud: 'Cencosud', argencard: 'Argencard', cmr: 'CMR', diners: 'Diners' }
export function medioLegible(m) {
  const id = String(m || '').toLowerCase()
  if (!id) return ''
  if (id === 'account_money') return 'Dinero en cuenta MP'
  if (id === 'consumer_credits') return 'Cuotas sin tarjeta MP'
  if (id === 'mercadolibre') return 'Mercado Libre'
  if (/transfer|cvu|bank/.test(id)) return 'Transferencia'
  if (/rapipago|pagofacil|ticket/.test(id)) return 'Efectivo (Rapipago / Pago Fácil)'
  const deb = /^deb/.test(id) || id === 'maestro'
  const marca = MARCAS[id.replace(/^deb/, '')] || id
  if (/prepa/.test(id)) return `Prepaga ${marca}`
  return `${deb ? 'Débito' : 'Crédito'} ${marca}`
}
const queCompro = (items) =>
  (items || []).map((it) => `${Number(it.cantidad) > 1 ? `${it.cantidad} × ` : ''}${it.nombre}${it.opcion ? ` (${String(it.opcion).split(' · ')[0]})` : ''}`).join(' + ')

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
  // Últimos movimientos (pedido de Santino): quién, qué compró, cuándo, cuánto y con qué pagó.
  // Pedidos web y de ML pagados + ventas cargadas a mano + gastos + cobros de MP que no son de ningún pedido.
  const { state } = useApp()
  const movimientos = useMemo(() => {
    const { sales = [], expenses = [], products = [], webOrders = [], settings = {} } = state
    const pagosPorId = new Map((d?.pagos || []).map((p) => [String(p.id), p]))
    const usados = new Set()
    const out = []
    for (const o of webOrders) {
      if (!isPaid(o) || o.estado === 'cancelado') continue
      const ids = String(o.pago?.id || '').split(',').filter(Boolean)
      const mp = ids.map((i) => pagosPorId.get(i)).find(Boolean) || (d?.pagos || []).find((p) => p.pedido && p.pedido === o.numero)
      ids.forEach((i) => usados.add(i))
      if (mp) usados.add(String(mp.id))
      const ml = o.canal === 'mercadolibre'
      const transf = o.medioPago === 'transferencia' || o.estado === 'transferencia' || o.pago?.manual
      const medio = ml ? `Mercado Libre${mp?.medio && mp.medio !== 'mercadolibre' ? ` · ${medioLegible(mp.medio)}` : ''}` : transf ? 'Transferencia' : medioLegible(mp?.medio || o.pago?.medio) || 'Mercado Pago'
      const c = o.cliente || {}
      out.push({
        id: `o${o.id}`,
        cuando: o.pago?.fecha || mp?.fecha || o.createdAt,
        icono: ml ? '🟡' : '🛍',
        quien: [c.nombre, c.apellido].filter(Boolean).join(' ') || 'Cliente web',
        que: queCompro(o.items) || 'Compra',
        donde: ml ? 'Mercado Libre' : `Web · ${o.numero || ''}`,
        medio,
        monto: Number(o.total) || Number(o.pago?.monto) || mp?.monto || 0,
      })
    }
    const nombre = (id) => products.find((p) => p.id === id)?.name || 'Producto'
    for (const sv of sales) {
      if (sv.webOrderId || sv.channel === 'Mercado Libre') continue
      out.push({
        id: `s${sv.id}`,
        cuando: sv.createdAt && sv.createdAt.slice(0, 10) === sv.date ? sv.createdAt : `${sv.date}T12:00:00`,
        icono: '🤝',
        quien: sv.clientName || (sv.clientHandle ? `@${String(sv.clientHandle).replace(/^@/, '')}` : 'Sin nombre'),
        que: `${Number(sv.qty) > 1 ? `${fmtNum(sv.qty)} × ` : ''}${nombre(sv.productId)}`,
        donde: sv.channel || 'A mano',
        medio: sv.payment || '',
        monto: saleTotal(sv),
      })
    }
    for (const e of expenses) {
      out.push({
        id: `e${e.id}`,
        cuando: e.createdAt && e.createdAt.slice(0, 10) === e.date ? e.createdAt : `${e.date}T12:00:00`,
        icono: '🧾',
        quien: e.category || 'Gasto',
        que: e.description || e.category || 'Gasto',
        donde: 'Gasto',
        medio: e.currency === 'USD' ? `USD ${fmtDecimal(e.amount)}` : '',
        monto: -expenseARS(e, settings.exchangeRate),
      })
    }
    for (const p of cobros) {
      if (usados.has(String(p.id)) || !(p.monto > 0)) continue
      out.push({ id: `p${p.id}`, cuando: p.fecha, icono: '💳', quien: 'Cobro en Mercado Pago', que: p.detalle || `Operación ${p.id}`, donde: p.pedido ? `Ref. ${p.pedido}` : 'Sin pedido en el Hub', medio: medioLegible(p.medio), monto: p.monto })
    }
    return out.filter((x) => x.cuando).sort((a, b) => String(b.cuando).localeCompare(String(a.cuando))).slice(0, 8)
  }, [state, d]) // eslint-disable-line react-hooks/exhaustive-deps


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
        </>
      )}
      {movimientos.length > 0 && (
        <div className="mp-actividades">
          <div className="row between" style={{ marginBottom: 6 }}>
            <span className="kpi-label">Últimos movimientos</span>
            <a className="small" href="https://www.mercadopago.com.ar/activities" target="_blank" rel="noreferrer">Ver todo en Mercado Pago ↗</a>
          </div>
          {movimientos.map((x) => (
            <div key={x.id} className="mp-mov">
              <span className="mp-act-cuando">
                {fmtDate(String(x.cuando).slice(0, 10)).slice(0, 5)}
                {String(x.cuando).length > 10 && !String(x.cuando).includes('T12:00:00') && <span className="muted small" style={{ display: 'block' }}>{new Date(x.cuando).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}</span>}
              </span>
              <span className="mp-act-icono" aria-hidden="true">{x.icono}</span>
              <span className="mp-act-texto">
                <b>{x.quien}</b>
                <span className="small" title={x.que}>{x.que}</span>
              </span>
              <span className="mp-mov-medio small">
                {x.medio || '—'}
                <span className="muted" style={{ display: 'block' }}>{x.donde}</span>
              </span>
              <b className={`mp-act-monto ${x.monto >= 0 ? 'pos' : 'neg'}`}>{x.monto >= 0 ? '+' : '−'}{fmtARS(Math.abs(x.monto))}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
