// ¿Me tiene que pagar cuando venga? Una sola regla para Ventas, 4 Avisar → Retiros y el Calendario (Clientes),
// así en todos lados dice lo mismo. Santino, 2026-12-12: "que aparezca bien claro si me tiene que pagar o no".
import { fmtARS } from '../utils/format.js'

const medioDe = (g) => {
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
    <span className={`cobro-chip ${c.falta ? 'falta' : c.dudoso ? 'dudoso' : 'ok'} ${grande ? 'grande' : ''}`} title={c.falta ? 'Cobrale cuando venga a buscarlo' : c.texto}>
      {c.texto}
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
