// Buscador global (Ctrl+K o Ctrl+F): secciones, productos, clientes y pedidos. Idea de Escalafy, código propio.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { fmtARS, fmtDate } from '../utils/format.js'

export const BUSCAR_VENTAS_KEY = 'sanzo_buscar_ventas'
const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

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
    const pedidos = new Map((state.webOrders || []).map((o) => [o.id, o]))
    const vistas = new Set()
    const ventas = [...state.sales].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    for (const s of ventas) {
      const o = s.webOrderId ? pedidos.get(s.webOrderId) : null
      const k = s.webOrderId || `${s.clientName}|${s.date}`
      if (vistas.has(k)) continue
      const texto = sinTildes(`${s.clientName} ${s.clientHandle} ${s.clientPhone} ${o?.numero} ${o?.cliente?.nombre} ${o?.cliente?.celular} ${o?.cliente?.email} ${s.nota} ${s.notes}`)
      if (!texto.includes(t)) continue
      vistas.add(k)
      const nombre = o?.cliente?.nombre || s.clientName || (s.clientHandle ? `@${s.clientHandle}` : 'Sin nombre')
      const buscar = o?.numero || s.clientName || s.clientHandle || q
      out.push({
        tipo: 'Venta',
        titulo: `${nombre}${o?.numero ? ` · ${o.numero}` : ''}`,
        sub: `${fmtDate(s.date)} · ${s.channel || ''}`,
        ir: () => {
          sessionStorage.setItem(BUSCAR_VENTAS_KEY, buscar)
          onNavigate('ventas')
        },
      })
      if (out.length > 30) break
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
