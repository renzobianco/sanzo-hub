// Inicio: qué hay que reponer. Mira cuánto se vendió en los últimos 14 días y calcula para cuántos días alcanza.
import { useApp } from '../context/AppContext.jsx'
import { fmtNum, todayISO, toISO, parseISO } from '../utils/format.js'

const DIAS_MIRADOS = 14
const AVISAR_CON = 10 // días de stock que quedan

export default function AvisoStock({ navigate }) {
  const { state } = useApp()
  const d = parseISO(todayISO())
  d.setDate(d.getDate() - (DIAS_MIRADOS - 1))
  const desde = toISO(d)
  const vendidas = {}
  for (const s of state.sales) if (s.date >= desde) vendidas[s.productId] = (vendidas[s.productId] || 0) + (Number(s.qty) || 0)
  const reponer = state.products
    .filter((p) => Number(p.initialStock) > 0 || vendidas[p.id])
    .map((p) => {
      const stock = Math.max(0, Number(p.stock) || 0)
      const porDia = (vendidas[p.id] || 0) / DIAS_MIRADOS
      return { id: p.id, nombre: p.name, stock, dias: porDia ? Math.floor(stock / porDia) : null }
    })
    .filter((p) => p.stock < (Number(state.settings.stockThreshold) || 0) || (p.dias !== null && p.dias <= AVISAR_CON))
    .sort((a, b) => (a.dias ?? 999) - (b.dias ?? 999))
  if (!reponer.length) return null
  return (
    <button type="button" className="aviso-stock" onClick={() => navigate('productos')} title="Ir a Productos y stock">
      <b>📦 Hay que reponer:</b>
      {reponer.map((p) => (
        <span key={p.id}>
          {p.nombre}: {p.stock === 0 ? 'no queda' : `${p.stock === 1 ? 'queda' : 'quedan'} ${fmtNum(p.stock)}`}
          {p.stock > 0 && p.dias !== null && <em> (para {p.dias < 1 ? 'menos de 1 día' : `unos ${p.dias} ${p.dias === 1 ? 'día' : 'días'}`})</em>}
        </span>
      ))}
    </button>
  )
}
