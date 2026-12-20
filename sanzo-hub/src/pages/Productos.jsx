import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { ImageUpload } from '../components/ui/ImageUpload.jsx'
import { PageHeader, Modal, Field, MoneyInput, ProgressBar, EmptyState } from '../components/ui/Primitives.jsx'
import { DolarSourceNote } from '../components/ui/ExchangeRate.jsx'
import { IconEdit, IconAlert, IconPlus, IconMinus, IconBox, IconCoins, IconTrendUp, IconRefresh, IconInfo } from '../components/ui/Icons.jsx'
import { fmtARS, fmtUSD, fmtNum, fmtPct, fmtDateTime, todayISO, addDays } from '../utils/format.js'
import { productMargin, inventoryValue, packagingPerLine, conCostoNuevo } from '../utils/calc.js'
import { gananciaPorProducto } from '../lib/rentabilidad.js'
import { seCompranJuntos } from '../lib/clientesVuelven.js'
import Anillos from '../components/Anillos.jsx'
import ListaMayorista from '../components/ListaMayorista.jsx'
import ChapitasTipos from '../components/ChapitasTipos.jsx'

const REASONS = ['Ajuste de inventario', 'Rotura o falla', 'Regalo a influencer', 'Muestra o uso propio', 'Ingreso de mercadería', 'Otro']

