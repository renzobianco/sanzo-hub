import { useEffect, useMemo, useState } from 'react'
import { fmtARS, fmtDate, fmtNum, fmtDecimal, todayISO, addDays } from '../utils/format.js'
import { useApp } from '../context/AppContext.jsx'
import { saleTotal, expenseARS } from '../utils/calc.js'
import { isPaid, isAdOrder } from '../lib/rinde.js'
import { nombreProducto } from '../lib/nombreProducto.js'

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
// De dónde vino la venta, para el circulito de cada movimiento (pedido de Santino).
const ORIGEN_MOV = {
  ad: { icono: '📣', texto: 'Vino por un anuncio', clase: 'ad' },
  ml: { icono: '🟡', texto: 'Mercado Libre', clase: 'ml' },
  organico: { icono: '🌱', texto: 'Orgánico (Instagram, TikTok, recomendación…)', clase: 'organico' },
  gasto: { icono: '🧾', texto: 'Gasto', clase: 'gasto' },
  mp: { icono: '💳', texto: 'Cobro de Mercado Pago sin pedido en el búnker', clase: 'mp' },
}
const DETALLE_ORGANICO = { instagram: 'Instagram', tiktok: 'TikTok', recomendacion: 'Recomendación', otro: 'Otro' }
function origenVenta(origen, sinEtiquetaEsAd) {
  // Sin dato: como en el semáforo de Ads, mientras lo orgánico sea poco se cuenta como anuncio (settings.adsSinEtiqueta).
  if (!origen) return sinEtiquetaEsAd ? ['ad', 'sin etiqueta: se cuenta como anuncio'] : ['organico', 'sin dato']
  if (origen === 'anuncio') return ['ad', '']
  if (origen === 'mercadolibre') return ['ml', '']
  return ['organico', DETALLE_ORGANICO[origen] || '']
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
  const { state, updateSettings } = useApp()
  // Saldo: Mercado Pago no le da el saldo exacto a esta clave. Se estima desde el último saldo real que cargó
  // un socio (settings.mpSaldoManual = { monto, fecha }) + lo que se liberó después − lo que pagamos con la cuenta.
  const ancla = state.settings?.mpSaldoManual || null
  const [cargando, setCargando] = useState(false)
  const [valor, setValor] = useState('')
  const estimado = useMemo(() => {
    if (!ancla || !d || d.error) return null
    const t0 = Date.parse(ancla.fecha)
    const ahora = Date.now()
    const liberados = cobros.filter((p) => p.liberaEl && Date.parse(p.liberaEl) > t0 && Date.parse(p.liberaEl) <= ahora)
    const entro = liberados.reduce((a, p) => a + p.neto, 0)
    const salio = (d.egresos || []).filter((e) => Date.parse(e.fecha) > t0).reduce((a, e) => a + e.monto, 0)
    return { monto: Number(ancla.monto) + entro - salio, entro, salio, n: liberados.length }
  }, [ancla, d]) // eslint-disable-line react-hooks/exhaustive-deps
  const guardarSaldo = () => {
    const n = Number(String(valor).replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, ''))
    if (!Number.isFinite(n) || valor === '') return
    updateSettings({ mpSaldoManual: { monto: n, fecha: new Date().toISOString() } })
    setCargando(false)
    setValor('')
  }
  const movimientos = useMemo(() => {
    const { sales = [], expenses = [], products = [], webOrders = [], settings = {} } = state
    const sinEtiquetaEsAd = (settings.adsSinEtiqueta || 'anuncios') === 'anuncios'
    const origenPorPedido = new Map(sales.filter((x) => x.webOrderId && x.origen).map((x) => [x.webOrderId, x.origen]))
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
      const [origen, origenDet] = ml ? ['ml', ''] : isAdOrder(o) ? ['ad', o.meta?.utm?.utm_content || ''] : origenVenta(origenPorPedido.get(o.id) || c.comoNosConociste || '', sinEtiquetaEsAd)
      out.push({
        id: `o${o.id}`,
        cuando: o.pago?.fecha || mp?.fecha || o.createdAt,
        origen,
        origenDet,
        quien: [c.nombre, c.apellido].filter(Boolean).join(' ') || 'Cliente web',
        que: queCompro(o.items) || 'Compra',
        donde: ml ? 'Mercado Libre' : `Web · ${o.numero || ''}`,
        medio,
        monto: Number(o.total) || Number(o.pago?.monto) || mp?.monto || 0,
      })
    }
    const nombre = (id) => nombreProducto(products, id, 'Producto')
    for (const sv of sales) {
      if (sv.webOrderId || sv.channel === 'Mercado Libre') continue
      out.push({
        id: `s${sv.id}`,
        cuando: sv.createdAt && sv.createdAt.slice(0, 10) === sv.date ? sv.createdAt : `${sv.date}T12:00:00`,
        // Venta cargada a mano sin origen: no vino por la web, así que no se la cuenta como anuncio.
        origen: sv.origen ? origenVenta(sv.origen)[0] : 'organico',
        origenDet: sv.origen ? origenVenta(sv.origen)[1] : 'venta a mano sin origen',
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
        origen: 'gasto',
        quien: e.category || 'Gasto',
        que: e.description || e.category || 'Gasto',
        donde: 'Gasto',
        medio: e.currency === 'USD' ? `USD ${fmtDecimal(e.amount)}` : '',
        monto: -expenseARS(e, settings.exchangeRate),
      })
    }
    for (const p of cobros) {
      if (usados.has(String(p.id)) || !(p.monto > 0)) continue
      out.push({ id: `p${p.id}`, cuando: p.fecha, origen: 'mp', quien: 'Cobro en Mercado Pago', que: p.detalle || `Operación ${p.id}`, donde: p.pedido ? `Ref. ${p.pedido}` : 'Sin pedido en el búnker', medio: medioLegible(p.medio), monto: p.monto })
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
          Falta conectar Mercado Pago al búnker: en Vercel, proyecto <b>sanzo-hub</b> → Settings → Environment Variables, agregá <b>MP_ACCESS_TOKEN</b> con la misma clave que tiene el proyecto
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
            {(d.saldo?.disponible === null || d.saldo?.disponible === undefined) && (
              <div>
                <span className="kpi-label" title="Mercado Pago no deja leer el saldo exacto. Se calcula desde el último saldo real que cargaste + lo que se liberó después − lo que se pagó con la cuenta. Las transferencias que hagas a tu banco no se ven: si sacaste plata, corregilo.">
                  Disponible (estimado)
                </span>
                {cargando ? (
                  <span className="row" style={{ gap: 6 }}>
                    <input className="input" style={{ maxWidth: 140 }} autoFocus inputMode="decimal" placeholder="Saldo real" value={valor} onChange={(e) => setValor(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && guardarSaldo()} />
                    <button className="btn btn-sm" onClick={guardarSaldo}>Guardar</button>
                  </span>
                ) : estimado ? (
                  <>
                    <b className="pos">≈ {fmtARS(estimado.monto)}</b>
                    <span className="muted small">
                      Saldo real {fmtARS(ancla.monto, { compact: true })} el {fmtDate(ancla.fecha.slice(0, 10)).slice(0, 5)}
                      {estimado.entro ? ` + ${fmtARS(estimado.entro, { compact: true })} liberado` : ''}
                      {estimado.salio ? ` − ${fmtARS(estimado.salio, { compact: true })} pagado` : ''} ·{' '}
                      <a href="#" onClick={(e) => { e.preventDefault(); setCargando(true) }}>corregir</a>
                    </span>
                  </>
                ) : (
                  <span className="small">
                    <a href="#" onClick={(e) => { e.preventDefault(); setCargando(true) }}>Cargá el saldo que ves en MP</a>
                    <span className="muted" style={{ display: 'block' }}>Una vez: después se actualiza solo</span>
                  </span>
                )}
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
              <span className={`mp-origen ${ORIGEN_MOV[x.origen].clase}`} title={`${ORIGEN_MOV[x.origen].texto}${x.origenDet ? ` · ${x.origenDet}` : ''}`}>
                <span aria-hidden="true">{ORIGEN_MOV[x.origen].icono}</span>
                <span className="mp-origen-txt">{x.origen === 'ad' ? 'Ad' : x.origen === 'ml' ? 'ML' : x.origen === 'organico' ? 'Orgánico' : x.origen === 'gasto' ? 'Gasto' : 'MP'}</span>
              </span>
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
