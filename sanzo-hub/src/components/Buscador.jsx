// Buscador global (Ctrl+K o Ctrl+F): secciones, productos, clientes y pedidos. Idea de Escalafy, código propio.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { armarCompras, etapaDe } from '../lib/compras.js'
import { fmtARS, fmtDate } from '../utils/format.js'
import { irARubroDe, rubrosDe, rubrosDePedido } from '../lib/rubro.js'
import { nombreProducto } from '../lib/nombreProducto.js'

export const BUSCAR_VENTAS_KEY = 'sanzo_buscar_ventas'
/** Cada palabra buscada tiene que estar, en cualquier orden: «yesica benitez» encuentra a «Benítez, Yésica Noemí». */
export const coincide = (texto, buscado) => {
  const t = sinTildes(texto)
  return sinTildes(buscado).split(/\s+/).filter(Boolean).every((p) => t.includes(p))
}
export const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Buscador({ nav, onNavigate }) {
  const { state } = useApp()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const inputRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault()
        setOpen(true)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (open) {
      setQ('')
      setSel(0)
      setTimeout(() => inputRef.current?.focus(), 0)
    }
  }, [open])

  const resultados = useMemo(() => {
    const t = sinTildes(q.trim())
    if (!t) return nav.map((n) => ({ tipo: 'Sección', titulo: n.label, ir: () => onNavigate(n.key) })).slice(0, 8)
    const out = []
    for (const n of nav) if (sinTildes(n.label).includes(t)) out.push({ tipo: 'Sección', titulo: n.label, ir: () => onNavigate(n.key) })
    for (const p of state.products) if (sinTildes(p.name).includes(t)) out.push({ tipo: 'Producto', titulo: p.name, sub: `Stock ${p.stock ?? '—'} · ${fmtARS(p.priceARS)}`, ir: () => onNavigate('productos') })
    // Ventas: por cliente, @, celular, número de pedido o nota. Una por compra.
    // Muestra qué pidió y en qué anda, también las ya enviadas o entregadas (Santino, 2026-12-23).
    const productName = (id) => nombreProducto(state.products, id, '—')
    for (const g of armarCompras(state.sales, state.webOrders || [], productName)) {
      const lleva = g.items.map((it) => `${it.cant > 1 ? `${it.cant}× ` : ''}${it.nombre}${it.opcion ? ` (${it.opcion})` : ''}`).join(' + ')
      const o = g.pedido
      const texto = `${g.nombre} ${g.lineas.map((s) => `${s.clientName || ''} ${s.clientHandle || ''} ${s.clientPhone || ''} ${s.notes || ''}`).join(' ')} ${o?.numero || ''} ${g.celular} ${g.email} ${g.nota}`
      if (!coincide(texto, t)) continue
      const buscar = o?.numero || g.nombre || g.handle || q
      out.push({
        tipo: 'Venta',
        titulo: `${g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')}${o?.numero ? ` · ${o.numero}` : ''}`,
        sub: `${etapaDe(g)} · ${fmtDate(g.date)} · ${g.canal || ''}`,
        pide: lleva,
        ir: () => {
          sessionStorage.setItem(BUSCAR_VENTAS_KEY, buscar)
          irARubroDe(rubrosDe(g.lineas))
          onNavigate('ventas')
        },
      })
      if (out.length > 30) break
    }
    // Pedidos web que no llegaron a ser venta (sin pagar, cancelados): también se buscan, para saber por qué no están en Ventas.
    const conVenta = new Set(state.sales.map((s) => s.webOrderId).filter(Boolean))
    for (const o of state.webOrders || []) {
      if (conVenta.has(o.id) || !coincide(`${o.numero || ''} ${o.cliente?.nombre || ''} ${o.cliente?.celular || ''} ${o.cliente?.email || ''}`, t)) continue
      out.push({
        tipo: 'Pedido web',
        titulo: `${o.cliente?.nombre || 'Sin nombre'}${o.numero ? ` · ${o.numero}` : ''}`,
        sub: o.estado === 'cancelado' ? 'Cancelado' : o.aplicado ? 'La venta ya no está cargada' : 'Sin confirmar la venta',
        pide: (o.items || []).map((it) => `${it.cantidad > 1 ? `${it.cantidad}× ` : ''}${it.nombre}${it.opcion ? ` (${it.opcion})` : ''}`).join(' + '),
        ir: () => {
          irARubroDe(rubrosDePedido(o))
          onNavigate('web')
        },
      })
    }
    return out.slice(0, 30)
  }, [q, nav, state.products, state.sales, state.webOrders, onNavigate])

  if (!open) return null
  const elegir = (r) => {
    setOpen(false)
    r?.ir()
  }
  return (
    <div className="buscador-fondo" onMouseDown={() => setOpen(false)}>
      <div className="buscador" onMouseDown={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="buscador-input"
          placeholder="Buscar ventas, clientes, pedidos, productos, secciones…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setSel(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setSel((i) => Math.min(resultados.length - 1, i + 1))
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault()
              setSel((i) => Math.max(0, i - 1))
            }
            if (e.key === 'Enter') elegir(resultados[sel])
          }}
        />
        <div className="buscador-lista">
          {resultados.length === 0 && <div className="muted small" style={{ padding: 14 }}>Nada con “{q}”.</div>}
          {resultados.map((r, i) => (
            <button key={i} type="button" className={`buscador-item ${i === sel ? 'on' : ''}`} onMouseEnter={() => setSel(i)} onClick={() => elegir(r)}>
              <span className="buscador-tipo">{r.tipo}</span>
              <span className="buscador-titulo">{r.titulo}</span>
              {r.sub && <span className="buscador-sub">{r.sub}</span>}
              {r.pide && <span className="buscador-pide">{r.pide}</span>}
            </button>
          ))}
        </div>
        <div className="buscador-pie small muted">↑↓ para moverte · Enter para abrir · Esc para cerrar · Ctrl+K para abrirlo desde cualquier lado</div>
      </div>
    </div>
  )
}

/** Botón chico para abrirlo con el mouse. */
export function abrirBuscador() {
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
}
