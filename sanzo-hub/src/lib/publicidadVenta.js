// Publicidad promedio de cada venta que vino por anuncio: lo gastado en Meta en los 7 días hasta la venta,
// dividido por las ventas de anuncio de esos mismos 7 días. Meta cobra por día, no por venta: es un promedio.
import { useEffect, useMemo, useState } from 'react'
import { fetchMeta } from './meta.js'
import { isAdOrder, sinEtiquetaModo } from './rinde.js'
import { addDays } from '../utils/format.js'

const DIAS = 7

/** ¿Esta compra vino por un anuncio? Etiqueta del link; si no, lo que dice «cómo nos conoció»; si no hay nada, lo elegido en Ads («Cómo decide»). */
export function vinoPorAnuncio(g, settings) {
  if (g.destino?.ml) return false
  if (g.pedido && isAdOrder(g.pedido)) return true
  if (g.origen) return g.origen === 'anuncio'
  return !!g.pedido && sinEtiquetaModo(settings) === 'anuncios'
}

/** Map de compra (key) → pesos de publicidad que le tocan. `porDia`: { 'AAAA-MM-DD': pesos }. */
export function publicidadPorCompra(compras, porDia, settings) {
  const deAnuncio = compras.filter((g) => g.total > 0 && vinoPorAnuncio(g, settings))
  const ventas = {}
  for (const g of deAnuncio) ventas[g.date] = (ventas[g.date] || 0) + 1
  const sumar = (obj, hasta) => Array.from({ length: DIAS }, (_, i) => obj[addDays(hasta, -i)] || 0).reduce((a, n) => a + n, 0)
  const promedio = {}
  return new Map(deAnuncio.map((g) => [g.key, (promedio[g.date] ??= sumar(porDia, g.date) / sumar(ventas, g.date))]))
}

let pedido = null // una sola consulta para toda la sesión
const traer = () => {
  pedido ||= fetchMeta('historial').then((d) => {
    const porDia = {}
    for (const x of d.rows || []) porDia[x.d] = (porDia[x.d] || 0) + (Number(x.s) || 0)
    return porDia
  })
  pedido.catch(() => {
    pedido = null
  })
  return pedido
}

/** null mientras carga o si Meta no contesta: ahí no se resta nada y se avisa en el detalle. */
export function usePublicidadPorCompra(compras, settings) {
  const [porDia, setPorDia] = useState(null)
  useEffect(() => {
    let vivo = true
    traer().then((d) => vivo && setPorDia(d)).catch(() => {})
    return () => {
      vivo = false
    }
  }, [])
  return useMemo(() => (porDia ? publicidadPorCompra(compras, porDia, settings) : null), [compras, porDia, settings])
}
