import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader, EmptyState, ConfirmDialog } from '../components/ui/Primitives.jsx'
import { IconRefresh, IconSend, IconCheck, IconEdit, IconTrash } from '../components/ui/Icons.jsx'
import { supabase, STATE_TABLE } from '../lib/supabase.js'
import { fmtARS, fmtNum } from '../utils/format.js'
import { COMBOS, PREFIJO_COMBO, comboDe, lineasCombo } from '../data/combos.js'

// Mercado Libre: las ventas entran solas (sanzo-web /api/ml/aviso → Pedidos web con canal "mercadolibre"
// → ventas con canal "Mercado Libre"). Acá se ve si la cuenta está conectada, se pueden traer a mano las
// ventas que falten y se responden las preguntas de las publicaciones.
const WEB = (import.meta.env.VITE_WEB_URL || 'https://sanzo-web.vercel.app').replace(/\/+$/, '')

const fechaCorta = (iso) =>
  iso ? new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }) : ''

async function pedir(ruta, opciones) {
  const res = await fetch(`${WEB}${ruta}`, opciones)
  const data = await res.json().catch(() => ({}))
  if (!res.ok || data.ok === false) throw new Error(data.error || `Error ${res.status}`)
  return data
}

export default function MercadoLibre() {
  const { state, notify, removeSale, removeItem } = useApp()
  const [editando, setEditando] = useState(null) // venta de ML que se está corrigiendo
  const [borrando, setBorrando] = useState(null)
  const [cuenta, setCuenta] = useState(null) // null cargando | { conectado, usuario, ultimaSincronizacion, error }
  const [trayendo, setTrayendo] = useState(false)
  const [preguntas, setPreguntas] = useState(null)
  const [errorPreg, setErrorPreg] = useState('')

  const cargarCuenta = useCallback(() => {
    pedir('/api/ml/sincronizar?estado=1')
      .then(setCuenta)
      .catch((e) => setCuenta({ conectado: false, error: e.message }))
  }, [])
  const cargarPreguntas = useCallback(() => {
    setErrorPreg('')
    pedir('/api/ml/preguntas')
      .then((d) => setPreguntas(d.preguntas || []))
      .catch((e) => {
        setPreguntas([])
        setErrorPreg(e.message)
      })
  }, [])
  useEffect(() => {
    cargarCuenta()
    cargarPreguntas()
  }, [cargarCuenta, cargarPreguntas])

  const traer = async () => {
    setTrayendo(true)
    try {
      const r = await pedir('/api/ml/sincronizar')
      notify(r.nuevas ? `Listo: entraron ${r.nuevas} ${r.nuevas === 1 ? 'venta nueva' : 'ventas nuevas'} de Mercado Libre` : 'Ya estaban todas las ventas de Mercado Libre')
      cargarCuenta()
    } catch (e) {
      notify(`No se pudo: ${e.message}`, 'error')
    } finally {
      setTrayendo(false)
    }
  }

  const pedidos = useMemo(
    () => (state.webOrders || []).filter((o) => o.canal === 'mercadolibre').sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')),
    [state.webOrders],
  )
  const mes = new Date().toISOString().slice(0, 7)
  const delMes = pedidos.filter((o) => o.aplicado && (o.createdAt || '').startsWith(mes))
  const vendido = delMes.reduce((a, o) => a + (Number(o.total) || 0), 0)
  const cobraML = delMes.reduce((a, o) => a + (Number(o.comisionML) || 0), 0)
  const sinResponder = (preguntas || []).filter((p) => p.estado === 'UNANSWERED')
  const respondidas = (preguntas || []).filter((p) => p.estado !== 'UNANSWERED')

  return (
    <div>
      <PageHeader
        eyebrow="Mercado Libre"
        title="Mercado Libre"
        subtitle="Cada venta de ML entra sola a Ventas (canal Mercado Libre), descuenta el stock y resta lo que se queda ML. Las preguntas se responden desde acá."
      >
        <button className="btn btn-primary" onClick={traer} disabled={trayendo || !cuenta?.conectado}>
          <IconRefresh /> {trayendo ? 'Trayendo…' : 'Traer ventas de ML'}
        </button>
      </PageHeader>

      <div className="card mb-16" style={{ padding: '14px 18px' }}>
        {cuenta === null ? (
          <span className="muted">Mirando la conexión…</span>
        ) : cuenta.conectado ? (
          <span>
            <IconCheck /> Conectado a la cuenta <b>{cuenta.usuario}</b>
            {cuenta.ultimaSincronizacion && <span className="muted"> · última revisión {fechaCorta(cuenta.ultimaSincronizacion)}</span>}
          </span>
        ) : (
          <div className="row between" style={{ gap: 12, flexWrap: 'wrap' }}>
            <span>
              Mercado Libre no está conectado{cuenta.error ? ` (${cuenta.error})` : ''}.
            </span>
            <a className="btn btn-primary btn-sm" href={`${WEB}/api/ml/conectar`} target="_blank" rel="noreferrer">
              Conectar la cuenta de ML
            </a>
          </div>
        )}
      </div>

      <div className="grid grid-3 mb-16">
        <Stat label="Ventas de ML este mes" value={fmtNum(delMes.length)} sub={fmtARS(vendido)} />
        <Stat label="Se queda ML" value={fmtARS(cobraML)} sub="Cargo por vender + envíos que pagamos" />
        <Stat label="Nos queda" value={fmtARS(vendido - cobraML)} sub="Antes de costo y packaging" />
      </div>

      <div className="card mb-16">
        <div className="row between" style={{ marginBottom: 10 }}>
          <h3 className="card-title" style={{ margin: 0 }}>
            Preguntas {sinResponder.length > 0 && `(${sinResponder.length} sin responder)`}
          </h3>
          <button className="btn btn-ghost btn-sm" onClick={cargarPreguntas}>
            <IconRefresh /> Actualizar
          </button>
        </div>
        {preguntas === null ? (
          <span className="muted">Cargando…</span>
        ) : errorPreg ? (
          <span className="muted">No se pudieron traer: {errorPreg}</span>
        ) : sinResponder.length === 0 ? (
          <EmptyState compact title="Nada para responder" text="Cuando alguien pregunte, te llega un aviso al celu y aparece acá." />
        ) : (
          <div style={{ display: 'grid', gap: 12 }}>
            {sinResponder.map((p) => (
              <Pregunta key={p.id} p={p} onRespondida={cargarPreguntas} />
            ))}
          </div>
        )}
        {respondidas.length > 0 && (
          <details style={{ marginTop: 14 }}>
            <summary className="small" style={{ cursor: 'pointer' }}>
              Últimas respondidas
            </summary>
            <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
              {respondidas.map((p) => (
                <div key={p.id} className="small">
                  <div className="muted">
                    {p.publicacion} · {fechaCorta(p.fecha)}
                  </div>
                  <div>“{p.texto}”</div>
                  <div style={{ color: 'var(--caramel-dark)' }}>→ {p.respuesta}</div>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>

      <CargarAMano key={editando?.id || 'nueva'} editando={editando} onTerminar={() => setEditando(null)} />

      <ConfirmDialog
        open={!!borrando}
        onClose={() => setBorrando(null)}
        onConfirm={() => {
          for (const s of state.sales.filter((x) => x.webOrderId === borrando.id)) removeSale(s.id, { restoreStock: true })
          removeItem('webOrders', borrando.id)
          if (editando?.id === borrando.id) setEditando(null)
          notify('Venta de Mercado Libre borrada. El stock volvió.')
        }}
        title="¿Borrar esta venta de Mercado Libre?"
        message={borrando ? `${borrando.cliente?.nombre || ''} · ${fmtARS(borrando.total)}. Se saca de Ventas y el stock vuelve.` : ''}
      />

      <div className="card">
        <h3 className="card-title">Ventas de Mercado Libre</h3>
        {pedidos.length === 0 ? (
          <EmptyState compact title="Todavía no hay" text="Apenas se conecte la cuenta, aparecen las ventas de los últimos 30 días." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Qué compró</th>
                  <th>Quién</th>
                  <th className="num">Cobrado</th>
                  <th className="num">Se queda ML</th>
                  <th className="num">Queda</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {pedidos.map((o) => (
                  <tr key={o.id}>
                    <td>{fechaCorta(o.createdAt)}</td>
                    <td>
                      {(o.items || []).map((it, i) => (
                        <div key={i}>
                          {it.cantidad > 1 ? `${it.cantidad}x ` : ''}
                          {it.nombre}
                          {it.opcion ? <span className="muted"> · {it.opcion}</span> : null}
                          {it.personalizacion ? <span className="muted"> · personalizado</span> : null}
                        </div>
                      ))}
                      {!o.aplicado && <div style={{ color: '#B5533C' }}>No reconocí el producto: cargala a mano en Ventas.</div>}
                    </td>
                    <td>
                      {o.cliente?.nombre}
                      {o.ml?.comprador ? <div className="muted small">{o.ml.comprador}</div> : null}
                    </td>
                    <td className="num">{fmtARS(o.total)}</td>
                    <td className="num">{fmtARS(o.comisionML)}</td>
                    <td className="num">{fmtARS((Number(o.total) || 0) - (Number(o.comisionML) || 0))}</td>
                    <td>
                      <div className="row" style={{ gap: 6, flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                        {o.ml?.link && (
                          <a className="small" href={o.ml.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline', whiteSpace: 'nowrap' }}>
                            Ver en ML
                          </a>
                        )}
                        {(o.ventas || []).length === 1 && (
                          <button className="btn btn-icon" onClick={() => setEditando(o)} aria-label="Editar" title="Editar">
                            <IconEdit />
                          </button>
                        )}
                        <button className="btn btn-icon danger" onClick={() => setBorrando(o)} aria-label="Borrar" title="Borrar">
                          <IconTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function Pregunta({ p, onRespondida }) {
  const { notify } = useApp()
  const [texto, setTexto] = useState('')
  const [mandando, setMandando] = useState(false)

  const responder = async () => {
    const t = texto.trim()
    if (!t) return
    setMandando(true)
    try {
      // La respuesta se guarda en la base y la web la manda a ML desde ahí (no viaja en el pedido).
      const { data, error } = await supabase.from(STATE_TABLE).select('payload').eq('id', 'ml_respuestas').maybeSingle()
      if (error) throw error
      const payload = { ...(data?.payload || {}), [String(p.id)]: { texto: t, at: new Date().toISOString() } }
      const { error: e2 } = await supabase.from(STATE_TABLE).upsert({ id: 'ml_respuestas', payload, updated_at: new Date().toISOString() })
      if (e2) throw e2
      await pedir('/api/ml/responder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: p.id }) })
      notify('Respuesta enviada a Mercado Libre')
      setTexto('')
      onRespondida()
    } catch (e) {
      notify(`No se pudo responder: ${e.message}`, 'error')
    } finally {
      setMandando(false)
    }
  }

  return (
    <div style={{ border: '1px solid var(--line, rgba(0,0,0,.08))', borderRadius: 10, padding: 12 }}>
      <div className="muted small">
        {p.publicacion} · {fechaCorta(p.fecha)}
      </div>
      <div style={{ margin: '4px 0 8px', fontWeight: 500 }}>“{p.texto}”</div>
      <textarea className="input" rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribí la respuesta…" maxLength={2000} />
      <div style={{ marginTop: 8 }}>
        <button className="btn btn-primary btn-sm" onClick={responder} disabled={mandando || !texto.trim()}>
          <IconSend /> {mandando ? 'Mandando…' : 'Responder'}
        </button>
      </div>
    </div>
  )
}

// Plata escrita como acá: "17.999" son diecisiete mil, "5.729,84" y "5729.84" también valen.
function plata(t) {
  let x = String(t ?? '').replace(/[$\s]/g, '')
  if (x.includes(',')) x = x.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, '')
  return Number(x) || 0
}
const escrito = (n) => (n === '' || n == null ? '' : String(n).replace('.', ','))

// Para cargar una venta de ML mientras la cuenta no está conectada. Queda igual que las automáticas
// (pedido ML-<número de venta>), así cuando se conecte no se carga dos veces.
const VACIO = { numero: '', productId: 'portabolsa', qty: 1, precio: '', comision: '', fecha: new Date().toISOString().slice(0, 10), nombre: '', personalizado: false }
// Los datos de una venta ya cargada, para corregirla en el mismo formulario. Manda lo que dice Ventas.
function datosDe(o, sales) {
  const v = sales.find((s) => s.webOrderId === o.id) || o.ventas?.[0] || {}
  return {
    numero: o.id.replace(/^ML-/, ''),
    // Un combo se vuelve a mostrar como combo (sus piezas son varias ventas del mismo pedido).
    productId: o.items?.[0]?.comboId ? PREFIJO_COMBO + o.items[0].comboId : v.productId,
    qty: o.items?.[0]?.comboId ? o.items[0].cantidad || 1 : v.qty || 1,
    precio: escrito(v.unitPrice),
    comision: escrito(o.comisionML),
    fecha: v.date || String(o.createdAt || '').slice(0, 10),
    nombre: v.clientName || o.cliente?.nombre || '',
    personalizado: !!o.items?.[0]?.personalizacion,
  }
}

function CargarAMano({ editando, onTerminar }) {
  const { state, notify, updateItem, updateSale, removeItem, removeSale } = useApp()
  const [abierto, setAbierto] = useState(!!editando)
  const [f, setF] = useState(() => (editando ? datosDe(editando, state.sales) : VACIO))
  const caja = useRef(null)
  useEffect(() => {
    if (editando) caja.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [editando])
  const [guardando, setGuardando] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const productos = state.products || []

  const guardar = async () => {
    const numero = f.numero.replace(/\D/g, '')
    const precio = plata(f.precio)
    const comision = plata(f.comision)
    const qty = Math.max(1, Number(f.qty) || 1)
    if (!numero || !precio) return notify('Falta el número de venta o el precio', 'error')
    const id = `ML-${numero}`
    if (id !== editando?.id && (state.webOrders || []).some((o) => o.id === id)) return notify('Esa venta ya está cargada', 'error')
    const combo = comboDe(f.productId)
    // Un combo son varias ventas: para cambiarlo o pasar a/desde combo, más simple borrarla y cargarla de nuevo.
    if (editando && (combo || editando.items?.[0]?.comboId)) return notify('Para corregir un combo, borrá esta venta y cargala de nuevo', 'error')
    // Corregir sin cambiar el número: se actualiza lo que ya está (el stock se reacomoda solo).
    if (editando && id === editando.id) {
      const nombreProd = productos.find((p) => p.id === f.productId)?.name || f.productId
      const total = precio * qty
      const nombre = f.nombre.trim() || 'Comprador de ML'
      const cambios = { productId: f.productId, qty, unitPrice: precio, clientName: nombre, notes: `Mercado Libre ${numero}${f.personalizado ? ' · Personalizado' : ''}` }
      updateItem('webOrders', id, {
        createdAt: new Date(`${f.fecha}T12:00:00-03:00`).toISOString(),
        cliente: { ...editando.cliente, nombre },
        items: [{ ...editando.items?.[0], nombre: nombreProd, personalizacion: f.personalizado ? editando.items?.[0]?.personalizacion || 'Personalizado (se coordina por mensaje en ML)' : '', cantidad: qty, subtotal: total }],
        subtotal: total,
        total,
        comisionML: comision,
        ml: { ...editando.ml, cargoPorVender: comision, costoEnvio: 0 },
        ventas: [{ ...editando.ventas?.[0], ...cambios }],
      })
      const venta = state.sales.find((s) => s.webOrderId === id)
      if (venta) updateSale(venta.id, { ...cambios, date: f.fecha })
      notify('Venta corregida')
      return onTerminar()
    }
    setGuardando(true)
    try {
      const nombreProd = combo ? combo.nombre : productos.find((p) => p.id === f.productId)?.name || f.productId
      const total = precio * qty
      const nombreCliente = f.nombre.trim() || 'Comprador de ML'
      const notas = `Mercado Libre ${numero}${combo ? ` · ${combo.nombre}` : ''}${f.personalizado ? ' · Personalizado' : ''}`
      const base = { shipping: 0, channel: 'Mercado Libre', payment: 'Mercado Libre', status: 'Pagado', clientName: nombreCliente, clientHandle: '', origen: 'mercadolibre', notes: notas }
      // Un combo (ej. Combo Sol) entra como una venta por pieza, con el precio repartido: descuenta el stock de
      // cada una y, como son del mismo pedido, cuenta como 1 sola venta.
      const ventas = (combo
        ? lineasCombo(combo, { cant: qty, precio, products: productos, compraId: id, base })
        : [{ ...base, productId: f.productId, qty, unitPrice: precio }]
      ).map((v, i) => ({ id: `${id}-${i + 1}`, ...v }))
      const link = `https://www.mercadolibre.com.ar/ventas/${numero}/detalle`
      const payload = {
        numero: id,
        canal: 'mercadolibre',
        createdAt: new Date(`${f.fecha}T12:00:00-03:00`).toISOString(),
        estado: 'a_coordinar',
        medioPago: 'mercadolibre',
        aplicado: false,
        pagoOnline: true,
        cliente: { nombre: nombreCliente, entrega: 'mercadolibre' },
        items: [{ nombre: nombreProd, opcion: combo ? combo.incluye.map((x) => productos.find((p) => p.id === x)?.name || x).join(' + ') : '', ...(combo ? { comboId: combo.id } : {}), personalizacion: f.personalizado ? 'Personalizado (se coordina por mensaje en ML)' : '', cantidad: qty, subtotal: total }],
        subtotal: total,
        ahorro: 0,
        envio: 'Envío por Mercado Libre',
        total,
        comisionML: comision,
        ml: { ordenes: [Number(numero)], comprador: '', cargoPorVender: comision, costoEnvio: 0, link, aMano: true },
        ventas,
      }
      const ahora = new Date().toISOString()
      const { error } = await supabase.from('sanzo_web_orders').insert({ id, payload, updated_at: ahora })
      if (error) throw error
      const { data, error: e2 } = await supabase.rpc('aplicar_pedido_web', { p_id: id, p_pago: { manual: true, medio: 'mercadolibre', monto: total, fecha: ahora } })
      if (e2) throw e2
      if (data !== 'ok') throw new Error(data)
      // La base pone la fecha de hoy: si la venta fue otro día, se corrige.
      const { data: filas } = await supabase.from('sanzo_sales').select('id,payload').in('id', ventas.map((v) => v.id))
      for (const r of filas || []) {
        if (r.payload.date !== f.fecha) await supabase.from('sanzo_sales').update({ payload: { ...r.payload, date: f.fecha }, updated_at: ahora }).eq('id', r.id)
      }
      // Si se corrigió el número de venta, la cargada con el número viejo se borra.
      if (editando) {
        for (const s of state.sales.filter((x) => x.webOrderId === editando.id)) removeSale(s.id, { restoreStock: true })
        removeItem('webOrders', editando.id)
      }
      notify(editando ? 'Venta corregida' : 'Venta de Mercado Libre cargada')
      setF(VACIO)
      setAbierto(false)
      onTerminar()
    } catch (e) {
      notify(`No se pudo cargar: ${e.message}`, 'error')
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="card mb-16" ref={caja}>
      <div className="row between">
        <h3 className="card-title" style={{ margin: 0 }}>{editando ? `Corregir la venta ${editando.id.replace(/^ML-/, '#')}` : 'Cargar una venta de ML a mano'}</h3>
        <button className="btn btn-ghost btn-sm" onClick={() => (editando ? onTerminar() : setAbierto(!abierto))}>
          {editando ? 'Cancelar' : abierto ? 'Cerrar' : 'Abrir'}
        </button>
      </div>
      {abierto && (
        <div style={{ marginTop: 12 }}>
          <p className="small muted" style={{ marginTop: 0 }}>
            Para cuando la cuenta todavía no está conectada. Los datos están en el detalle de la venta en ML (el número sale arriba con #, y lo que se queda ML es el “Cargo por venta”).
          </p>
          <div className="grid grid-3" style={{ gap: 10 }}>
            <label className="small">
              N° de venta
              <input className="input" value={f.numero} onChange={(e) => set('numero', e.target.value)} placeholder="2000016401665837" />
            </label>
            <label className="small">
              Producto
              <select className="select" value={f.productId} onChange={(e) => set('productId', e.target.value)}>
                <optgroup label="Productos">
                  {productos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Combos (cuentan como 1 venta)">
                  {COMBOS.map((c) => (
                    <option key={c.id} value={PREFIJO_COMBO + c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
            <label className="small">
              Cantidad
              <input className="input" type="number" min="1" value={f.qty} onChange={(e) => set('qty', e.target.value)} />
            </label>
            <label className="small">
              {comboDe(f.productId) ? 'Precio del combo (por unidad)' : 'Precio (por unidad)'}
              <input className="input" inputMode="decimal" value={f.precio} onChange={(e) => set('precio', e.target.value)} placeholder="21.999" />
              {f.precio && <span className="muted">= {fmtARS(plata(f.precio))}</span>}
            </label>
            <label className="small">
              Lo que se queda ML (total)
              <input className="input" inputMode="decimal" value={f.comision} onChange={(e) => set('comision', e.target.value)} placeholder="6.449,84" />
              {f.comision && <span className="muted">= {fmtARS(plata(f.comision))}</span>}
            </label>
            <label className="small">
              Fecha
              <input className="input" type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} />
            </label>
            <label className="small">
              Comprador
              <input className="input" value={f.nombre} onChange={(e) => set('nombre', e.target.value)} />
            </label>
            <label className="small" style={{ alignSelf: 'end' }}>
              <input type="checkbox" checked={f.personalizado} onChange={(e) => set('personalizado', e.target.checked)} /> Personalizado
            </label>
          </div>
          <button className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={guardar} disabled={guardando}>
            {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Cargar venta'}
          </button>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub }) {
  return (
    <div className="card" style={{ padding: '16px 18px' }}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value sm" style={{ marginTop: 6 }}>
        {value}
      </div>
      {sub && <div className="kpi-foot">{sub}</div>}
    </div>
  )
}
