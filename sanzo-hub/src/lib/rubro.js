// Un solo búnker para todas las marcas (Santino, 2026-12-24): arriba del menú se elige Sanzo madre, Pets o Grabados y cada una
// muestra lo suyo. Sanzo madre no vende: tiene el resumen de las otras dos y el calendario de su cuenta. Las piezas de Grabados que se venden en la web tienen id "grabado-termo", "grabado-mate"…;
// todo lo demás (también las chapitas, como siempre) es de Pets.
import { useSyncExternalStore } from 'react'
import { purchaseKey } from '../utils/calc.js'
import { estaDespachada } from './entrega.js'

export const RUBROS = [
  { id: 'madre', nombre: 'Sanzo' },
  { id: 'pets', nombre: 'Pets' },
  { id: 'grabados', nombre: 'Grabados' },
]
/** Las secciones de cada marca. Pets no figura porque las tiene todas: lo compartido (gastos, ads, stock…) está ahí. */
export const SECCIONES = {
  madre: ['resumen', 'calendario'],
  grabados: ['ventas', 'web', 'calendario'],
}
/** Cómo se llama cada marca en un cartel. */
export const nombreMarca = (id) => ({ madre: 'Sanzo madre', pets: 'Sanzo Pets', grabados: 'Sanzo Grabados' })[id] || 'Sanzo Pets'

/** El usuario de Instagram de cada marca. */
export const instagramDe = (id) => ({ madre: 'sanzo_arg', pets: 'sanzo_pets', grabados: 'sanzo_grabados' })[id] || 'sanzo_pets'

/** De qué cuenta es una publicación o un evento del Calendario. Lo cargado antes de separar las cuentas es de Pets. */
export const marcaDe = (x) => x?.marca || 'pets'
export const deMarca = (lista, marca) => (lista || []).filter((x) => marcaDe(x) === marca)

const CLAVE = 'sanzo_rubro'
const oyentes = new Set()
let actual = (() => {
  try {
    const guardado = localStorage.getItem(CLAVE)
    return RUBROS.some((r) => r.id === guardado) ? guardado : 'pets'
  } catch {
    return 'pets'
  }
})()

/** Cambia de marca y la recuerda en esta compu. */
export function elegirRubro(rubro) {
  if (rubro === actual) return
  actual = rubro
  try {
    localStorage.setItem(CLAVE, rubro)
  } catch {
    /* sin almacenamiento: vale solo por ahora */
  }
  oyentes.forEach((f) => f())
}

export function useRubro() {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f)
      return () => oyentes.delete(f)
    },
    () => actual,
  )
}

const deGrabados = (x) => String(x?.productId || '').startsWith('grabado-')

/** De qué marcas son estas ventas. Un pedido que lleva cosas de las dos es de las dos: es un solo paquete. */
export const rubrosDe = (ventas) => {
  const g = ventas.some(deGrabados)
  return { grabados: g, pets: !g || !ventas.every(deGrabados) }
}
/** De qué marcas es un pedido de la web (las ventas vienen armadas en el pedido, también antes de pagarlo). */
export const rubrosDePedido = (o) => rubrosDe(Array.isArray(o.ventas) ? o.ventas : [])

/** A qué marca ir para ver un pedido: la que se está mirando si está ahí; si no, la otra. */
export const irARubroDe = (rubros) => {
  if (!rubros[actual]) elegirRubro(rubros.grabados ? 'grabados' : 'pets')
}

/** Cuántas compras de Grabados falta hacer (para el numerito del botón). */
export function grabadosPorHacer(sales) {
  return new Set(sales.filter((s) => deGrabados(s) && !s.terminadoAt && !estaDespachada(s)).map((s) => (s.webOrderId ? `o:${s.webOrderId}` : purchaseKey(s)))).size
}
