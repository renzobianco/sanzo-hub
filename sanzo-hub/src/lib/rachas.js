// Rachas del Inicio (pedido de Santino, 5 dic 2026): semanas seguidas publicando contenido,
// semanas seguidas vendiendo y días seguidos con ventas. La semana va de lunes a domingo.
// Si la semana (o el día) en curso todavía no cumplió, la racha sigue viva desde la anterior: se muestra "falta esta semana".
import { addDays } from '../utils/format.js'
import { enPausa, diasTrabajados } from './pausa.js'
import { deMarca } from './rubro.js'
import { CONTENT_BUFFERED_STATUSES } from '../utils/calc.js'

const lunesDe = (iso) => {
  const d = new Date(`${iso}T12:00:00`)
  const dia = (d.getDay() + 6) % 7 // lunes = 0
  return addDays(iso, -dia)
}

/** Racha de períodos seguidos (claves ordenables) que cumplen. `largo`: días de cada período.
 *  `pausado(k)`: un período de la pausa de ventas no suma ni corta la racha. */
function racha(cumplen, actual, largo, pausado) {
  const salteado = (k) => !cumplen.has(k) && pausado(k)
  const paso = (k, dias) => {
    let x = addDays(k, dias)
    while (salteado(x) && x <= actual) x = addDays(x, dias)
    return x
  }
  const hechaAhora = cumplen.has(actual)
  let n = 0
  let k = hechaAhora ? actual : paso(actual, -largo)
  while (cumplen.has(k)) {
    n++
    k = paso(k, -largo)
  }
  // Récord: la racha más larga de toda la historia.
  let record = 0
  for (const x of cumplen) {
    if (cumplen.has(paso(x, -largo))) continue // solo arranques de racha
    let van = 0
    for (let y = x; cumplen.has(y); y = paso(y, largo)) van++
    record = Math.max(record, van)
  }
  return { n, hechaAhora, enPausa: salteado(actual), record: Math.max(record, n) }
}

export function calcularRachas({ contentPosts = [], sales = [], webOrders = [], pausas = [], today }) {
  const semana = lunesDe(today)
  const diaPausado = (k) => enPausa(k, pausas)
  const semanaPausada = (k) => diasTrabajados(k, addDays(k, 6), pausas) < 7

  const publicadas = new Set(deMarca(contentPosts, 'pets').filter((p) => p.date && p.date <= today && CONTENT_BUFFERED_STATUSES.includes(p.status)).map((p) => lunesDe(p.date)))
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
    { key: 'contenido', label: 'semanas publicando', unidad: 'semana', ...racha(publicadas, semana, 7, semanaPausada), falta: 'Falta publicar algo esta semana' },
    { key: 'ventas', label: 'semanas vendiendo', unidad: 'semana', ...racha(semanasVenta, semana, 7, semanaPausada), falta: 'Falta una venta esta semana' },
    { key: 'ventas5', label: 'semanas con 5+ ventas', unidad: 'semana', ...racha(semanas5, semana, 7, semanaPausada), falta: `Esta semana van ${porSemana.get(semana)?.size || 0} de 5` },
    { key: 'dias', label: 'días seguidos con ventas', unidad: 'día', ...racha(diasVenta, today, 1, diaPausado), falta: 'Todavía no hubo venta hoy' },
  ]
}
