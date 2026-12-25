// Pausa de ventas (Santino, 2026-12-24): del 25 de diciembre a mediados de enero no venden. Los días de pausa no cuentan para
// comparar: al volver, cada período se compara contra los últimos días que se trabajó antes, con la misma cantidad de días.
// Los totales no cambian: una venta que entre durante la pausa se suma como siempre.
// settings.pausas = [{ desde, hasta }] (hasta vacío = todavía no se sabe cuándo se vuelve). Se edita en Ajustes.
import { addDays } from '../utils/format.js'

const PAUSAS_INICIALES = [{ desde: '2026-12-25', hasta: '2027-01-15' }]
const TOPE = 800 // días para atrás, como mucho

export const pausasDe = (settings) => (Array.isArray(settings?.pausas) ? settings.pausas : PAUSAS_INICIALES).filter((p) => p?.desde)

export const pausaDe = (dia, pausas) => pausas.find((p) => dia >= p.desde && (!p.hasta || dia <= p.hasta)) || null
export const enPausa = (dia, pausas) => !!pausaDe(dia, pausas)

/** Cuántos días se trabajó en un período (los de pausa no cuentan). */
export function diasTrabajados(desde, hasta, pausas) {
  let n = 0
  for (let d = desde; d <= hasta; d = addDays(d, 1)) if (!enPausa(d, pausas)) n++
  return n
}

/**
 * Contra qué comparar un período: la misma cantidad de días trabajados, justo antes, salteando la pausa.
 * `salta`: hubo una pausa en el medio. null si en el período no se trabajó ningún día.
 */
export function periodoPrevio(desde, hasta, pausas) {
  const n = diasTrabajados(desde, hasta, pausas)
  if (!n) return null
  let d = addDays(desde, -1)
  let ultimo = null
  let primero = null
  let salta = diasTrabajados(desde, hasta, pausas) !== Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5) + 1
  for (let i = 0, van = 0; van < n && i < TOPE; i++, d = addDays(d, -1)) {
    if (enPausa(d, pausas)) {
      salta = true
      continue
    }
    ultimo ||= d
    primero = d
    van++
  }
  return primero ? { desde: primero, hasta: ultimo, salta, dias: n } : null
}

/** Los últimos `n` días trabajados hasta `hoy` (para el ritmo de venta). */
export function desdeTrabajado(hoy, n, pausas) {
  let d = hoy
  for (let i = 0, van = 0; i < TOPE; i++, d = addDays(d, -1)) {
    if (!enPausa(d, pausas) && ++van === n) return d
  }
  return d
}
