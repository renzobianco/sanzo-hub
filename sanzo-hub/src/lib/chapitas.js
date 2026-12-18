import { unidadesRehechas } from './rehacer.js'

// Stock de chapitas por tipo. Igual que los anillos: se anota cuántas hay en un momento y cada chapita vendida desde
// ahí gasta una de su tipo. El tipo sale de la venta (los pedidos web lo traen en la nota: "… · Huesito · BUDA …").
// settings.chapitasTipos = { huesito: { cantidad, desde, parcial? }, … }. parcial: se anotó una compra sin haber
// contado las que ya había.
export const TIPOS_CHAPITA = [
  { id: 'huesito', nombre: 'Huesito', emoji: '🦴', re: /^huesito$/i },
  { id: 'huesito-xxl', nombre: 'Huesito XXL', emoji: '🦴', re: /^huesito\s*xxl$/i },
  { id: 'circular', nombre: 'Circular', emoji: '⚪', re: /^circular$/i },
  { id: 'circular-xxl', nombre: 'Circular XXL', emoji: '⚪', re: /^circular\s*xxl$/i },
  { id: 'corazon', nombre: 'Corazón', emoji: '❤️', re: /^coraz[oó]n$/i },
  { id: 'corazon-xxl', nombre: 'Corazón XXL', emoji: '❤️', re: /^coraz[oó]n\s*xxl$/i },
  { id: 'placa', nombre: 'Placa', emoji: '🏷️', re: /^placa$/i },
  { id: 'placa-xxl', nombre: 'Placa XXL', emoji: '🏷️', re: /^placa\s*xxl$/i },
]

/**
 * Tipo de la chapita de una venta, o '' si no lo dice. Se mira parte por parte (separadas por " · ") y vale la
 * primera que sea justo un tipo: así una mascota que se llame "Corazón" no confunde.
 */
export function tipoDeVenta(s) {
  for (const parte of String(s.notes || '').split(' · ')) {
    const t = TIPOS_CHAPITA.find((x) => x.re.test(parte.trim()))
    if (t) return t.id
  }
  return ''
}

/** [{ id, nombre, emoji, contado, parcial, quedan, vendidas }] de cada tipo. Sin contar: quedan = null. */
export function chapitasPorTipo(state) {
  const base = state.settings.chapitasTipos || {}
  const ventas = state.sales.filter((s) => s.productId === 'chapita' && s.status !== 'Cancelado')
  return TIPOS_CHAPITA.map(({ id, nombre, emoji }) => {
    const b = base[id]
    if (!b) return { id, nombre, emoji, contado: false, parcial: false, quedan: null, vendidas: 0 }
    const vendidas = ventas.filter((s) => tipoDeVenta(s) === id).reduce((a, s) => a + (String(s.createdAt || '') > b.desde ? Number(s.qty) || 0 : 0) + unidadesRehechas(s, b.desde), 0)
    return { id, nombre, emoji, contado: !b.parcial, parcial: !!b.parcial, quedan: (Number(b.cantidad) || 0) - vendidas, vendidas }
  })
}

/** Lo que hay que guardar en settings.chapitasTipos al comprar `compra` ({ huesito: 50, … }). */
export function sumarCompra(state, compra) {
  const desde = new Date().toISOString()
  const next = { ...(state.settings.chapitasTipos || {}) }
  for (const t of chapitasPorTipo(state)) {
    const n = Number(compra[t.id]) || 0
    if (n > 0) next[t.id] = { cantidad: (t.quedan || 0) + n, desde, ...(t.contado ? {} : { parcial: true }) }
  }
  return next
}
