import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader, ConfirmDialog, EmptyState, Segmented, Modal, Field } from '../components/ui/Primitives.jsx'
import { IconCheck, IconX, IconPhone, IconRefresh, IconTrash, IconShip, IconDownload, IconAlert, IconUpload } from '../components/ui/Icons.jsx'
import { esPdf, subirComprobante } from '../lib/comprobantes.js'
import { bajarPdf, llamarCorreo } from '../lib/correo.js'
import { PUNTOS_RETIRO, HORARIOS_RETIRO } from '../lib/entrega.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { ORIGENES, origenDe } from '../lib/rinde.js'
import { fmtARS, fmtNum } from '../utils/format.js'
import { conLetraLightburn } from '../lib/letrasLaser.js'

// Pedidos que entran por la tienda (sanzo-web). Los pagados con Mercado Pago se pasan solos a
// ventas; los "a coordinar" (envío a cotizar, transferencia…) se confirman acá a mano.
const ESTADOS = {
  pendiente_pago: { label: 'Esperando pago', bg: '#f3e6cf', color: '#9a7327' },
  transferencia: { label: 'Esperando transferencia', bg: '#f3e6cf', color: '#9a7327' },
  a_coordinar: { label: 'A coordinar', bg: 'var(--beige-light)', color: 'var(--caramel-dark)' },
  pagado: { label: 'Pagado', bg: 'var(--green-soft)', color: 'var(--green)' },
  rechazado: { label: 'Pago rechazado', bg: '#f0c8bc', color: '#B5533C' },
  revisar: { label: 'Revisar monto', bg: '#f0c8bc', color: '#B5533C' },
  cancelado: { label: 'Cancelado', bg: 'var(--beige-soft)', color: 'var(--muted)' },
}

const COMPROBANTE_RECIBIDO = { label: 'Comprobante recibido', bg: '#dbe8f3', color: '#2f5d86' }

// Sin pagar: se quedó antes de pagar, el pago no pasó, o eligió transferencia y no subió el comprobante.
const estaSinPagar = (o) =>
  !o.aplicado && (o.estado === 'pendiente_pago' || o.estado === 'rechazado' || (o.estado === 'transferencia' && !(Array.isArray(o.comprobantes) && o.comprobantes.length)))
const DIAS_INSISTIR = 2
const diasDesde = (iso) => Math.floor((Date.now() - Date.parse(iso)) / 86400000)
// Le escribimos hace 2 días o más, sigue sin pagar y todavía no le insistimos.
const paraInsistir = (o) => estaSinPagar(o) && !!o.escritoAt && !o.recordadoAt && diasDesde(o.escritoAt) >= DIAS_INSISTIR

/** Segundo mensaje, para el que no contestó o no terminó de pagar. */
function mensajeInsistir(o, c) {
  const nombre = String(c.nombre || '').trim().split(/\s+/)[0]
  return `¡Hola${nombre ? ` ${nombre}` : ''}! Te escribimos de nuevo de Sanzo 🐾. Quedó pendiente el pago ${queCompro(o)}. ¿Querés que te ayudemos a terminarlo? Cualquier duda, contanos.`
}

const cerrado = (o) => o.aplicado || o.estado === 'cancelado' || o.estado === 'rechazado'

const fmtCuando = (iso) =>
  iso ? new Date(iso).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'

/** Mensaje para coordinar el retiro en persona. */
function mensajeRetiro(o, c) {
  const nombre = String(c.nombre || '').trim().split(/\s+/)[0]
  const lugar = PUNTOS_RETIRO[c.puntoRetiro] || 'Av. Scalabrini Ortiz 2083 o Moldes 1375'
  return `¡Hola${nombre ? ` ${nombre}` : ''}! Te escribimos de Sanzo por tu pedido ${o.numero || o.id}. Lo podés retirar en ${lugar}, ${HORARIOS_RETIRO}. ¿Qué día y horario te queda mejor?`
}

/** Qué compró, para el mensaje: "del Kit Completo (talle S)" o, si son varias cosas, "de tu compra: Kit…, Moño y Chapita". */
function queCompro(o) {
  const items = o.items || []
  const nombre = (it) => {
    // Para el cliente alcanza con qué es y qué dice: sin letra, tamaño ni otros detalles técnicos.
    const partes = String(it.opcion || '').split(' · ').map((x) => x.trim()).filter((x) => x && !/^(letra|tamaño|fuente)\b/i.test(x))
    const texto = partes.join(' · ')
    const opcion = texto ? ` (${texto.charAt(0).toLowerCase()}${texto.slice(1)})` : ''
    const cant = Number(it.cantidad) > 1 ? `${it.cantidad} × ` : ''
    return `${cant}${it.nombre}${opcion}`
  }
  if (items.length === 1 && Number(items[0].cantidad) === 1) return `del ${nombre(items[0])}`
  if (items.length === 0) return `de tu compra`
  const lista = items.map(nombre)
  const juntos = lista.length > 1 ? `${lista.slice(0, -1).join(', ')} y ${lista[lista.length - 1]}` : lista[0]
  return `de tu compra: ${juntos}`
}

