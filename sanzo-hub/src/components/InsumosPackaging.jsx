import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { Modal, Field, MoneyInput } from './ui/Primitives.jsx'
import { IconEdit, IconPlus } from './ui/Icons.jsx'
import { fmtARS, fmtNum, fmtDate, todayISO, uid } from '../utils/format.js'
import { num, lineOfProduct } from '../utils/calc.js'
import { TIPOS_CHAPITA, sumarCompra } from '../lib/chapitas.js'

// ---------- Compras: mercadería y packaging ----------
// Mercadería (chapitas, correas…): suma el stock del producto y anota el gasto.
// Packaging (anillos, bolsitas…): "compré 100 y pagué $5.000". De ahí sale cuánto cuesta cada uno (promediado
// con lo que quedaba), la compra queda en Gastos y ese costo se le descuenta a la ganancia de cada venta.
// El costo manual de "Neto por combo" (Inicio) queda reemplazado en los productos que tengan compras acá.
const VAN_EN = [
  { key: 'chapitas', label: 'Chapitas', cada: 'cada chapita', varios: 'chapitas' },
  { key: 'kits', label: 'Kits', cada: 'cada kit', varios: 'kits' },
  { key: 'resto', label: 'Otros productos', cada: 'cada producto', varios: 'productos' },
]
const costoPorVenta = (i) => num(i.costoUnitario) * (num(i.cantidadPorUnidad) || 1)
// cantidadPorUnidad: cuántos se usan por venta (1, 2…) o, si uno alcanza para varias (poxilina, pegamento), 1 / esas.
// Por debajo de SIN_DATO todavía no se sabe para cuántas alcanza: casi no suma costo y se avisa en la lista.
const SIN_DATO = 0.0001
const faltaRinde = (i) => i.cantidadPorUnidad > 0 && i.cantidadPorUnidad < SIN_DATO
const usoDe = (i) => {
  const c = num(i?.cantidadPorUnidad) || 1
  return c < 1 ? { modo: 'alcanza', n: faltaRinde(i) ? '' : String(Math.round(1 / c)) } : { modo: 'usa', n: String(c) }
}
const porUnidad = (uso) => {
  const n = Math.round(Number(uso.n) || 0)
  return n < 1 ? 0 : uso.modo === 'alcanza' ? 1 / n : n
}
// Costo de cada uno juntando lo que quedaba (al precio viejo) con lo recién comprado.
const promedio = (insumo, quedaban, cantidad, costoTotal) =>
  num(insumo.costoUnitario) > 0 ? (quedaban * num(insumo.costoUnitario) + costoTotal) / (quedaban + cantidad) : costoTotal / cantidad

