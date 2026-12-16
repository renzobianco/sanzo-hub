// ¿Me tiene que pagar cuando venga? Una sola regla para Ventas, 4 Avisar → Retiros y el Calendario (Clientes),
// así en todos lados dice lo mismo. Santino, 2026-12-12: "que aparezca bien claro si me tiene que pagar o no".
import { useApp } from '../context/AppContext.jsx'
import { fmtARS } from '../utils/format.js'
import { DESCUENTO_TRANSFERENCIA } from './sinPagar.js'

// Lo cambiaron a mano (CambiarPago): manda lo que dice la venta, no lo que había elegido en la web.
const pagoCambiado = (g) => (g.lineas || []).some((s) => s.pagoCambiado)

const medioDe = (g) => {
  if (pagoCambiado(g)) return g.pago || ''
  const o = g.pedido
  if (o?.medioPago === 'efectivo') return 'Efectivo'
  if (o?.medioPago === 'transferencia') return 'Transferencia'
  if (o && (o.pagoOnline || o.pago?.medio)) return o.pago?.medio === 'mercadolibre' ? 'Mercado Libre' : 'Mercado Pago'
  return g.pago || ''
}

/**
 * { falta, texto, corto, medio }: `falta` = todavía tiene que pagar (efectivo al retirar, o señó y falta el resto).
 * Cuando ya lo retiró se da por cobrado.
 */
export function cobroDe(g) {
  const medio = medioDe(g)
  const senado = (g.lineas || []).some((s) => s.status === 'Señado')
  const efectivo = medio === 'Efectivo'
  if (g.retiradoEl) return { falta: false, medio, texto: `✓ Pagó${medio ? ` · ${medio}` : ''}`, corto: '✓' }
  if (senado) return { falta: true, medio, texto: `💵 Señó: cobrale el resto${medio ? ` (${medio})` : ''}`, corto: '💵' }
  if (efectivo) return { falta: true, medio, texto: `💵 Te tiene que pagar ${fmtARS(g.total)}`, corto: '💵' }
  if (!medio) return { falta: false, medio, texto: '¿Cómo pagó? Sin medio de pago cargado', corto: '?', dudoso: true }
  return { falta: false, medio, texto: `✓ Ya pagó · ${medio}`, corto: '✓' }
}

/** Chip listo para poner al lado del nombre. `grande`: más visible (filas de Retiros y modal del Calendario). */
export function ChipCobro({ g, grande = false }) {
  const c = cobroDe(g)
  return (
    <CambiarPago g={g}>
      <span className={`cobro-chip ${c.falta ? 'falta' : c.dudoso ? 'dudoso' : 'ok'} ${grande ? 'grande' : ''}`}>{c.texto}</span>
    </CambiarPago>
  )
}

// ---- Cambiar cómo pagó: dijo que pagaba de una forma y al final pagó de otra (Santino, 2026-12-15) ----
const centavos = (n) => Math.round(n * 100) / 100
const MEDIO_WEB = { Efectivo: 'efectivo', Transferencia: 'transferencia', 'Mercado Pago': 'mp' }

/** Cuánto sale la compra sin el descuento por transferencia, y cuánto con él (en pesos redondos, como en la web). */
function montosDe(g) {
  const lleno = Math.round(g.lineas.reduce((a, s) => a + ((Number(s.qty) || 0) * (Number(s.unitPrice) || 0) + (Number(s.shipping) || 0)) / (s.factorTransf || 1), 0))
  return { lleno, transferencia: lleno - Math.round(lleno * DESCUENTO_TRANSFERENCIA) }
}

/**
 * Envuelve el cartel de cobro: al tocarlo se elige cómo pagó. Sirve para cualquier pedido, venga como venga
 * (efectivo, transferencia, Mercado Pago, etc.) — por ejemplo si rechazó el Mercado Pago y terminó pagando
 * por transferencia. Cambia el medio y el precio en las ventas y en el pedido web, así el total, la comisión
 * y la etiqueta quedan bien.
 */
export function CambiarPago({ g, children }) {
  const { updateSale, updateItem, notify } = useApp()
  const medio = medioDe(g)
  const senado = (g.lineas || []).some((s) => s.status === 'Señado')
  if (senado) return children
  const { lleno, transferencia } = montosDe(g)

  const cambiar = (nuevo) => {
    if (nuevo === medio) return
    const factor = nuevo === 'Transferencia' && lleno > 0 ? transferencia / lleno : 1
    for (const s of g.lineas) {
      const previo = s.factorTransf || 1
      updateSale(s.id, {
        payment: nuevo,
        pagoCambiado: true,
        factorTransf: factor,
        unitPrice: centavos(((Number(s.unitPrice) || 0) / previo) * factor),
        shipping: centavos(((Number(s.shipping) || 0) / previo) * factor),
      })
    }
    if (g.pedido) {
      updateItem('webOrders', g.pedido.id, (o) => {
        const total = (Number(o.total) || 0) + (Number(o.descuentoTransferencia) || 0)
        const descuento = nuevo === 'Transferencia' ? Math.round(total * DESCUENTO_TRANSFERENCIA) : 0
        // `manual` = sin comisión de Mercado Pago (ver pagaComision en rinde.js).
        return { medioPago: MEDIO_WEB[nuevo], pagoOnline: nuevo === 'Mercado Pago', total: total - descuento, descuentoTransferencia: descuento, pago: { ...o.pago, manual: nuevo !== 'Mercado Pago' } }
      })
    }
    notify(nuevo === 'Efectivo' ? `Vuelve a efectivo: ${fmtARS(lleno)}` : `Pagó con ${nuevo}: ${fmtARS(nuevo === 'Transferencia' ? transferencia : lleno)}`)
  }

  return (
    <span className="cambiar-pago" title="Tocá para cambiar cómo pagó">
      {children}
      <select value={medio} onChange={(e) => cambiar(e.target.value)} aria-label="Cómo pagó">
        <option value="Efectivo">💵 Efectivo al retirar · {fmtARS(lleno)}</option>
        <option value="Transferencia">🏦 Ya pagó por transferencia (3% off) · {fmtARS(transferencia)}</option>
        <option value="Mercado Pago">💳 Ya pagó por Mercado Pago · {fmtARS(lleno)}</option>
        {!MEDIO_WEB[medio] && <option value={medio}>{medio || 'Sin medio de pago'}</option>}
      </select>
    </span>
  )
}

/** Nota interna del pedido (la del lápiz en Ventas) y las notas de la venta, para que se vean en todos los pasos. */
export function NotasPedido({ g }) {
  const notas = [g.nota, ...(g.notas || [])].filter(Boolean)
  if (!notas.length) return null
  return (
    <div className="pedido-notas">
      {notas.map((n, i) => (
        <div key={i} className="pedido-nota">📝 {n}</div>
      ))}
    </div>
  )
}
