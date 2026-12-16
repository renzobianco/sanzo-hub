import { unidadesRehechas } from './rehacer.js'

// Anillos de las chapitas: se anota cuántos hay en un momento y cada chapita vendida desde ahí gasta uno.
// El primer conteo son los 90 comprados el 10/12/2026.
const PRIMER_CONTEO = { cantidad: 90, desde: '2026-12-10T20:35:00.000Z' }

/** ¿Este packaging son los anillos? (al anotar la compra se suman al contador). */
export const sonAnillos = (nombre) => /\b(anill|argoll)/i.test(String(nombre || ''))

/** Lo que hay que guardar en settings.anillos al comprar `n` más. El conteo sigue desde la misma fecha. */
export function sumarAnillos(state, n) {
  const { cantidad, desde } = state.settings.anillos || PRIMER_CONTEO
  return { cantidad: cantidad + n, desde }
}

export function anillosQueQuedan(state) {
  const { cantidad, desde } = state.settings.anillos || PRIMER_CONTEO
  const usados = state.sales
    .filter((s) => s.productId === 'chapita' && s.status !== 'Cancelado')
    .reduce((a, s) => a + (String(s.createdAt || '') > desde ? Number(s.qty) || 0 : 0) + unidadesRehechas(s, desde), 0)
  return { quedan: Math.max(0, cantidad - usados), usados }
}
