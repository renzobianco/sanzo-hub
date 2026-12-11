import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { MoneyInput } from './ui/Primitives.jsx'
import { IconPlus, IconX } from './ui/Icons.jsx'
import { fmtARS, fmtPct, uid } from '../utils/format.js'
import { num, lineOfProduct } from '../utils/calc.js'
import { comisionesMP } from '../lib/rinde.js'

// ---------- Calculadora por capas ----------
// Precio de venta menos cada costo apilado (producto, stickers, bolsa…), la comisión y la publicidad por compra.
// Es un simulador: no toca las ventas ni los gastos. Queda guardado por producto en settings.calculadora.
const COLORES = ['#c98a5e', '#7d9fc4', '#b58ac0', '#d9a53a', '#5fa8a0', '#cf7287', '#9c9a62', '#8f8a82']
const COLOR_COMISION = '#6f7a85'
const COLOR_ADS = '#c0604a'
const COLOR_GANANCIA = '#6b8f5e'
const plata = (v) => fmtARS(Math.round(v)).replace(/,00$/, '')
const porUnidad = (c) => num(c.total) / (num(c.cantidad) || 1)
// Promos: cuántas unidades se lleva y cuántas paga.
const PROMOS = [
  { key: '1', label: 'Sin promo', lleva: 1, paga: 1 },
  { key: '2x1', label: '2x1', lleva: 2, paga: 1 },
  { key: '3x2', label: '3x2', lleva: 3, paga: 2 },
  { key: 'otra', label: 'Otra' },
]

// El % que Mercado Pago se quedó de verdad en las últimas ventas aprobadas (lo informa MP en cada pago).
function comisionDeVerdad(webOrders) {
  const pagos = (webOrders || [])
    .map((o) => o.pago)
    .filter((p) => p?.estado === 'approved' && typeof p.comisionReal === 'number' && p.comisionReal < num(p.monto))
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)))
    .slice(0, 20)
  const monto = pagos.reduce((a, p) => a + num(p.monto), 0)
  return monto > 0 ? { pct: Math.round((pagos.reduce((a, p) => a + p.comisionReal, 0) / monto) * 10000) / 100, ventas: pagos.length } : null
}

function deCero(producto, settings) {
  const capas = [{ id: uid(), nombre: producto.name, total: Math.round(num(producto.costUSD) * num(settings.exchangeRate)), cantidad: 1, on: true }]
  for (const i of settings.insumos || []) {
    if (i.linea !== lineOfProduct(producto.id) || !num(i.costoUnitario)) continue
    capas.push({ id: uid(), nombre: i.nombre, total: Math.round(num(i.costoUnitario) * (num(i.cantidadPorUnidad) || 1)), cantidad: 1, on: true })
  }
  // comisionManual null = la real de tus ventas; un número = la que escribiste a mano.
  return { precio: num(producto.priceARS), publicidad: '', comisionManual: null, promo: '1', descuento: '', capas }
}