/** Se quedó antes de pagar (o el pago no pasó): mensaje para preguntarle qué pasó. El link de pago va aparte (se copia del Hub cuando contesta). */
function mensajeSinPagar(o, c) {
  const nombre = String(c.nombre || '').trim().split(/\s+/)[0]
  const hola = `¡Hola${nombre ? ` ${nombre}` : ''}! ¿Cómo estás? Te escribimos de Sanzo 🐾.`
  const situacion =
    o.estado === 'rechazado'
      ? `Nuestro equipo detectó que el pago ${queCompro(o)} no se pudo completar.`
      : `Nuestro equipo detectó que te quedó pendiente el pago ${queCompro(o)}.`
  const ayuda = '¿Te surgió alguna duda con el talle, el envío o el pago? Contanos y lo resolvemos.'
  return `${hola} ${situacion} ${ayuda}`
}

/** Texto con botón para copiarlo (el mensaje entero, por si WhatsApp lo abre mal). */
function Copiable({ titulo, texto, boton }) {
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      window.prompt(`${titulo}:`, texto)
    }
  }
  const estilo = { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
  return (
    <div className="row" style={{ gap: 8, alignItems: 'center', padding: '10px 12px', borderRadius: 10, background: 'var(--beige-soft)' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="small strong">{titulo}</div>
        <span className="small muted" style={estilo}>{texto}</span>
      </div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={copiar}>
        {copiado ? <><IconCheck /> Copiado</> : boton}
      </button>
    </div>
  )
}

/**
 * Cómo queda el personalizado: la vista previa de la web (parche con su forma, color, medida, letra y nombre,
 * en el lugar que eligió), embebida. La página avisa su alto con postMessage para que no quede con scroll.
 */
function VistaParche({ url }) {
  const [alto, setAlto] = useState(420)
  useEffect(() => {
    const oir = (e) => {
      if (e.data?.sanzoVista && e.data.url === url && e.data.alto > 0) setAlto(e.data.alto)
    }
    window.addEventListener('message', oir)
    return () => window.removeEventListener('message', oir)
  }, [url])
  return (
    <div style={{ marginTop: 8, maxWidth: 520 }}>
      <div className="muted small" style={{ marginBottom: 4 }}>Cómo queda (lo que vio al pedir)</div>
      <iframe
        src={url}
        title="Vista del personalizado"
        loading="lazy"
        style={{ display: 'block', width: '100%', height: alto, border: '1px solid rgba(0,0,0,.08)', borderRadius: 8, background: '#f4ede3' }}
      />
      <a href={url} target="_blank" rel="noreferrer" className="small" style={{ textDecoration: 'underline', display: 'inline-block', marginTop: 4 }}>
        Abrir en grande
      </a>
    </div>
  )
}

export default function PedidosWeb() {
  const { state, confirmWebOrder, setWebOrderStatus, removeItem, removeSale, notify } = useApp()
  // Las ventas de Mercado Libre se ven en su pestaña; acá solo si quedaron para revisar.
  const orders = useMemo(() => state.webOrders.filter((o) => o.canal !== 'mercadolibre' || !o.aplicado), [state.webOrders])
  const [seg, setSeg] = useState('open')
  const [confirming, setConfirming] = useState(null)
  const [canceling, setCanceling] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [enviando, setEnviando] = useState(null)

  // Ventas que salieron de este pedido (las crea la base con webOrderId al confirmarlo).
  const ventasDe = (o) => state.sales.filter((s) => s.webOrderId === o.id)

  // Para pedidos de prueba o cargados por error: borra el pedido y sus ventas, y devuelve el stock.
  const borrar = (o) => {
    const ventas = ventasDe(o)
    for (const s of ventas) removeSale(s.id, { restoreStock: true })
    removeItem('webOrders', o.id)
    notify(ventas.length ? `Pedido borrado, con sus ${ventas.length} ventas. Stock devuelto.` : 'Pedido borrado')
  }

  const sorted = useMemo(() => [...orders].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')), [orders])
  // Para atender: abiertos a los que todavía no les escribimos. Les escribimos: no pagaron (todavía).
  // Convencimos: les escribimos y terminaron pagando (ya están en Ventas con los demás).
  const escritoSinCompra = (o) => o.escritoAt && !o.aplicado && o.estado !== 'cancelado'
  const convencido = (o) => o.escritoAt && o.aplicado
  const FILTROS = {
    open: (o) => !cerrado(o) && !o.escritoAt,
    escritos: escritoSinCompra,
    convencidos: convencido,
    done: (o) => o.aplicado,
    all: () => true,
  }
  // Siempre el más reciente arriba (Santino, 2026-12-13: en «Les escribimos» el orden quedaba raro). Los que hay
  // que volver a escribir se marcan en su tarjeta, sin cambiar el orden.
  const filtered = sorted.filter(FILTROS[seg] || FILTROS.all)
  const insistir = orders.filter((o) => escritoSinCompra(o) && paraInsistir(o)).length

  // El mes va con la hora de acá (en UTC, lo del último día a la noche caía en el mes siguiente).
  const mesDe = (fecha) => (fecha ? new Date(fecha).toLocaleDateString('en-CA').slice(0, 7) : '')
  const mes = mesDe(new Date())
  const delMes = orders.filter((o) => mesDe(o.createdAt) === mes)
  // Solo cuenta lo que sigue en Ventas: si se borraron sus ventas (repetido, devuelto), no se vendió.
  const vendidosMes = delMes.filter((o) => o.aplicado && ventasDe(o).length > 0)
  const vendidoMes = vendidosMes.reduce((a, o) => a + (Number(o.total) || 0), 0)
  const abiertos = orders.filter(FILTROS.open).length
  const escritos = orders.filter(escritoSinCompra)
  const convencidos = orders.filter(convencido)
  const recuperado = convencidos.reduce((a, o) => a + (Number(o.total) || 0), 0)
  // "¿Cómo nos conociste?" del checkout, de los que compraron en los últimos 30 días (la pregunta está desde el 2/12).
  const hace30 = new Date(Date.now() - 30 * 86400000).toISOString()
  const compraron30 = state.webOrders.filter((o) => o.aplicado && o.canal !== 'mercadolibre' && (o.createdAt || '') >= hace30)
  const porOrigen = ORIGENES.map((x) => ({ ...x, n: compraron30.filter((o) => o.cliente?.comoNosConociste === x.valor).length })).filter((x) => x.n)
  const sinRespuesta = compraron30.filter((o) => !origenDe(o.cliente?.comoNosConociste)).length

  return (
    <div>
      <PageHeader
        eyebrow="Tienda online"
        title="Pedidos web"
        subtitle="Lo que entra por sanzo-web. Si pagan con Mercado Pago se pasa solo a Ventas (descuenta stock y suma a la ganancia); los que se coordinan por mensaje los confirmás acá."
      />

      <div className="grid grid-4 mb-16 ventas-stats">
        <Stat label="Vendido por la web este mes" value={fmtARS(vendidoMes)} sub={`${fmtNum(vendidosMes.length)} de ${fmtNum(delMes.length)} pedidos pagaron · incluye envíos`} tone="pos" />
        <Stat label="Para atender" value={fmtNum(abiertos)} sub={abiertos ? 'Sin pagar o a coordinar: escribiles' : 'Todo al día'} tone={abiertos ? 'warn' : ''} onClick={() => setSeg('open')} />
        <Stat label="Les escribimos" value={fmtNum(escritos.length)} sub={insistir ? `${insistir} para volver a escribirles` : 'Todavía no compraron'} tone={insistir ? 'warn' : ''} onClick={() => setSeg('escritos')} />
        <Stat label="Convencimos" value={fmtNum(convencidos.length)} sub={convencidos.length ? `${fmtARS(recuperado)} recuperados` : 'Les escribimos y pagaron'} tone={convencidos.length ? 'pos' : ''} onClick={() => setSeg('convencidos')} />
      </div>

      <div className="card conocieron mb-16" title="Lo que eligen en «¿Cómo nos conociste?» al comprar en la web">
        <span className="conocieron-titulo">
          <span className="kpi-label">Cómo nos conocieron</span>
          <span className="muted small"> · los que compraron en los últimos 30 días</span>
        </span>
        {porOrigen.map((x) => (
          <span key={x.valor} className="origen-chip" style={{ '--origen': x.color }}>
            {x.emoji} {x.texto} <b>{x.n}</b>
          </span>
        ))}
        {sinRespuesta > 0 && (
          <span className="origen-chip sin">
            Sin responder <b>{sinRespuesta}</b>
          </span>
        )}
      </div>

      <div className="card">
        <div className="toolbar">
          <Segmented
            value={seg}
            onChange={setSeg}
            options={[
              { value: 'open', label: `Para atender${abiertos ? ` (${abiertos})` : ''}` },
              { value: 'escritos', label: `Les escribimos${escritos.length ? ` (${escritos.length})` : ''}` },
              { value: 'convencidos', label: 'Convencimos' },
              { value: 'done', label: 'En ventas' },
              { value: 'all', label: 'Todos' },
            ]}
          />
        </div>

        {orders.length === 0 ? (
          <EmptyState title="Todavía no entraron pedidos" text="Cuando alguien compre en la web, aparece acá al instante." />
        ) : filtered.length === 0 ? (
          <EmptyState
            compact
            title="Nada por acá"
            text={
              seg === 'open'
                ? 'No hay pedidos pendientes. Todo al día.'
                : seg === 'escritos'
                ? 'Cuando le escribas a alguien que no pagó (botón verde de WhatsApp), queda acá hasta que pague.'
                : seg === 'convencidos'
                ? 'Acá aparecen los que pagaron después de que les escribimos.'
                : 'Probá con otro filtro.'
            }
          />
        ) : (
          <div className="grid grid-2" style={{ marginTop: 14, alignItems: 'start' }}>
            {filtered.map((o) => (
              <OrderCard key={o.id} order={o} onConfirm={() => setConfirming(o)} onCancel={() => setCanceling(o)} onReopen={() => setWebOrderStatus(o.id, 'a_coordinar')} onDelete={() => setDeleting(o)} onGenerarEnvio={() => setEnviando(o)} />
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!confirming}
        onClose={() => setConfirming(null)}
        onConfirm={() => confirmWebOrder(confirming.id)}
        title={`¿Confirmar el pedido ${confirming?.numero || ''}?`}
        message="Se cargan las ventas (canal Tienda online), se descuenta el stock y suma a la ganancia. Hacelo cuando ya cobraste."
        confirmLabel="Sí, ya cobramos"
        danger={false}
      />
      <ConfirmDialog
        open={!!canceling}
        onClose={() => setCanceling(null)}
        onConfirm={() => setWebOrderStatus(canceling.id, 'cancelado')}
        title={`¿Cancelar el pedido ${canceling?.numero || ''}?`}
        message={
          canceling?.aplicado
            ? `Ya estaba pagado y pasado a Ventas: se borran sus ${ventasDe(canceling).length} venta${ventasDe(canceling).length === 1 ? '' : 's'} y vuelve el stock. La plata de Mercado Pago o transferencia no se devuelve sola: hacelo vos aparte.`
            : 'No toca ventas ni stock. Lo podés reactivar después.'
        }
        confirmLabel="Sí, cancelar"
      />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => borrar(deleting)}
        title={`¿Borrar el pedido ${deleting?.numero || ''}?`}
        message={
          deleting && ventasDe(deleting).length
            ? `Se borra el pedido y sus ${ventasDe(deleting).length} ventas, y vuelve el stock. Para pedidos de prueba o cargados por error. La plata de Mercado Pago no se devuelve sola: eso se hace en MP.`
            : 'Se borra el pedido. No tiene ventas cargadas.'
        }
      />
      {enviando && <GenerarEnvio key={enviando.id} order={enviando} onClose={() => setEnviando(null)} />}
    </div>
  )
}

/** Envío por Correo Argentino del pedido: número de seguimiento, etiqueta y anular; o el botón para generarlo. */
function EnvioCorreo({ order: o, onGenerar }) {
  const { notify } = useApp()
  const [ocupado, setOcupado] = useState('')
  const envio = o.envioCorreo && !o.envioCorreo.anulado ? o.envioCorreo : null

  const etiqueta = async () => {
    setOcupado('etiqueta')
    try {
      const r = await llamarCorreo('etiqueta', { pedidoId: o.id })
      bajarPdf(r.archivo, r.nombre)
    } catch (e) {
      notify(e.message, 'error')
    } finally {
      setOcupado('')
    }
  }

  const anular = async () => {
    if (!window.confirm(`¿Anular el envío ${envio.tracking}? Solo se puede si todavía no lo despachaste.`)) return
    setOcupado('anular')
    try {
      await llamarCorreo('anular', { pedidoId: o.id })
      notify('Envío anulado. Lo podés generar de nuevo.')
    } catch (e) {
      notify(e.message, 'error')
    } finally {
      setOcupado('')
    }
  }

  return (
    <div className="card beige" style={{ padding: 12 }}>
      {envio ? (
        <div className="row between" style={{ gap: 8 }}>
          <div className="small">
            <div className="strong">Correo Argentino{envio.test ? ' · prueba' : ''}</div>
            <div className="muted">
              Seguimiento <span className="tabular">{envio.tracking}</span>
            </div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-ghost btn-sm" onClick={anular} disabled={!!ocupado}>
              <IconX /> {ocupado === 'anular' ? 'Anulando…' : 'Anular'}
            </button>
            <button className="btn btn-primary btn-sm" onClick={etiqueta} disabled={!!ocupado}>
              <IconDownload /> {ocupado === 'etiqueta' ? 'Bajando…' : 'Etiqueta'}
            </button>
          </div>
        </div>
      ) : (
        <div className="row between" style={{ gap: 8 }}>
          <span className="small muted">{o.envioCorreo?.anulado ? `Envío ${o.envioCorreo.tracking} anulado.` : 'Todavía sin envío.'}</span>
          <button className="btn btn-ghost btn-sm" onClick={onGenerar}>
            <IconShip /> Generar envío
          </button>
        </div>
      )}
    </div>
  )
}

/** Ventana para dar de alta el envío en Correo Argentino: medidas del paquete y, si retira, la sucursal. */
function GenerarEnvio({ order: o, onClose }) {
  const { state, notify } = useApp()
  const c = o.cliente || {}
  const porSucursal = c.entrega === 'sucursal'
  const [paquete, setPaquete] = useState(() => ({ alto: '', ancho: '', largo: '', peso: '', ...(state.settings.correo?.paquete || {}) }))
  const [sucursales, setSucursales] = useState(null) // null = cargando
  const [agencyId, setAgencyId] = useState('')
  const [error, setError] = useState('')
  const [creando, setCreando] = useState(false)

  // Si retira en sucursal, traemos las de su provincia (primero las de su localidad).
  useEffect(() => {
    if (!porSucursal) return
    llamarCorreo('sucursales', { provincia: c.provincia })
      .then((r) => {
        const loc = String(c.localidad || '').toLowerCase()
        const lista = [...r.sucursales].sort((a, b) => Number(b.localidad.toLowerCase() === loc) - Number(a.localidad.toLowerCase() === loc) || a.localidad.localeCompare(b.localidad))
        setSucursales(lista)
      })
      .catch((e) => {
        setSucursales([])
        setError(e.message)
      })
  }, [porSucursal, c.provincia, c.localidad])

  const crear = async () => {
    setError('')
    setCreando(true)
    try {
      const r = await llamarCorreo('crear', { pedidoId: o.id, paquete, agencyId: porSucursal ? agencyId : undefined })
      notify(`Envío creado: ${r.envio.tracking}. Ya podés bajar la etiqueta.`)
      onClose()
    } catch (e) {
      setError(e.message)
    } finally {
      setCreando(false)
    }
  }

  const p = (k) => ({ value: paquete[k], onChange: (e) => setPaquete({ ...paquete, [k]: e.target.value }), type: 'number', inputMode: 'numeric', min: 0, className: 'input' })

  return (
    <Modal open onClose={onClose} title={`Envío del pedido ${o.numero}`} subtitle="Se da de alta en Correo Argentino con los datos del cliente. Después bajás la etiqueta y lo despachás.">
      <div className="stack" style={{ gap: 14 }}>
        <div className="small">
          <div className="strong">{c.nombre}</div>
          <div className="muted">
            {porSucursal ? 'Retira en sucursal' : [`${c.calle || ''} ${c.altura || ''}`.trim(), c.pisoDepto].filter(Boolean).join(', ')} ·{' '}
            {[c.localidad, c.provincia, c.codigoPostal].filter(Boolean).join(' · ')}
          </div>
        </div>

        {porSucursal && (
          <Field label="Sucursal donde retira" full>
            {sucursales === null ? (
              <p className="muted small">Cargando sucursales…</p>
            ) : (
              <select className="select" value={agencyId} onChange={(e) => setAgencyId(e.target.value)}>
                <option value="">Elegí la sucursal</option>
                {sucursales.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.localidad} · {s.nombre} · {s.direccion}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}

        <div className="form-grid">
          <Field label="Alto (cm)">
            <input {...p('alto')} />
          </Field>
          <Field label="Ancho (cm)">
            <input {...p('ancho')} />
          </Field>
          <Field label="Largo (cm)">
            <input {...p('largo')} />
          </Field>
          <Field label="Peso (gramos)">
            <input {...p('peso')} />
          </Field>
        </div>

        {error && (
          <div className="banner warn">
            <IconAlert />
            <span>{error}</span>
          </div>
        )}

        <div className="form-actions">
          <button className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={crear} disabled={creando || (porSucursal && !agencyId)}>
            <IconShip /> {creando ? 'Creando…' : 'Crear envío'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function Stat({ label, value, sub, tone = '', onClick }) {
  return (
    <div className={`card ${onClick ? 'hoverable' : ''}`} style={{ padding: '16px 18px', cursor: onClick ? 'pointer' : undefined }} onClick={onClick}>
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value sm ${tone}`} style={{ marginTop: 6 }}>
        {value}
      </div>
      {sub && <div className="kpi-foot">{sub}</div>}
    </div>
  )
}

function OrderCard({ order: o, onConfirm, onCancel, onReopen, onDelete, onGenerarEnvio }) {
  const c = o.cliente || {}
  const comprobantes = Array.isArray(o.comprobantes) ? o.comprobantes : []
  // Transferencia con comprobante subido: se destaca para revisarlo y confirmar.
  const est = o.estado === 'transferencia' && !o.aplicado && comprobantes.length ? COMPROBANTE_RECIBIDO : ESTADOS[o.estado] || ESTADOS.a_coordinar
  // Si retira en persona, el chat se abre con el mensaje para coordinar el día y la hora.
  const retira = c.entrega === 'retiro' && o.estado !== 'cancelado' && o.estado !== 'rechazado'
  // Se quedó antes de pagar, el pago no pasó, o eligió transferencia y todavía no subió el comprobante:
  // recuadro para escribirle con el mensaje ya armado. Si ya subió comprobante, no le preguntamos si no pagó.
  const sinPagar = estaSinPagar(o)
  const insistir = paraInsistir(o)
  // Sin pagar: el chat se abre vacío (WhatsApp rompe el 🐾 si va en el link) y el mensaje se copia para pegarlo.
  const wa = linkWhatsapp(c.celular, sinPagar ? undefined : c.entrega === 'retiro' ? mensajeRetiro(o, c) : undefined)
  const { updateItem } = useApp()
  const [abierto, setAbierto] = useState(false)
  const pago = infoPago(o, comprobantes)
  const copiarInsistencia = () => {
    try { navigator.clipboard?.writeText(mensajeInsistir(o, c)) } catch { /* sin portapapeles */ }
    updateItem('webOrders', o.id, { recordadoAt: new Date().toISOString() })
  }
  // Al abrir el chat queda anotado que le escribimos: pasa a «Les escribimos» y, si paga, a «Convencimos».
  const copiarMensaje = () => {
    try { navigator.clipboard?.writeText(mensajeSinPagar(o, c)) } catch { /* sin portapapeles: queda el botón Copiar mensaje */ }
    if (!o.escritoAt) updateItem('webOrders', o.id, { escritoAt: new Date().toISOString() })
  }
  const entrega = c.entrega === 'retiro' ? 'Retira en persona' : c.entrega === 'sucursal' ? 'Retira en sucursal de Correo' : 'Envío a domicilio'
  const donde =
    c.entrega === 'retiro'
      ? PUNTOS_RETIRO[c.puntoRetiro] || 'Falta elegir el punto'
      : c.entrega === 'sucursal'
      ? c.sucursalNombre
        ? `Sucursal ${c.sucursalNombre} · ${c.sucursalDireccion || ''}`
        : ''
      : [`${c.calle || ''} ${c.altura || ''}`.trim(), c.pisoDepto].filter(Boolean).join(', ')
  const lugar = [c.localidad, c.provincia, c.codigoPostal && `CP ${String(c.codigoPostal).toUpperCase()}`].filter(Boolean).join(' · ')

  return (
    <div className="card hoverable pw-card">
      <div className="pw-fila">
        <div className="pw-nombre">{c.nombre || o.numero}</div>
        <div className="serif pw-total">
          {fmtARS(o.total)}
          {o.envioACotizar && <span className="muted small"> + envío</span>}
        </div>
      </div>
      <div className="pw-fila" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
        <span className="pw-pago" style={{ '--pago': pago.color }}>
          {pago.emoji} <b>{pago.nombre}</b> <span className={pago.tono || ''}>· {pago.estado}</span>
        </span>
        <span className="muted small">{entrega} · {fmtCuando(o.createdAt)}</span>
      </div>
      <div className="small">
        {resumenItems(o.items).map((linea) => (
          <div key={linea}>{linea}</div>
        ))}
      </div>
      {c.notas && <p className="muted small">“{c.notas}”</p>}
      {insistir && <div className="pw-insistir">⏰ Le escribiste hace {diasDesde(o.escritoAt)} días y no pagó</div>}
      {sinPagar && o.recordadoAt && <div className="muted small">Ya le insististe {diasDesde(o.recordadoAt) < 1 ? 'hoy' : `hace ${diasDesde(o.recordadoAt)} ${diasDesde(o.recordadoAt) === 1 ? 'día' : 'días'}`}</div>}
      <div className="pw-fila pw-acciones">
        {wa && (
          <a className="pw-wa" href={wa} target="_blank" rel="noreferrer" onClick={insistir ? copiarInsistencia : sinPagar ? copiarMensaje : undefined} title={sinPagar ? 'Se copia el mensaje: pegalo en el chat con Ctrl+V' : undefined}>
            <IconPhone /> {insistir ? 'Mandar segundo mensaje' : sinPagar ? (o.escritoAt ? 'Escribirle de nuevo' : 'Escribile') : retira ? 'Coordinar retiro' : 'WhatsApp'}
          </a>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>
          {abierto ? 'Cerrar ▴' : 'Ver detalle ▾'}
        </button>
        <span style={{ flex: 1 }} />
        {!o.aplicado && o.estado !== 'cancelado' && (
          <button className="btn btn-primary btn-sm" onClick={onConfirm}>
            <IconCheck /> Confirmar venta
          </button>
        )}
      </div>

      {abierto && (
        <div className="pw-detalle-abierto">
      <div className="row between" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <strong>{o.numero}</strong>
          <span className="status" style={{ background: est.bg, color: est.color }}>
            {est.label}
          </span>
          {origenDe(c.comoNosConociste) && (
            <span className="origen-chip" style={{ '--origen': origenDe(c.comoNosConociste).color }} title="Cómo nos conoció (lo eligió en el checkout)">
              {origenDe(c.comoNosConociste).emoji} {origenDe(c.comoNosConociste).texto}
            </span>
          )}
        </div>
        <button className="btn btn-icon" onClick={onDelete} aria-label="Borrar pedido" title="Borrar pedido">
          <IconTrash />
        </button>
      </div>
      {o.aplicado && o.pago && (
        <div className="muted small">{o.pago.manual ? `Confirmado a mano${o.pago.por ? ` por ${o.pago.por}` : ''}` : `Mercado Pago${o.pago.medio ? ` · ${o.pago.medio}` : ''}`}</div>
      )}

      <div className="pw-datos">
        <div>
          <div className="pw-rotulo">Cliente</div>
          <div className="strong">{c.nombre}</div>
          <div className="muted small">{[c.celular, c.dni && `DNI ${c.dni}`].filter(Boolean).join(' · ')}</div>
          {c.email && <div className="muted small pw-corta" title={c.email}>{c.email}</div>}
        </div>
        <div>
          <div className="pw-rotulo">Entrega</div>
          <div className="strong">{entrega}</div>
          {donde && <div className="small">{donde}</div>}
          {lugar && <div className="muted small">{lugar}</div>}
          {c.referencia && <div className="muted small">Ref.: {c.referencia}</div>}
        </div>
      </div>

      <div>
        {(o.items || []).map((it, i) => (
          <div className="stat-line" key={i}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="strong">{it.cantidad} × {it.nombre}</span>
              {(it.opcion || it.personalizacion) && (
                <span className="pw-detalles">
                  {[conLetraLightburn(it.opcion), it.personalizacion && `Personalizado: ${conLetraLightburn(it.personalizacion)}`]
                    .filter(Boolean)
                    .join(' · ')
                    .split(' · ')
                    .map((d, j) => (
                      <span className="pw-detalle" key={j}>{d}</span>
                    ))}
                </span>
              )}
              {/* Dónde va el parche en cada pieza (lo eligió arrastrándolo en la web). La foto va entera,
                  sin recortar, así se ve en qué parte de la pieza cae el punto. */}
              {it.vista ? (
                <VistaParche url={it.vista} />
              ) : it.ubicacion?.length > 0 && (
                <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                  {it.ubicacion.map((u) => (
                    <div key={u.pieza} className="small">
                      <div className="muted" style={{ marginBottom: 4 }}>Dónde va el parche · {u.pieza}</div>
                      <div style={{ position: 'relative', width: '100%', maxWidth: 480, background: '#f4ede3', borderRadius: 8, border: '1px solid rgba(0,0,0,.08)', padding: 8 }}>
                        <div style={{ position: 'relative' }}>
                          <img src={u.foto} alt={u.pieza} style={{ display: 'block', width: '100%', height: 'auto' }} />
                          <span style={{ position: 'absolute', left: `${u.x}%`, top: `${u.y}%`, width: 44, height: 44, marginLeft: -22, marginTop: -22, borderRadius: 99, border: '3px solid #c0392b', pointerEvents: 'none' }} />
                          <span style={{ position: 'absolute', left: `${u.x}%`, top: `${u.y}%`, width: 12, height: 12, marginLeft: -6, marginTop: -6, borderRadius: 99, background: '#c0392b', boxShadow: '0 0 0 2px #fff', pointerEvents: 'none' }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {/* Imágenes que subió para grabar (una por pieza si eligió diseños distintos): tocándola se abre la original. */}
              {(it.imagenes || (it.imagen ? [{ pieza: '', url: it.imagen }] : [])).map((m, j) =>
                m.url ? (
                  <a key={j} href={m.url} target="_blank" rel="noreferrer" className="small" style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                    <img src={m.url} alt="Imagen para grabar" style={{ width: 56, height: 56, objectFit: 'contain', borderRadius: 6, background: '#f4ede3', border: '1px solid rgba(0,0,0,.08)' }} />
                    <span style={{ textDecoration: 'underline' }}>Ver / descargar imagen para grabar{m.pieza ? ` (${m.pieza})` : ''}</span>
                  </a>
                ) : (
                  <div key={j} className="small" style={{ marginTop: 4, color: '#a0522d' }}>Falta la imagen{m.pieza ? ` (${m.pieza})` : ''}: la manda por WhatsApp</div>
                ),
              )}
            </span>
            <span className="v">{fmtARS(it.subtotal)}</span>
          </div>
        ))}
        {Number(o.ahorro) > 0 && (
          <div className="stat-line">
            <span className="muted">Promo</span>
            <span className="v">− {fmtARS(o.ahorro)}</span>
          </div>
        )}
        <div className="stat-line">
          <span className="muted">Envío</span>
          <span className="v">{o.envio}</span>
        </div>
        {Number(o.descuentoTransferencia) > 0 && (
          <div className="stat-line">
            <span className="muted">Descuento por transferencia</span>
            <span className="v">− {fmtARS(o.descuentoTransferencia)}</span>
          </div>
        )}
      </div>

      {o.medioPago === 'transferencia' && <ComprobantesTransferencia order={o} comprobantes={comprobantes} />}

      {/* "Generar envío" sacado (Santino, 2026-11-29: no aporta nada). Si un pedido ya tiene envío generado, se sigue viendo el seguimiento y la etiqueta. */}
      {o.estado !== 'cancelado' && o.estado !== 'rechazado' && c.entrega !== 'retiro' && o.envioCorreo?.tracking && !o.envioCorreo?.anulado && <EnvioCorreo order={o} onGenerar={onGenerarEnvio} />}

      {sinPagar && <Copiable titulo="Mensaje" texto={mensajeSinPagar(o, c)} boton="Copiar mensaje" />}
      {sinPagar && String(o.linkPago || '').startsWith('https://') && <Copiable titulo="Link de pago" texto={o.linkPago} boton="Copiar link" />}

      <div className="row" style={{ justifyContent: 'flex-end', gap: 6 }}>
        {!o.aplicado && o.estado === 'cancelado' ? (
          <button className="btn btn-ghost btn-sm" onClick={onReopen}>
            <IconRefresh /> Reactivar
          </button>
        ) : (
          // Aunque ya esté en Ventas hay que poder anularlo (ej. se devolvió la plata).
          <button className="btn btn-ghost btn-sm" onClick={onCancel} title={o.aplicado ? 'Borra sus ventas, devuelve el stock y lo marca como cancelado' : undefined}>
            <IconX /> Cancelar pedido
          </button>
        )}
      </div>
        </div>
      )}
    </div>
  )
}

/** Cómo paga y en qué quedó, en pocas palabras. */
function infoPago(o, comprobantes) {
  const medio =
    o.medioPago === 'transferencia'
      ? { nombre: 'Transferencia', emoji: '🏦', color: '#4a86c5' }
      : o.medioPago === 'efectivo'
      ? { nombre: 'Efectivo', emoji: '💵', color: '#3f9d63' }
      : o.pagoOnline || o.pago?.medio
      ? { nombre: 'Mercado Pago', emoji: '💳', color: '#009ee3' }
      : { nombre: 'A coordinar', emoji: '💬', color: '#c98a5e' }
  if (o.aplicado) return { ...medio, estado: 'pagado', tono: 'pos' }
  if (o.estado === 'cancelado') return { ...medio, estado: 'cancelado' }
  if (o.estado === 'revisar') return { ...medio, estado: `cobró ${fmtARS(o.pago?.monto)}, no coincide`, tono: 'neg' }
  if (o.estado === 'rechazado') return { ...medio, estado: 'el pago no pasó', tono: 'neg' }
  if (o.medioPago === 'transferencia') return { ...medio, estado: comprobantes.length ? 'mandó comprobante: revisalo' : 'todavía no llegó' }
  if (o.medioPago === 'efectivo') return { ...medio, estado: 'cobrale al retirar' }
  return { ...medio, estado: o.pagoOnline ? 'no pagó' : 'arreglar por mensaje' }
}

/** Qué pidió, en una línea: "3 × Chapita personalizada (ROQUE, ÁMBAR, CLEO)". */
function resumenItems(items = []) {
  const grupos = new Map()
  for (const it of items) {
    const g = grupos.get(it.nombre) || { cant: 0, detalles: new Set() }
    g.cant += Number(it.cantidad) || 1
    const partes = String(it.opcion || '').split(' · ')
    // En las chapitas lo que importa es el nombre de la mascota (va después de la forma).
    const detalle = (/chapita/i.test(it.nombre) ? partes[1] : partes[0])?.trim()
    if (detalle) g.detalles.add(detalle)
    grupos.set(it.nombre, g)
  }
  return [...grupos].map(([nombre, g]) => `${g.cant} × ${nombre}${g.detalles.size ? ` (${[...g.detalles].join(', ')})` : ''}`)
}

/** Comprobantes de la transferencia: los que subió el cliente en la web (o nosotros, si lo mandó por WhatsApp). */
function ComprobantesTransferencia({ order: o, comprobantes }) {
  const { updateItem, currentUser, notify } = useApp()
  const [subiendo, setSubiendo] = useState(false)
  const subir = async (file) => {
    if (!file) return
    setSubiendo(true)
    try {
      const nuevo = await subirComprobante(file, o.numero || o.id, currentUser)
      updateItem('webOrders', o.id, (prev) => ({ comprobantes: [...(Array.isArray(prev.comprobantes) ? prev.comprobantes : []), nuevo] }))
      notify('Comprobante guardado en el pedido')
    } catch (e) {
      notify('No se pudo subir el comprobante: ' + (e?.message || e), 'error')
    } finally {
      setSubiendo(false)
    }
  }
  return (
    <div className="comprobantes">
      <div className="row between" style={{ alignItems: 'center', gap: 8 }}>
        <div className="small strong">Comprobante de transferencia</div>
        <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer', opacity: subiendo ? 0.6 : 1 }} title="Si te lo mandó por WhatsApp, subilo acá para tenerlo en el pedido">
          <IconUpload /> {subiendo ? 'Subiendo…' : comprobantes.length ? 'Sumar otro' : 'Subir'}
          <input type="file" accept="image/*,application/pdf" style={{ display: 'none' }} disabled={subiendo} onChange={(e) => { subir(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      </div>
      {comprobantes.length === 0 ? (
        <div className="muted small" style={{ marginTop: 4 }}>Todavía no lo subió. Lo puede subir desde la web después de pagar.</div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
          {comprobantes.map((cp, i) => (
            <a key={cp.url || i} href={cp.url} target="_blank" rel="noreferrer" className="comprobante-item">
              {esPdf(cp) ? (
                <span className="comprobante-pdf">PDF</span>
              ) : (
                <img src={cp.url} alt={`Comprobante ${i + 1}`} />
              )}
              <span className="small">
                <span style={{ textDecoration: 'underline' }}>Ver comprobante{comprobantes.length > 1 ? ` ${i + 1}` : ''}</span>
                <span className="muted" style={{ display: 'block' }}>{fmtCuando(cp.subidoAt)}{cp.por ? ` · subido por ${cp.por}` : ' · lo subió el cliente'}</span>
              </span>
            </a>
          ))}
        </div>
      )}
      {comprobantes.length > 0 && !o.aplicado && (
        <div className="muted small" style={{ marginTop: 8 }}>
          Fijate que el monto sea {fmtARS(o.total)} y que la plata ya esté en la cuenta. Después tocá Confirmar venta.
        </div>
      )}
    </div>
  )
}