export default function Productos() {
  const { state, updateProduct, updateSettings, addItem, notify } = useApp()
  const { products, settings } = state
  const rate = settings.exchangeRate
  const [editing, setEditing] = useState(null)
  const [adjusting, setAdjusting] = useState(null)
  const [showLog, setShowLog] = useState(false)
  const inv = useMemo(() => inventoryValue(products, rate), [products, rate])
  const lowStock = products.filter((p) => Number(p.initialStock) > 0 && Number(p.stock) < settings.stockThreshold)
  const stockLog = state.stockLog || []

  const applyAdjust = (p, newStock, reason, note) => {
    const delta = newStock - (Number(p.stock) || 0)
    if (delta === 0) return setAdjusting(null)
    updateProduct(p.id, { stock: newStock })
    addItem('stockLog', { productId: p.id, delta, reason, note, by: state.settings.currentUser })
    notify(`Stock de ${p.name}: ${delta > 0 ? '+' : ''}${fmtNum(delta)} (${reason})`)
    setAdjusting(null)
  }

  return (
    <div>
      <PageHeader eyebrow="Productos y stock" title="Productos y stock" subtitle="Costo en dólares, precio en pesos y margen calculado al tipo de cambio actual. El stock se descuenta solo con cada venta.">
        <div className="chip outline" style={{ padding: '8px 12px', gap: 8 }}>
          Alerta de stock bajo:
          <input className="input" type="number" min="0" value={settings.stockThreshold} onChange={(e) => updateSettings({ stockThreshold: Number(e.target.value) || 0 })} style={{ width: 64, padding: '4px 8px', fontSize: 13 }} />
          u.
        </div>
        <button className="btn btn-ghost" onClick={() => setShowLog(true)}>
          <IconRefresh /> Historial de ajustes
        </button>
      </PageHeader>

      {lowStock.length > 0 && (
        <div className="banner warn">
          <IconAlert />
          <span>
            Stock bajo en <strong>{lowStock.map((p) => `${p.name} (${fmtNum(p.stock)})`).join(', ')}</strong>. Ojo con la reposición.
          </span>
        </div>
      )}

      <ChapitasTipos />
      <Anillos />
      <ListaMayorista />

      <div className="card beige mb-16">
        <div className="card-head" style={{ marginBottom: 12 }}>
          <div>
            <div className="card-title">Valor del inventario</div>
            <div className="card-sub" style={{ color: 'var(--caramel-dark)' }}>
              Cuánta plata hay parada en stock hoy. <DolarSourceNote prefix="A" />
            </div>
          </div>
        </div>
        <div className="grid grid-4">
          <MiniStat icon={IconBox} label="Unidades en stock" value={fmtNum(inv.units)} />
          <MiniStat icon={IconCoins} label="Al costo" value={fmtARS(inv.atCost)} sub={fmtUSD(rate ? inv.atCost / rate : 0)} />
          <MiniStat icon={IconTrendUp} label="A precio de venta" value={fmtARS(inv.atPrice)} />
          <MiniStat icon={IconTrendUp} label="Ganancia potencial" value={fmtARS(inv.potential)} tone={inv.potential > 0 ? 'pos' : ''} />
        </div>
      </div>

      <div className="grid grid-3">
        {[...products].sort((a, b) => (Number(a.stock) || 0) - (Number(b.stock) || 0)).map((p) => {
          const m = productMargin(p, rate)
          const low = Number(p.stock) < settings.stockThreshold
          const soldPct = Number(p.initialStock) > 0 ? ((Number(p.initialStock) - Number(p.stock)) / Number(p.initialStock)) * 100 : 0
          return (
            <div className="card hoverable" key={p.id} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <ImageUpload value={p.image} onChange={(v) => updateProduct(p.id, { image: v })} shape="rounded" size={{ width: '100%', height: 170 }} text="Subí tu foto" />
              <div>
                <div className="row between">
                  <h3 style={{ fontSize: 21 }}>{p.name}</h3>
                  <span className={`chip ${p.isKit ? 'ink' : 'outline'}`}>{p.isKit ? 'Producto estrella' : 'Suelto'}</span>
                </div>
                <div className="muted small">{p.description}</div>
              </div>

              <div className="row between" style={{ alignItems: 'flex-end' }}>
                <div>
                  <div className="kpi-label">Stock actual</div>
                  <div className={`stock-pill ${low && Number(p.initialStock) > 0 ? 'low' : ''}`}>
                    {fmtNum(p.stock)}
                    {low && Number(p.initialStock) > 0 && <IconAlert style={{ width: 18, height: 18 }} />}
                  </div>
                  {Number(p.stock) < 0 && <div className="small" style={{ color: 'var(--terra)', fontWeight: 600 }}>{fmtNum(-p.stock)} vendidas sin stock: se descuentan solas del próximo reestock</div>}
                  <div className="muted small">{p.isKit ? 'los que se arman con las piezas' : `inicial: ${fmtNum(p.initialStock)}`}</div>
                </div>
                {!p.isKit && (
                <div className="qty-control">
                  <button onClick={() => updateProduct(p.id, { stock: Number(p.stock) - 1 })} aria-label="Restar 1">
                    <IconMinus style={{ width: 14, height: 14 }} />
                  </button>
                  <span>{fmtNum(p.stock)}</span>
                  <button onClick={() => updateProduct(p.id, { stock: Number(p.stock) + 1 })} aria-label="Sumar 1">
                    <IconPlus style={{ width: 14, height: 14 }} />
                  </button>
                </div>
                )}
              </div>
              {Number(p.initialStock) > 0 && (
                <div>
                  <ProgressBar value={soldPct} thin />
                  <div className="muted small" style={{ marginTop: 4 }}>
                    {fmtPct(soldPct)} del lote vendido
                  </div>
                </div>
              )}

              <div>
                <div className="stat-line">
                  <span className="muted">{p.isKit ? 'Costo (suma de las piezas)' : 'Costo unitario'}</span>
                  <span className="v">
                    {fmtUSD(p.costUSD)} <span className="muted small">≈ {fmtARS(m.cost)}</span>
                  </span>
                </div>
                <div className="stat-line">
                  <span className="muted">Precio de venta</span>
                  <span className="v">{fmtARS(p.priceARS)}</span>
                </div>
                <div className="stat-line">
                  <span className="muted">Margen</span>
                  <span className={`v ${m.margin > 0 ? 'pos' : m.margin < 0 ? 'neg' : ''}`}>
                    {fmtARS(m.margin)} · {fmtPct(m.pct, 1)}
                  </span>
                </div>
              </div>

              <div className="row" style={{ marginTop: 'auto' }}>
                <button className="btn btn-soft btn-sm" style={{ flex: 1 }} onClick={() => setEditing(p)}>
                  <IconEdit /> Editar
                </button>
                {!p.isKit && (
                  <button className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={() => setAdjusting(p)}>
                    <IconRefresh /> Ajustar stock
                  </button>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <GananciaPorProducto />
      <SeCompranJuntos />

      {editing && <ProductForm key={editing.id} product={editing} rate={rate} onClose={() => setEditing(null)} onSave={(patch) => { updateProduct(editing.id, patch); notify(`${editing.name} actualizado`); setEditing(null) }} />}
      {adjusting && <AdjustForm key={adjusting.id} product={adjusting} onClose={() => setAdjusting(null)} onSave={applyAdjust} />}

      <Modal open={showLog} onClose={() => setShowLog(false)} title="Historial de ajustes de stock" subtitle="Roturas, regalos a influencers, correcciones. Las ventas no aparecen acá: viven en Ventas.">
        {stockLog.length === 0 ? (
          <EmptyState compact title="Sin ajustes todavía" text="Cuando ajustes stock a mano con un motivo, queda registrado acá." />
        ) : (
          <div className="list">
            {stockLog.map((l) => {
              const p = products.find((x) => x.id === l.productId)
              return (
                <div className="list-item" key={l.id}>
                  <div className="body">
                    <div className="title">
                      {p?.name || 'Producto'} · <span className={l.delta > 0 ? 'pos' : 'neg'}>{l.delta > 0 ? '+' : ''}{fmtNum(l.delta)}</span>
                    </div>
                    <div className="sub">
                      {l.reason}
                      {l.note ? ` · ${l.note}` : ''} · {fmtDateTime(l.at)}
                      {l.by ? ` · ${state.partners[l.by]?.name || l.by}` : ''}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Modal>
    </div>
  )
}

function MiniStat({ icon: Icon, label, value, sub, tone = '' }) {
  return (
    <div className="mini-stat">
      <div className="kpi-label mini-stat-label">
        <Icon /> {label}
      </div>
      <div className={`kpi-value sm ${tone}`} style={{ marginTop: 6, fontSize: 22 }}>
        {value}
      </div>
      {sub && <div className="muted small">{sub}</div>}
    </div>
  )
}

function ProductForm({ product, rate, onClose, onSave }) {
  const [f, setF] = useState({ costUSD: product.costUSD, priceARS: product.priceARS, stock: product.stock, initialStock: product.initialStock, desde: todayISO() })
  const cambiaCosto = Number(f.costUSD) !== Number(product.costUSD)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const m = productMargin({ costUSD: f.costUSD, priceARS: f.priceARS }, rate)
  const submit = (e) => {
    e.preventDefault()
    if (product.isKit) return onSave({ priceARS: Number(f.priceARS) || 0 })
    // El stock solo se manda si lo cambiaste (puede ser negativo: vendidas sin stock). Mandarlo toma una foto nueva.
    const stock = Math.round(Number(f.stock) || 0)
    onSave({ ...conCostoNuevo(product, Number(f.costUSD) || 0, f.desde || todayISO()), priceARS: Number(f.priceARS) || 0, ...(stock !== Number(product.stock) ? { stock } : {}), initialStock: Math.max(0, Math.round(Number(f.initialStock) || 0)) })
  }
  return (
    <Modal open onClose={onClose} title={product.name} subtitle={product.isKit ? 'El kit son las 6 piezas juntas: su costo y su stock salen de cada pieza. Acá solo cambiás el precio.' : 'Costo con flete prorrateado, precio de venta y stock.'}>
      <form onSubmit={submit}>
        {product.isKit ? (
          <div className="form-grid">
            <Field label="Precio de venta (ARS)" hint={`Costo del kit: ${fmtUSD(product.costUSD)} (suma de las 6 piezas).`}>
              <MoneyInput value={f.priceARS} onChange={(e) => set('priceARS', e.target.value)} autoFocus />
            </Field>
          </div>
        ) : (
        <div className="form-grid">
          <Field label="Costo unitario (USD)" hint="Lo que sale de China con flete prorrateado. Lo podés sacar de Pedidos a China.">
            <MoneyInput currency="USD" value={f.costUSD} onChange={(e) => set('costUSD', e.target.value)} autoFocus />
          </Field>
          {cambiaCosto && (
            <Field label="Vale desde" hint="Las ventas de antes de esta fecha siguen con el costo anterior, así no cambian las ganancias pasadas.">
              <input className="input" type="date" value={f.desde} max={todayISO()} onChange={(e) => set('desde', e.target.value)} />
            </Field>
          )}
          <Field label="Precio de venta (ARS)">
            <MoneyInput value={f.priceARS} onChange={(e) => set('priceARS', e.target.value)} />
          </Field>
          <Field label="Stock actual">
            <input className="input" type="number" step="1" value={f.stock} onChange={(e) => set('stock', e.target.value)} />
          </Field>
          <Field label="Stock inicial (tamaño del lote)">
            <input className="input" type="number" min="0" step="1" value={f.initialStock} onChange={(e) => set('initialStock', e.target.value)} />
          </Field>
        </div>
        )}
        <div className="card beige" style={{ marginTop: 16, padding: 14 }}>
          <div className="row between">
            <span className="small" style={{ color: 'var(--caramel-dark)' }}>
              <IconInfo style={{ width: 14, height: 14, verticalAlign: '-2px' }} /> Margen <DolarSourceNote prefix="a" />
            </span>
            <span className={`strong ${m.margin > 0 ? 'pos' : m.margin < 0 ? 'neg' : ''}`}>
              {fmtARS(m.margin)} · {fmtPct(m.pct, 1)}
            </span>
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary">
            Guardar
          </button>
        </div>
      </form>
    </Modal>
  )
}

function AdjustForm({ product, onClose, onSave }) {
  const [stock, setStock] = useState(product.stock)
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState('')
  const delta = (Number(stock) || 0) - (Number(product.stock) || 0)
  return (
    <Modal open onClose={onClose} title={`Ajustar stock de ${product.name}`} subtitle="Para roturas, regalos a influencers o correcciones de inventario." size="narrow">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSave(product, Math.max(0, Math.round(Number(stock) || 0)), reason, note.trim())
        }}
      >
        <div className="stack" style={{ gap: 14 }}>
          <Field label="Nuevo stock" hint={delta !== 0 ? `${delta > 0 ? 'Suma' : 'Resta'} ${fmtNum(Math.abs(delta))} unidades` : 'Sin cambios'}>
            <input className="input" type="number" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} autoFocus />
          </Field>
          <Field label="Motivo">
            <select className="select" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="Nota (opcional)">
            <input className="input" placeholder="Ej: kit para @influencer" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={delta === 0}>
            Aplicar ajuste
          </button>
        </div>
      </form>
    </Modal>
  )
}

// Tarjeta que se puede minimizar; cada compu se acuerda cómo la dejó.
function usePlegado(clave) {
  const [cerrado, setCerrado] = useState(() => localStorage.getItem(clave) === '1')
  const boton = (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      aria-expanded={!cerrado}
      onClick={() => {
        localStorage.setItem(clave, cerrado ? '0' : '1')
        setCerrado(!cerrado)
      }}
    >
      {cerrado ? 'Abrir ▾' : 'Minimizar ▴'}
    </button>
  )
  return [cerrado, boton]
}

// ---------- Ganancia por producto (idea de Escalafy) ----------
// Cuánto dejó cada producto en el período: lo cobrado menos material, packaging y comisión de MP/ML.
// Más el ritmo de venta de los últimos 30 días y en cuántos días se queda sin stock a ese ritmo.
const PERIODOS_GP = [
  ['7d', '7 días'],
  ['mes', 'Este mes'],
  ['mesAnt', 'Mes anterior'],
  ['todo', 'Todo'],
]
function rangoGP(per, today) {
  const mk = today.slice(0, 7)
  if (per === '7d') return [addDays(today, -6), today]
  if (per === 'mes') return [`${mk}-01`, today]
  if (per === 'mesAnt') {
    const [y, m] = mk.split('-').map(Number)
    const pk = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
    return [`${pk}-01`, `${pk}-31`]
  }
  return [null, null]
}
const ORDENES_GP = [
  ['ganancia', 'Ganancia'],
  ['unidades', 'Unidades'],
  ['margen', 'Margen'],
  ['diasStock', 'Se agota antes'],
]
function GananciaPorProducto() {
  const { state } = useApp()
  const { sales, products, settings, webOrders } = state
  const [cerrado, botonPlegar] = usePlegado('sanzo_ganancia_cerrada')
  const [per, setPer] = useState('mes')
  const [orden, setOrden] = useState('ganancia')
  const today = todayISO()
  const pack = useMemo(() => packagingPerLine(settings), [settings])
  const filas = useMemo(() => {
    const [from, to] = rangoGP(per, today)
    const rows = gananciaPorProducto({ sales, products, rate: settings.exchangeRate, pack, settings, webOrders: webOrders || [], from, to, today })
    const val = (r) => (orden === 'diasStock' ? -(r.diasStock ?? Infinity) : r[orden])
    return rows.sort((a, b) => val(b) - val(a))
  }, [sales, products, settings, webOrders, per, orden, pack, today])
  const tot = filas.reduce((a, r) => ({ ventas: a.ventas + r.ventas, ganancia: a.ganancia + r.ganancia, unidades: a.unidades + r.unidades }), { ventas: 0, ganancia: 0, unidades: 0 })
  const maxG = Math.max(1, ...filas.map((r) => Math.abs(r.ganancia)))
  const dias = (d) => (d === null ? '—' : d === Infinity ? 'sin ventas' : d < 1 ? 'hoy' : `${Math.round(d)} días`)
  const tonoDias = (d) => (d !== null && d !== Infinity && d <= 14 ? 'neg' : '')
  return (
    <div className="card mt-24 ganancia-producto" style={{ marginBottom: 24 }}>
      <div className="card-head" style={cerrado ? { marginBottom: 0 } : undefined}>
        <div>
          <div className="card-title">Ganancia por producto</div>
          <div className="card-sub">Lo cobrado menos material, packaging y comisión de Mercado Pago / ML. Sin publicidad (eso está en Neto por combo del Inicio).</div>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {!cerrado && PERIODOS_GP.map(([v, l]) => (
            <button key={v} type="button" className={`chip-toggle ${per === v ? 'on' : ''}`} onClick={() => setPer(v)}>
              {l}
            </button>
          ))}
          {!cerrado && <select className="select" value={orden} onChange={(e) => setOrden(e.target.value)} title="Ordenar por">
            {ORDENES_GP.map(([v, l]) => (
              <option key={v} value={v}>
                Ordenar: {l}
              </option>
            ))}
          </select>}
          {botonPlegar}
        </div>
      </div>
      {cerrado ? null : filas.length === 0 ? (
        <div className="muted small">No hay ventas en este período.</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="num">Unidades</th>
                <th className="num">Cobrado</th>
                <th className="num">Material</th>
                <th className="num">Packaging</th>
                <th className="num">Comisión</th>
                <th className="num">Ganancia</th>
                <th className="num">Por unidad</th>
                <th className="num">Margen</th>
                <th className="num" title="Promedio de los últimos 30 días (los kits también gastan sus piezas)">Se venden por día</th>
                <th className="num" title="Stock de hoy dividido lo que se vende por día">Se agota en</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((r) => (
                <tr key={r.id}>
                  <td className="strong">
                    {r.nombre}
                    {r.sinCosto && <span className="small muted" title="Este producto no tiene costo cargado: la ganancia sale inflada"> · sin costo</span>}
                    <div className="gp-barra">
                      <span className={r.ganancia >= 0 ? 'pos' : 'neg'} style={{ width: `${(Math.abs(r.ganancia) / maxG) * 100}%` }} />
                    </div>
                  </td>
                  <td className="num">{fmtNum(r.unidades)}</td>
                  <td className="num">{fmtARS(r.ventas)}</td>
                  <td className="num neg">{r.costo ? `− ${fmtARS(r.costo)}` : '—'}</td>
                  <td className="num neg">{r.packaging ? `− ${fmtARS(r.packaging)}` : '—'}</td>
                  <td className="num neg">{r.comision ? `− ${fmtARS(r.comision)}` : '—'}</td>
                  <td className={`num strong ${r.ganancia >= 0 ? 'pos' : 'neg'}`}>{fmtARS(r.ganancia)}</td>
                  <td className="num">{r.unidades ? fmtARS(r.gananciaUnidad) : '—'}</td>
                  <td className="num">{r.ventas ? fmtPct(r.margen, 0) : '—'}</td>
                  <td className="num">{r.porDia ? r.porDia.toLocaleString('es-AR', { maximumFractionDigits: 1 }) : '—'}</td>
                  <td className={`num ${tonoDias(r.diasStock)}`}>{dias(r.diasStock)}</td>
                </tr>
              ))}
              <tr className="lineas-total">
                <td>Total</td>
                <td className="num">{fmtNum(tot.unidades)}</td>
                <td className="num">{fmtARS(tot.ventas)}</td>
                <td colSpan={3} />
                <td className={`num ${tot.ganancia >= 0 ? 'pos' : 'neg'}`}>{fmtARS(tot.ganancia)}</td>
                <td />
                <td className="num">{tot.ventas ? fmtPct((tot.ganancia / tot.ventas) * 100, 0) : '—'}</td>
                <td colSpan={2} />
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ---------- Se compran juntos (cross-sell, idea de Escalafy) ----------
function SeCompranJuntos() {
  const { state } = useApp()
  const [cerrado, botonPlegar] = usePlegado('sanzo_juntos_cerrada')
  const pares = useMemo(() => seCompranJuntos(state.sales, state.webOrders || [], state.products).slice(0, 8), [state.sales, state.webOrders, state.products])
  if (!pares.length) return null
  const max = pares[0].veces
  return (
    <div className="card juntos" style={{ marginBottom: 24 }}>
      <div className="card-head" style={cerrado ? { marginBottom: 0 } : undefined}>
        <div>
          <div className="card-title">Se compran juntos</div>
          <div className="card-sub">Qué productos van en la misma compra. Sirve para armar combos y para sugerir en el carrito.</div>
        </div>
        {botonPlegar}
      </div>
      {!cerrado && <div className="juntos-lista">
        {pares.map((p) => (
          <div key={p.a + p.b} className="juntos-fila">
            <span className="strong">{p.a} + {p.b}</span>
            <div className="gp-barra" style={{ maxWidth: 'none', flex: 1 }}>
              <span style={{ width: `${(p.veces / max) * 100}%` }} />
            </div>
            <span className="small">
              {fmtNum(p.veces)} {p.veces === 1 ? 'vez' : 'veces'} · {Math.round(p.pctA)}% de los que llevan {p.a.toLowerCase()} · {Math.round(p.pctB)}% de los que llevan {p.b.toLowerCase()}
            </span>
          </div>
        ))}
      </div>}
    </div>
  )
}
