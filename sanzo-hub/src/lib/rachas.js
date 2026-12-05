// Rachas del Inicio (pedido de Santino, 5 dic 2026): semanas seguidas publicando contenido,
// semanas seguidas vendiendo y días seguidos con ventas. La semana va de lunes a domingo.
// Si la semana (o el día) en curso todavía no cumplió, la racha sigue viva desde la anterior: se muestra "falta esta semana".
import { addDays } from '../utils/format.js'
import { CONTENT_BUFFERED_STATUSES } from '../utils/calc.js'

const lunesDe = (iso) => {
  const d = new Date(`${iso}T12:00:00`)
  const dia = (d.getDay() + 6) % 7 // lunes = 0
  return addDays(iso, -dia)
}

/** Racha de períodos seguidos (claves ordenables) que cumplen. paso(k) da el período anterior. */
function racha(cumplen, actual, paso) {
  const hechaAhora = cumplen.has(actual)
  let n = 0
  let k = hechaAhora ? actual : paso(actual)
  while (cumplen.has(k)) {
    n++
    k = paso(k)
  }
  // Récord: la racha más larga de toda la historia.
  let record = 0
  for (const x of cumplen) {
    if (cumplen.has(paso(x))) continue // solo arranques de racha
    let largo = 0
    let y = x
    while (cumplen.has(y)) {
      largo++
      y = siguiente(y, paso)
    }
    record = Math.max(record, largo)
  }
  return { n, hechaAhora, record: Math.max(record, n) }
}
// Para el récord se avanza hacia adelante: con semanas son 7 días, con días 1.
const siguiente = (k, paso) => addDays(k, -daysDiff(paso(k), k))
const daysDiff = (a, b) => Math.round((Date.parse(`${a}T12:00:00`) - Date.parse(`${b}T12:00:00`)) / 864e5)

export function calcularRachas({ contentPosts = [], sales = [], webOrders = [], today }) {
  const semana = lunesDe(today)
  const semAnterior = (k) => addDays(k, -7)
  const diaAnterior = (k) => addDays(k, -1)

  const publicadas = new Set(contentPosts.filter((p) => p.date && p.date <= today && CONTENT_BUFFERED_STATUSES.includes(p.status)).map((p) => lunesDe(p.date)))
  const diasVenta = new Set(sales.filter((s) => s.date && s.date <= today).map((s) => s.date))
  const semanasVenta = new Set([...diasVenta].map(lunesDe))
  // Semanas con al menos 5 ventas (compras distintas, no unidades).
  const porSemana = new Map()
  for (const s of sales) {
    if (!s.date || s.date > today) continue
    const k = lunesDe(s.date)
    const set = porSemana.get(k) || new Set()
    set.add(s.webOrderId || `${s.date}|${s.clientName || s.clientHandle || s.id}`)
    porSemana.set(k, set)
  }
  const semanas5 = new Set([...porSemana.entries()].filter(([, v]) => v.size >= 5).map(([k]) => k))
  void webOrders

  return [
    { key: 'contenido', label: 'semanas publicando', unidad: 'semana', ...racha(publicadas, semana, semAnterior), falta: 'Falta publicar algo esta semana' },
    { key: 'ventas', label: 'semanas vendiendo', unidad: 'semana', ...racha(semanasVenta, semana, semAnterior), falta: 'Falta una venta esta semana' },
    { key: 'ventas5', label: 'semanas con 5+ ventas', unidad: 'semana', ...racha(semanas5, semana, semAnterior), falta: `Esta semana van ${porSemana.get(semana)?.size || 0} de 5` },
    { key: 'dias', label: 'días seguidos con ventas', unidad: 'día', ...racha(diasVenta, today, diaAnterior), falta: 'Todavía no hubo venta hoy' },
  ]
}
