import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { Modal, Field, MoneyInput } from './ui/Primitives.jsx'
import { IconEdit } from './ui/Icons.jsx'
import { fmtARS, fmtNum, fmtDate, todayISO, uid } from '../utils/format.js'
import { num, lineOfProduct } from '../utils/calc.js'
import { TIPOS_CHAPITA, sumarCompra } from '../lib/chapitas.js'
import { sonAnillos, sumarAnillos } from '../lib/anillos.js'

// ---------- Compras: mercadería y packaging ----------
// Mercadería (chapitas, correas…): suma el stock del producto y anota el gasto.
// Packaging (anillos, bolsitas…): "compré 100 y pagué $5.000". De ahí sale cuánto cuesta cada uno (promediado
// con lo que quedaba), la compra queda en Gastos y ese costo se le descuenta a la ganancia de cada venta.
// El costo manual de "Neto por combo" (Inicio) queda reemplazado en los productos que tengan compras acá.
// "Kits" se unificó con "Otros productos" el 2026-12-18 (Renzo): la bolsa grande es la misma para
// combos, kits y el resto. Insumos viejos con linea: 'kits' (no debería haber ninguno) siguen
// contando para "resto" en lineOfProduct, pero ya no se pueden crear nuevos con esa etiqueta.
const VAN_EN = [
  { key: 'chapitas', label: 'Chapitas', cada: 'cada chapita' },
  { key: 'resto', label: 'Otros productos (combos, kits y demás)', cada: 'cada producto' },
]
const costoPorVenta = (i) => num(i.costoUnitario) * (num(i.cantidadPorUnidad) || 1)
// Costo de cada uno juntando lo que quedaba (al precio viejo) con lo recién comprado.
const promedio = (insumo, quedaban, cantidad, costoTotal) =>
  num(insumo.costoUnitario) > 0 ? (quedaban * num(insumo.costoUnitario) + costoTotal) / (quedaban + cantidad) : costoTotal / cantidad