export default function CalculadoraCapas() {
  const { state } = useApp()
  const [productId, setProductId] = useState('chapita')
  // Minimizada o no: cada compu se acuerda.
  const [abierta, setAbierta] = useState(() => localStorage.getItem('sanzo_calc_cerrada') !== '1')
  const alternar = () => {
    localStorage.setItem('sanzo_calc_cerrada', abierta ? '1' : '0')
    setAbierta(!abierta)
  }
  const producto = state.products.find((p) => p.id === productId) || state.products[0]
  if (!producto) return null
  return (
    <div className="card mb-16">
      <div className="card-head" style={{ marginBottom: abierta ? 12 : 0, alignItems: 'center' }}>
        <div>
          <div className="card-title">¿Cuánto gano por cada venta?</div>
          {abierta && <div className="card-sub">Sumá los costos capa por capa, destildá o cambiá lo que quieras y mirá cómo queda. Es una prueba: no cambia tus ventas ni tus gastos.</div>}
        </div>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
        {abierta && (
        <select className="select" style={{ width: 'auto' }} value={producto.id} onChange={(e) => setProductId(e.target.value)} aria-label="Producto">
          {state.products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={alternar} aria-expanded={abierta}>
          {abierta ? 'Minimizar ▴' : 'Abrir ▾'}
        </button>
        </div>
      </div>
      {abierta && <Cuenta key={producto.id} producto={producto} />}
    </div>
  )
}

function Cuenta({ producto }) {
  const { state, updateSettings } = useApp()
  const [d, setD] = useState(() => state.settings.calculadora?.[producto.id] || deCero(producto, state.settings))
  const pendiente = useRef(null)
  const guardar = useRef(null)
  guardar.current = (data) => updateSettings({ calculadora: { ...(state.settings.calculadora || {}), [producto.id]: data } })

  // Se guarda un ratito después de dejar de escribir (y al cambiar de producto o de sección).
  const cambiar = (next) => {
    setD(next)
    pendiente.current = next
  }
  useEffect(() => {
    if (!pendiente.current) return
    const t = setTimeout(() => {
      guardar.current(pendiente.current)
      pendiente.current = null
    }, 900)
    return () => clearTimeout(t)
  }, [d])
  useEffect(() => () => pendiente.current && guardar.current(pendiente.current), [])

  const capa = (id, patch) => cambiar({ ...d, capas: d.capas.map((c) => (c.id === id ? { ...c, ...patch } : c)) })

  const promo = PROMOS.find((p) => p.key === d.promo) || PROMOS[0]
  const entero = (v) => Math.max(1, Math.round(num(v)) || 1)
  const lleva = promo.lleva ?? entero(d.lleva)
  const paga = promo.paga ?? Math.min(lleva, entero(d.paga))
  const descuento = Math.min(100, Math.max(0, num(d.descuento)))
  const hayPromo = lleva > 1 || descuento > 0
  // La publicidad con promo o descuento se guarda aparte: no pisa la de la venta normal.
  const campoPubli = hayPromo ? 'publicidadPromo' : 'publicidad'
  const publicidad = num(d[campoPubli])
  const precioLista = num(d.precio)
  const precio = precioLista * paga * (1 - descuento / 100) // lo que paga el cliente en la compra
  // La mayoría de los costos van por unidad; algunos (la bolsa del envío) una sola vez por compra.
  const veces = (c) => (c.porCompra ? 1 : lleva)
  const costoCapa = (c) => porUnidad(c) * veces(c)
  const costos = d.capas.reduce((a, c) => a + (c.on ? costoCapa(c) : 0), 0)
  const real = comisionDeVerdad(state.webOrders)
  // Sin ventas con el dato todavía: crédito + IVA.
  const pctComision = d.comisionManual ?? real?.pct ?? Math.round(comisionesMP(state.settings).credito * 1.21 * 100) / 100
  const comision = (precio * num(pctComision)) / 100
  const techo = precio - costos - comision // lo máximo que se puede gastar en publicidad por compra
  const ganancia = techo - publicidad
  const ideal = Math.max(0, techo) * 0.7
  const estado = ganancia < 0 ? ['Pierde plata', 'rojo'] : publicidad <= ideal ? ['Rentable', 'verde'] : ['Justo', 'amarillo']
  const pos = techo > 0 ? Math.min(100, (publicidad / (techo * 1.5)) * 100) : 100

  const partes = [
    ...d.capas.map((c, i) => ({ id: c.id, nombre: c.nombre || 'Sin nombre', valor: c.on ? costoCapa(c) : 0, color: COLORES[i % COLORES.length] })),
    { id: 'comision', nombre: 'Comisión', valor: comision, color: COLOR_COMISION },
    { id: 'ads', nombre: 'Publicidad', valor: publicidad, color: COLOR_ADS },
    { id: 'ganancia', nombre: 'Te queda', valor: Math.max(0, ganancia), color: COLOR_GANANCIA },
  ].filter((p) => p.valor > 0)
  const total = Math.max(precio, partes.reduce((a, p) => a + p.valor, 0)) || 1

  return (
    <div className="capas">
      <label className="capas-fila capas-precio">
        <span className="strong">Precio de venta</span>
        <MoneyInput value={d.precio} onChange={(e) => cambiar({ ...d, precio: e.target.value })} />
      </label>

      <div className="capas-promo">
        <div className="segmented">
          {PROMOS.map((p) => (
            <button type="button" key={p.key} className={promo.key === p.key ? 'active' : ''} onClick={() => cambiar({ ...d, promo: p.key, ...(p.key === 'otra' && { lleva: d.lleva || lleva, paga: d.paga || paga }) })}>
              {p.label}
            </button>
          ))}
        </div>
        {promo.key === 'otra' && (
          <>
            <label>
              Se lleva
              <input className="input" type="number" min="1" value={d.lleva ?? 1} onChange={(e) => cambiar({ ...d, lleva: e.target.value })} />
            </label>
            <label>
              paga
              <input className="input" type="number" min="1" value={d.paga ?? 1} onChange={(e) => cambiar({ ...d, paga: e.target.value })} />
            </label>
          </>
        )}
        <label>
          Descuento %
          <input className="input" type="number" min="0" max="100" placeholder="0" value={d.descuento ?? ''} onChange={(e) => cambiar({ ...d, descuento: e.target.value })} />
        </label>
      </div>
      {hayPromo && (
        <div className="small">
          El cliente se lleva <strong>{lleva}</strong> y paga <strong>{plata(precio)}</strong>
          {lleva > 1 && <span className="muted"> ({plata(precio / lleva)} cada una)</span>}
        </div>
      )}

      <div className="capas-titulos small muted">
        <span>Costo</span>
        <span>Pagué en total</span>
        <span>Me vinieron</span>
        <span>Por compra</span>
      </div>
      {d.capas.map((c, i) => (
        <div className={`capas-capa ${c.on ? '' : 'apagada'}`} key={c.id}>
          <div className="capas-nombre">
            <input type="checkbox" checked={c.on} onChange={(e) => capa(c.id, { on: e.target.checked })} aria-label={`Contar ${c.nombre}`} style={{ accentColor: COLORES[i % COLORES.length] }} />
            <input className="input" placeholder="Ej: Stickers" value={c.nombre} onChange={(e) => capa(c.id, { nombre: e.target.value })} aria-label="Nombre del costo" />
          </div>
          <MoneyInput value={c.total} onChange={(e) => capa(c.id, { total: e.target.value })} aria-label="Pagué en total" />
          <input className="input" type="number" min="1" value={c.cantidad} onChange={(e) => capa(c.id, { cantidad: e.target.value })} aria-label="Cuántos vinieron" />
          <span className="capas-valor">
            {plata(costoCapa(c))}
            {lleva > 1 && (
              <button
                type="button"
                className="capas-veces"
                onClick={() => capa(c.id, { porCompra: !c.porCompra })}
                title={c.porCompra ? 'Va una sola vez por compra. Tocá si va una por unidad.' : 'Va una por unidad. Tocá si va una sola por compra (ej. la bolsa).'}
              >
                ×{veces(c)}
              </button>
            )}
          </span>
          <button type="button" className="btn btn-icon" onClick={() => cambiar({ ...d, capas: d.capas.filter((x) => x.id !== c.id) })} aria-label={`Sacar ${c.nombre}`}>
            <IconX style={{ width: 14, height: 14 }} />
          </button>
        </div>
      ))}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-soft btn-sm" onClick={() => cambiar({ ...d, capas: [...d.capas, { id: uid(), nombre: '', total: '', cantidad: 1, on: true }] })}>
          <IconPlus /> Agregar capa
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => cambiar({ ...deCero(producto, state.settings), publicidad: d.publicidad, publicidadPromo: d.publicidadPromo })}>
          Volver a empezar
        </button>
      </div>

      <div className="capas-extra">
        <label className="capas-fila">
          <span>Publicidad estimada por compra{hayPromo ? ' con esta promo' : ''}</span>
          <MoneyInput value={d[campoPubli] ?? ''} onChange={(e) => cambiar({ ...d, [campoPubli]: e.target.value })} placeholder="Ej: 4000" />
        </label>
        <label className="capas-fila">
          <span>Comisión de Mercado Pago (%) · {plata(comision)}</span>
          <input className="input" type="number" min="0" step="0.01" value={pctComision} onChange={(e) => cambiar({ ...d, comisionManual: e.target.value })} />
        </label>
        <div className="small muted">
          {d.comisionManual == null && real ? `Es lo que Mercado Pago te cobró de verdad en tus últimas ${real.ventas} ventas. ` : ''}
          Si te pagan por transferencia o en efectivo, poné 0.
          {d.comisionManual != null && real && (
            <>
              {' '}
              <button type="button" className="link-btn small" onClick={() => cambiar({ ...d, comisionManual: null })}>
                Usar la real ({String(real.pct).replace('.', ',')} %)
              </button>
            </>
          )}
        </div>
      </div>

      <div className="capas-resultado">
        <div className="row between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <div className="small muted">{ganancia >= 0 ? 'Te queda por cada compra' : 'Perdés por cada compra'}</div>
            <div className={`capas-ganancia ${ganancia >= 0 ? 'pos' : 'neg'}`}>
              {plata(Math.abs(ganancia))}
              {precio > 0 && ganancia >= 0 && <span className="muted small"> · {fmtPct((ganancia / precio) * 100, 0)} de lo que paga</span>}
            </div>
          </div>
          <span className={`rentable-estado ${estado[1]}`}>{estado[0]}</span>
        </div>

        <div className="capas-pila" aria-hidden>
          {partes.map((p) => (
            <span key={p.id} style={{ width: `${(p.valor / total) * 100}%`, background: p.color }} title={`${p.nombre}: ${plata(p.valor)}`} />
          ))}
        </div>
        <div className="capas-leyenda small">
          {partes.map((p) => (
            <span key={p.id}>
              <i style={{ background: p.color }} />
              {p.nombre} <b>{plata(p.valor)}</b>
            </span>
          ))}
        </div>

        <div className="small strong" style={{ margin: '16px 0 8px' }}>
          ¿Es rentable la publicidad?
        </div>
        <div className="rentable-barra" title="Verde: ideal · Amarillo: justo · Rojo: pierde">
          <span style={{ width: `${(0.7 / 1.5) * 100}%` }} className="z-verde" />
          <span style={{ width: `${(0.3 / 1.5) * 100}%` }} className="z-amarillo" />
          <span style={{ width: `${(0.5 / 1.5) * 100}%` }} className="z-rojo" />
          <i style={{ left: `${pos}%` }} />
        </div>
        <div className="rentable-limites small">
          <span>
            Ideal: hasta <b>{plata(ideal)}</b> por compra
          </span>
          <span>
            Máximo: <b>{plata(Math.max(0, techo))}</b>
          </span>
        </div>
      </div>
    </div>
  )
}