export default function InsumosPackaging() {
  const { state, updateSettings, updateProduct, addItem, notify } = useApp()
  const insumos = state.settings.insumos || []
  const [comprando, setComprando] = useState(null) // null | 'nuevo' | insumo
  const [editando, setEditando] = useState(null)

  const guardar = (next) => updateSettings({ insumos: next })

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
    if (comprando === 'nuevo') {
      guardar([...insumos, { id: uid(), nombre, linea, cantidadPorUnidad, stock: cantidad, costoUnitario, historial: [entrada] }])
    } else {
      nombre = comprando.nombre
      costoUnitario = promedio(comprando, quedaban, cantidad, costoTotal)
      guardar(insumos.map((x) => (x.id === comprando.id ? { ...x, stock: quedaban + cantidad, costoUnitario, historial: [entrada, ...(x.historial || [])] } : x)))
    }
    addItem('expenses', { date: todayISO(), category: 'Packaging', description: `${nombre} (x${fmtNum(cantidad)})`, amount: costoTotal, currency: 'ARS' })
    notify(`${nombre}: cada uno te sale ${fmtARS(costoUnitario)}`)
    setComprando(null)
  }

  return (
    <div className="card mb-16">
      <div className="card-head" style={{ marginBottom: insumos.length ? 12 : 0 }}>
        <div>
          <div className="card-title">Compras</div>
          <div className="card-sub">Anotá acá lo que comprás. La mercadería suma stock; el packaging (anillos, bolsitas) se descuenta de la ganancia de cada venta. Las dos quedan como gasto.</div>
        </div>
        <button className="btn btn-soft btn-sm" onClick={() => setComprando('nuevo')}>
          <IconPlus /> Anotar compra
        </button>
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
                        {faltaRinde(i) ? (
                          <strong style={{ color: 'var(--red)' }}> · falta poner para cuántas {v.varios} alcanza (tocá el lápiz)</strong>
                        ) : (
                          num(i.cantidadPorUnidad) > 0 && num(i.cantidadPorUnidad) < 1 && ` · alcanza para ${usoDe(i).n} ${v.varios}: ${fmtARS(costoPorVenta(i))} por venta`
                        )}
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

/** Cuánto se usa en cada venta, con lo que le suma de costo a cada una (y un aviso si parece demasiado). */
function Uso({ linea, uso, onChange, costoUnitario, productos }) {
  const v = VAN_EN.find((x) => x.key === linea) || VAN_EN[0]
  const costo = num(costoUnitario) * porUnidad(uso)
  const precios = productos.filter((p) => lineOfProduct(p.id) === linea && num(p.priceARS) > 0).map((p) => num(p.priceARS))
  const caro = costo > 0 && precios.length > 0 && costo > Math.min(...precios) * 0.2
  return (
    <>
      <Field label="¿Cómo se gasta?">
        <div className="segmented" style={{ width: '100%' }}>
          {[
            ['usa', `Se usa en ${v.cada}`],
            ['alcanza', 'Uno alcanza para varias ventas'],
          ].map(([k, label]) => (
            <button type="button" key={k} className={uso.modo === k ? 'active' : ''} style={{ flex: 1 }} onClick={() => uso.modo !== k && onChange({ modo: k, n: k === 'usa' ? '1' : '' })}>
              {label}
            </button>
          ))}
        </div>
      </Field>
      <Field label={uso.modo === 'alcanza' ? `¿Para cuántas ${v.varios} alcanza cada uno?`.replace('cuántas kits', 'cuántos kits').replace('cuántas productos', 'cuántos productos') : `¿Cuántos usás en ${v.cada}?`} hint={uso.modo === 'alcanza' ? 'Aproximado está bien. Ej: una poxilina, un pegamento.' : 'Casi siempre 1.'}>
        <input className="input" type="number" min="1" step="1" value={uso.n} onChange={(e) => onChange({ ...uso, n: e.target.value })} />
      </Field>
      {costo > 0 && (
        <div className={caro ? 'form-error' : 'small muted'}>
          Le suma {fmtARS(costo)} de costo a {v.cada}.{caro ? ' Parece mucho: ¿uno no alcanza para varias ventas?' : ''}
        </div>
      )}
    </>
  )
}

function Compra({ insumo, productos, onClose, onPackaging, onMercaderia }) {
  const [tipo, setTipo] = useState(insumo ? 'packaging' : 'mercaderia')
  const [productId, setProductId] = useState('')
  const [moneda, setMoneda] = useState('ARS')
  const [nombre, setNombre] = useState('')
  const [linea, setLinea] = useState(VAN_EN[0].key)
  const [quedaban, setQuedaban] = useState('')
  const [cantidad, setCantidad] = useState('')
  const [costoTotal, setCostoTotal] = useState('')
  const [uso, setUso] = useState({ modo: 'usa', n: '1' })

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
  const listo = cant > 0 && total > 0 && (mercaderia ? !!producto : insumo ? !promedia || quedaban !== '' : !!nombre.trim() && porUnidad(uso) > 0)

  return (
    <Modal open onClose={onClose} title={insumo ? `Compré más ${insumo.nombre}` : 'Anotar compra'} size="narrow">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!listo) return
          if (mercaderia) onMercaderia({ productId, cantidad: cant, costoTotal: total, moneda, porTipo: esChapita ? porTipo : null })
          else onPackaging({ nombre: nombre.trim(), linea, cantidad: cant, costoTotal: total, quedaban: resto, cantidadPorUnidad: porUnidad(uso) })
        }}
      >
        <div className="stack" style={{ gap: 14 }}>
          {!insumo && (
            <div className="segmented" style={{ width: '100%' }}>
              {[
                ['mercaderia', 'Mercadería'],
                ['packaging', 'Packaging'],
              ].map(([k, label]) => (
                <button type="button" key={k} className={tipo === k ? 'active' : ''} style={{ flex: 1 }} onClick={() => setTipo(k)}>
                  {label}
                </button>
              ))}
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
            <Field label="¿Cuántos te quedaban?" hint={`Los que ya tenías te habían salido ${fmtARS(insumo.costoUnitario)} cada uno.`}>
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
          {!mercaderia && !insumo && <Uso linea={linea} uso={uso} onChange={setUso} costoUnitario={cant > 0 ? total / cant : 0} productos={productos} />}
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
  const [uso, setUso] = useState(() => usoDe(insumo))
  return (
    <Modal open onClose={onClose} title={`Editar ${insumo.nombre}`} size="narrow">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (nombre.trim() && porUnidad(uso) > 0) onSave({ nombre: nombre.trim(), linea, cantidadPorUnidad: porUnidad(uso) })
        }}
      >
        <div className="stack" style={{ gap: 14 }}>
          <Field label="Nombre">
            <input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
          </Field>
          <VaEn value={linea} onChange={setLinea} />
          <Uso linea={linea} uso={uso} onChange={setUso} costoUnitario={insumo.costoUnitario} productos={productos} />
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" style={{ color: 'var(--red)' }} onClick={onDelete}>
            Borrar
          </button>
          <button type="submit" className="btn btn-primary" disabled={!nombre.trim() || !porUnidad(uso)}>
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  )
}