/** `nueva`: abre «Anotar compra» (el botón está arriba, en Gastos). `onGasto`: era un gasto común, abre ese formulario. */
export default function InsumosPackaging({ nueva, onCerrarNueva, onGasto }) {
  const { state, updateSettings, updateProduct, addItem, notify } = useApp()
  const insumos = state.settings.insumos || []
  const [insumoElegido, setInsumoElegido] = useState(null) // «Compré más» de un packaging
  const comprando = nueva ? 'nuevo' : insumoElegido // null | 'nuevo' | insumo
  const setComprando = (x) => {
    setInsumoElegido(x)
    if (!x) onCerrarNueva()
  }
  const [editando, setEditando] = useState(null)

  const guardar = (next, ademas = {}) => updateSettings({ insumos: next, ...ademas })

  const comprarMercaderia = ({ productId, cantidad, costoTotal, moneda, porTipo }) => {
    const p = state.products.find((x) => x.id === productId)
    if (!p) return
    const ahora = num(p.stock) + cantidad
    // Arranca un lote nuevo; si había vendidas sin stock (negativo), el lote es lo que se compró.
    updateProduct(p.id, { stock: ahora, initialStock: Math.max(0, num(p.stock)) + cantidad })
    // Chapitas: además se suma a cada tipo.
    const detalle = porTipo ? TIPOS_CHAPITA.filter((t) => porTipo[t.id] > 0).map((t) => `${fmtNum(porTipo[t.id])} ${t.nombre}`).join(', ') : ''
    if (porTipo) updateSettings({ chapitasTipos: sumarCompra(state, porTipo) })
    addItem('stockLog', { productId: p.id, delta: cantidad, reason: 'Ingreso de mercadería', note: detalle, by: state.settings.currentUser })
    addItem('expenses', {
      date: todayISO(),
      category: 'Mercadería',
      description: `${p.name} (x${fmtNum(cantidad)})${detalle ? `: ${detalle}` : ''}`,
      amount: costoTotal,
      currency: moneda,
      rate: moneda === 'USD' ? state.settings.exchangeRate : undefined,
    })
    notify(`${p.name}: ahora tenés ${fmtNum(ahora)}`)
    setComprando(null)
  }

  const comprarPackaging = ({ nombre, linea, cantidad, costoTotal, quedaban, cantidadPorUnidad }) => {
    const entrada = { id: uid(), fecha: todayISO(), cantidad, costoTotal, costoUnitario: costoTotal / cantidad }
    let costoUnitario = entrada.costoUnitario
    // Los anillos tienen su contador en Productos: la compra también se suma ahí.
    const ademas = sonAnillos(comprando === 'nuevo' ? nombre : comprando.nombre) ? { anillos: sumarAnillos(state, cantidad) } : {}
    if (comprando === 'nuevo') {
      guardar([...insumos, { id: uid(), nombre, linea, cantidadPorUnidad, stock: cantidad, costoUnitario, historial: [entrada] }], ademas)
    } else {
      nombre = comprando.nombre
      costoUnitario = promedio(comprando, quedaban, cantidad, costoTotal)
      guardar(insumos.map((x) => (x.id === comprando.id ? { ...x, stock: quedaban + cantidad, costoUnitario, historial: [entrada, ...(x.historial || [])] } : x)), ademas)
    }
    addItem('expenses', { date: todayISO(), category: 'Packaging', description: `${nombre} (x${fmtNum(cantidad)})`, amount: costoTotal, currency: 'ARS' })
    notify(`${nombre}: cada uno te sale ${fmtARS(costoUnitario)}`)
    setComprando(null)
  }

  return (
    <div className="card mb-16">
      <div className="card-head" style={{ marginBottom: insumos.length ? 12 : 0 }}>
        <div>
          <div className="card-title">Packaging que va en cada venta</div>
          <div className="card-sub">Anillos, bolsitas: lo que cuesta cada uno se descuenta solo de cada venta. Para sumar uno nuevo, usá «Anotar compra» arriba.</div>
        </div>
      </div>

      {VAN_EN.map((v) => {
        const items = insumos.filter((i) => i.linea === v.key)
        if (!items.length) return null
        const total = items.reduce((a, i) => a + costoPorVenta(i), 0)
        return (
          <div key={v.key} style={{ marginTop: 12 }}>
            <div className="small" style={{ marginBottom: 6 }}>
              <strong>{v.label}</strong>
              {total > 0 && (
                <span className="muted">
                  {' '}
                  · el packaging de {v.cada} te cuesta {fmtARS(total)}
                </span>
              )}
            </div>
            <div className="list">
              {items.map((i) => {
                const ultima = i.historial?.[0]
                return (
                  <div className="list-item" key={i.id}>
                    <div className="body">
                      <div className="title">{i.nombre}</div>
                      <div className="sub">
                        {ultima
                          ? `${fmtARS(i.costoUnitario)} cada uno · última compra: ${fmtNum(ultima.cantidad)} por ${fmtARS(ultima.costoTotal)} el ${fmtDate(ultima.fecha)}`
                          : 'Todavía no anotaste ninguna compra'}
                        {num(i.cantidadPorUnidad) > 1 ? ` · usa ${fmtNum(i.cantidadPorUnidad)} por venta` : ''}
                        {ultima ? ` · quedan ${fmtNum(Math.round(num(i.stock)))} (aprox., se descuenta solo con cada venta)` : ''}
                      </div>
                    </div>
                    <button className="btn btn-primary btn-sm" onClick={() => setComprando(i)}>
                      Compré más
                    </button>
                    <button className="btn btn-icon" onClick={() => setEditando(i)} aria-label={`Editar ${i.nombre}`}>
                      <IconEdit />
                    </button>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}

      {comprando && (
        <Compra
          insumo={comprando === 'nuevo' ? null : comprando}
          productos={state.products.filter((p) => !p.isKit)}
          onClose={() => setComprando(null)}
          onPackaging={comprarPackaging}
          onMercaderia={comprarMercaderia}
          onGasto={() => {
            setComprando(null)
            onGasto()
          }}
        />
      )}
      {editando && (
        <Editar
          insumo={editando}
          productos={state.products}
          onClose={() => setEditando(null)}
          onSave={(patch) => {
            guardar(insumos.map((x) => (x.id === editando.id ? { ...x, ...patch } : x)))
            setEditando(null)
          }}
          onDelete={() => {
            guardar(insumos.filter((x) => x.id !== editando.id))
            notify(`"${editando.nombre}" borrado`)
            setEditando(null)
          }}
        />
      )}
    </div>
  )
}

function PorVenta({ value, onChange }) {
  return (
    <Field label="¿Cuántos usás en cada venta?" hint="Casi siempre 1.">
      <input className="input" type="number" min="1" step="1" value={value} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

function VaEn({ value, onChange }) {
  return (
    <Field label="¿En qué lo usás?">
      <select className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {VAN_EN.map((v) => (
          <option key={v.key} value={v.key}>
            {v.label}
          </option>
        ))}
      </select>
    </Field>
  )
}

/**
 * Cuánto le suma este packaging a cada venta. Si es mucho, casi seguro no va uno por venta (poxilina, una
 * herramienta): se avisa, y si se come más de la mitad del precio no deja guardar. Eso va como gasto común.
 */
function costoEnVenta({ linea, costoUnitario, porVenta, productos }) {
  const costo = num(costoUnitario) * Math.max(1, Math.round(Number(porVenta) || 1))
  const precios = productos.filter((p) => lineOfProduct(p.id) === linea && num(p.priceARS) > 0).map((p) => num(p.priceARS))
  const precio = precios.length ? Math.min(...precios) : 0
  return { costo, raro: precio > 0 && costo > precio * 0.2, imposible: precio > 0 && costo > precio * 0.5 }
}
function AvisoCosto({ linea, info, onGasto }) {
  const v = VAN_EN.find((x) => x.key === linea) || VAN_EN[0]
  if (!info.raro) return null
  return (
    <div className="form-error">
      Así le restaría {fmtARS(info.costo)} a {v.cada} que vendas. Si uno te dura para muchas ventas (poxilina, una herramienta), no es packaging: es un gasto.
      {onGasto && (
        <div style={{ marginTop: 8 }}>
          <button type="button" className="btn btn-sm" onClick={onGasto}>
            💸 Anotarlo como gasto
          </button>
        </div>
      )}
    </div>
  )
}

function Compra({ insumo, productos, onClose, onPackaging, onMercaderia, onGasto }) {
  const [tipo, setTipo] = useState(insumo ? 'packaging' : 'mercaderia')
  const [productId, setProductId] = useState('')
  const [moneda, setMoneda] = useState('ARS')
  const [nombre, setNombre] = useState('')
  const [linea, setLinea] = useState(VAN_EN[0].key)
  // Arranca con lo que la app ya venía descontando sola (ventas desde la última compra): confirmá o
  // corregí si se rompió alguna (Renzo, 2026-12-18).
  const [quedaban, setQuedaban] = useState(insumo ? String(Math.max(0, Math.round(num(insumo.stock)))) : '')
  const [cantidad, setCantidad] = useState('')
  const [costoTotal, setCostoTotal] = useState('')
  const [porVenta, setPorVenta] = useState(1)

  const mercaderia = tipo === 'mercaderia'
  const producto = productos.find((p) => p.id === productId)
  // Las chapitas se compran por tipo: la cantidad es la suma.
  const esChapita = mercaderia && productId === 'chapita'
  const [tipos, setTipos] = useState({})
  const porTipo = Object.fromEntries(TIPOS_CHAPITA.map((t) => [t.id, Math.max(0, Math.round(Number(tipos[t.id]) || 0))]))
  const cant = esChapita ? Object.values(porTipo).reduce((a, n) => a + n, 0) : Math.round(Number(cantidad) || 0)
  const total = Number(costoTotal) || 0
  // Solo se pregunta cuánto quedaba si ya había una compra con precio para promediar.
  const promedia = !!insumo && num(insumo.costoUnitario) > 0
  const resto = Math.max(0, Math.round(Number(quedaban) || 0))
  const info = costoEnVenta({ linea: insumo?.linea || linea, costoUnitario: !mercaderia && cant > 0 ? total / cant : 0, porVenta: insumo ? insumo.cantidadPorUnidad : porVenta, productos })
  const listo = !info.imposible && cant > 0 && total > 0 && (mercaderia ? !!producto : insumo ? !promedia || quedaban !== '' : !!nombre.trim())

  return (
    <Modal open onClose={onClose} title={insumo ? `Compré más ${insumo.nombre}` : '📦 Anotar compra'} subtitle={insumo ? undefined : 'Solo lo que vendés o va adentro de cada venta. Suma el stock y anota el gasto: no lo cargues también como gasto.'} size="narrow">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!listo) return
          if (mercaderia) onMercaderia({ productId, cantidad: cant, costoTotal: total, moneda, porTipo: esChapita ? porTipo : null })
          else onPackaging({ nombre: nombre.trim(), linea, cantidad: cant, costoTotal: total, quedaban: resto, cantidadPorUnidad: Math.max(1, Math.round(Number(porVenta) || 1)) })
        }}
      >
        <div className="stack" style={{ gap: 14 }}>
          {!insumo && (
            <div className="segmented" style={{ width: '100%' }}>
              {[
                ['mercaderia', 'Productos para vender'],
                ['packaging', 'Packaging de cada venta'],
              ].map(([k, label]) => (
                <button type="button" key={k} className={tipo === k ? 'active' : ''} style={{ flex: 1 }} onClick={() => setTipo(k)}>
                  {label}
                </button>
              ))}
            </div>
          )}
          {!insumo && (
            <div className="small muted" style={{ marginTop: -6 }}>
              {mercaderia ? 'Chapitas, correas, collares… Suma al stock.' : 'Anillos, bolsitas: se gasta uno en cada venta y se descuenta de la ganancia.'}{' '}
              <button type="button" className="venta-rotulo-link" onClick={onGasto}>
                ¿Es otra cosa? Anotalo como gasto
              </button>
            </div>
          )}
          {mercaderia && (
            <Field label="¿Qué compraste?" hint={producto ? `Ahora te quedan ${fmtNum(producto.stock)}.` : undefined}>
              <select className="select" value={productId} onChange={(e) => setProductId(e.target.value)}>
                <option value="">Elegí el producto…</option>
                {productos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {!mercaderia && !insumo && (
            <>
              <Field label="¿Qué compraste?">
                <input className="input" placeholder="Ej: Bolsitas" value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />
              </Field>
              <VaEn value={linea} onChange={setLinea} />
            </>
          )}
          {!mercaderia && promedia && (
            <Field
              label="¿Cuántos te quedaban?"
              hint={`Ya te lo fuimos descontando solo con cada venta. Si se rompió o perdiste alguno, corregilo. Los que ya tenías te habían salido ${fmtARS(insumo.costoUnitario)} cada uno.`}
            >
              <input className="input" type="number" min="0" step="1" placeholder="Ej: 20" value={quedaban} onChange={(e) => setQuedaban(e.target.value)} autoFocus />
            </Field>
          )}
          {esChapita ? (
            <div>
              <div className="strong small" style={{ marginBottom: 6 }}>¿Cuántas compraste de cada tipo?{cant > 0 ? ` (${fmtNum(cant)} en total)` : ''}</div>
              <div className="chapitas-tipos dos">
                {TIPOS_CHAPITA.map((t) => (
                  <label key={t.id} className="chapitas-tipo">
                    <span>
                      {t.emoji} {t.nombre}
                    </span>
                    <input className="input" type="number" min="0" step="1" placeholder="0" value={tipos[t.id] || ''} onChange={(e) => setTipos({ ...tipos, [t.id]: e.target.value })} />
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <Field label="¿Cuántos compraste?">
              <input className="input" type="number" min="1" step="1" placeholder="Ej: 50" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
            </Field>
          )}
          {mercaderia && (
            <div className="segmented" style={{ width: '100%' }}>
              {['ARS', 'USD'].map((m) => (
                <button type="button" key={m} className={moneda === m ? 'active' : ''} style={{ flex: 1 }} onClick={() => setMoneda(m)}>
                  {m === 'ARS' ? 'Pagué en pesos' : 'Pagué en dólares'}
                </button>
              ))}
            </div>
          )}
          <Field label="¿Cuánto pagaste en total?">
            <MoneyInput currency={mercaderia ? moneda : 'ARS'} value={costoTotal} onChange={(e) => setCostoTotal(e.target.value)} placeholder="0" />
          </Field>
          {!mercaderia && !insumo && <PorVenta value={porVenta} onChange={setPorVenta} />}
          {!mercaderia && cant > 0 && total > 0 && <AvisoCosto linea={insumo?.linea || linea} info={info} onGasto={insumo ? null : onGasto} />}
          {listo && (
            <div className="card beige" style={{ padding: 14 }}>
              {mercaderia ? (
                <>
                  Te quedaban {fmtNum(producto.stock)}, ahora vas a tener <strong>{fmtNum(num(producto.stock) + cant)}</strong>. Se anota el gasto.
                </>
              ) : promedia ? (
                <>
                  Vas a tener {fmtNum(resto + cant)}, a <strong>{fmtARS(promedio(insumo, resto, cant, total))}</strong> cada uno en promedio. Se anotan {fmtARS(total)} en Gastos.
                </>
              ) : (
                <>
                  Cada uno te salió <strong>{fmtARS(total / cant)}</strong>. Se anotan {fmtARS(total)} en Gastos.
                </>
              )}
            </div>
          )}
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={!listo}>
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Editar({ insumo, productos, onClose, onSave, onDelete }) {
  const [nombre, setNombre] = useState(insumo.nombre)
  const [linea, setLinea] = useState(insumo.linea || VAN_EN[0].key)
  const [porVenta, setPorVenta] = useState(insumo.cantidadPorUnidad ?? 1)
  const info = costoEnVenta({ linea, costoUnitario: insumo.costoUnitario, porVenta, productos })
  return (
    <Modal open onClose={onClose} title={`Editar ${insumo.nombre}`} size="narrow">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (nombre.trim() && !info.imposible) onSave({ nombre: nombre.trim(), linea, cantidadPorUnidad: Math.max(1, Math.round(Number(porVenta) || 1)) })
        }}
      >
        <div className="stack" style={{ gap: 14 }}>
          <Field label="Nombre">
            <input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          </Field>
          <VaEn value={linea} onChange={setLinea} />
          <PorVenta value={porVenta} onChange={setPorVenta} />
          <AvisoCosto linea={linea} info={info} />
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" style={{ color: 'var(--red)' }} onClick={onDelete}>
            Borrar
          </button>
          <button type="submit" className="btn btn-primary" disabled={!nombre.trim() || info.imposible}>
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  )
}
