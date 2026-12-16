// Lo que nos cuesta rehacer un pedido (5 Llegaron → Rehacer pedido): no es una venta nueva, así que su costo
// no entra en "Costo de lo vendido". Se carga como gasto en la categoría "Pedidos rehechos" para que la
// ganancia neta lo descuente. Renzo, 2026-12-16: "el gasto que perdimos".
import { costosPorFecha, lineOfProduct, packagingPerLine } from '../utils/calc.js'

const num = (v) => Number(v) || 0

/** { material, packaging, envio } en pesos. El envío por defecto es lo que pagó el cliente (se manda de nuevo igual). */
export function costoRehacer(g, products, settings, hoy) {
  const costo = costosPorFecha(products || [], settings?.exchangeRate)
  const pack = packagingPerLine(settings)
  let material = 0
  let packaging = 0
  for (const s of g.lineas) {
    const q = num(s.qty)
    material += q * num(costo.get(s.productId, hoy))
    packaging += q * num(pack[lineOfProduct(s.productId)])
  }
  let envio = 0
  if (!g.destino?.retira) {
    envio = g.lineas.reduce((a, s) => a + num(s.shipping), 0)
    if (!envio && g.pedido?.envio) envio = num(String(g.pedido.envio).split(' (')[0].replace(/[^\d]/g, ''))
  }
  return { material: Math.round(material), packaging: Math.round(packaging), envio: Math.round(envio) }
}
