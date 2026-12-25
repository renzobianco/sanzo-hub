// Rentabilidad: cuánto nos queda de cada pedido y de cada producto (idea tomada de Escalafy, código propio).
// Mismas reglas que Neto por combo del Inicio: ventas sin el envío (se le paga al correo), costo del producto
// al dólar de hoy, packaging por unidad de cada línea y comisión de Mercado Pago / ML del pedido.
import { desdeTrabajado, pausasDe } from './pausa.js'
import { todayISO } from '../utils/format.js'
import { inRange, lineOfProduct, saleRevenue, stockTargets, costosPorFecha } from '../utils/calc.js'
import { comisionPedidoMP } from './rinde.js'

const num = (v) => Number(v) || 0

/** Desglose de una compra (líneas de venta + pedido web si hay) hasta el neto. */
export function desgloseCompra(lineas, pedido, { products, rate, pack, settings }) {
  const costUnit = costosPorFecha(products, rate)
  let cobrado = 0
  let costo = 0
  let packaging = 0
  for (const s of lineas) {
    const q = num(s.qty)
    cobrado += saleRevenue(s)
    costo += q * (costUnit.get(s.productId, s.date) || 0)
    packaging += q * num(pack[lineOfProduct(s.productId)])
  }
  const comision = pedido ? comisionPedidoMP(pedido, settings) : 0
  // Lo perdido si hubo que rehacerla (va en cada línea, es uno solo por compra). Ver lib/rehacer.js.
  const perdida = (lineas.find((s) => s.rehechos?.length)?.rehechos || []).reduce((a, r) => a + num(r.perdida), 0)
  const neto = cobrado - costo - packaging - comision - perdida
  return { cobrado, costo, packaging, comision, perdida, neto, margen: cobrado > 0 ? (neto / cobrado) * 100 : 0, sinCosto: lineas.some((s) => !costUnit.get(s.productId)) }
}

/**
 * Ganancia por producto en un rango (from/to inclusive, null = sin límite).
 * La comisión de cada pedido web se reparte entre sus productos según lo cobrado de cada uno.
 * Además: cuánto se vende por día (últimos 30 días) y en cuántos días se agota el stock a ese ritmo.
 */
export function gananciaPorProducto({ sales, products, rate, pack, settings, webOrders, from, to, today = todayISO() }) {
  const costUnit = costosPorFecha(products, rate)
  const filas = new Map()
  const fila = (id) => {
    if (!filas.has(id)) {
      const p = products.find((x) => x.id === id)
      filas.set(id, { id, nombre: p?.name || id, unidades: 0, ventas: 0, costo: 0, packaging: 0, comision: 0, ventas30: 0, stock: p ? num(p.stock) : null, isKit: !!p?.isKit })
    }
    return filas.get(id)
  }
  const ms = sales.filter((s) => inRange(s.date, from, to))
  const porPedido = new Map()
  for (const s of ms) {
    const f = fila(s.productId)
    const q = num(s.qty)
    f.unidades += q
    f.ventas += saleRevenue(s)
    f.costo += q * (costUnit.get(s.productId, s.date) || 0)
    f.packaging += q * num(pack[lineOfProduct(s.productId)])
    if (s.webOrderId) {
      const p = porPedido.get(s.webOrderId) || { total: 0, por: {} }
      p.total += saleRevenue(s)
      p.por[s.productId] = (p.por[s.productId] || 0) + saleRevenue(s)
      porPedido.set(s.webOrderId, p)
    }
  }
  if (webOrders?.length && porPedido.size) {
    const byId = new Map(webOrders.map((o) => [o.id, o]))
    for (const [id, p] of porPedido) {
      const fee = comisionPedidoMP(byId.get(id), settings)
      if (!fee) continue
      const ids = Object.keys(p.por)
      for (const pid of ids) fila(pid).comision += p.total ? (fee * p.por[pid]) / p.total : fee / ids.length
    }
  }
  // Ritmo de venta: últimos 30 días trabajados (sin la pausa de ventas), sin importar el período elegido. Cada kit vendido también gasta sus piezas.
  const desde30 = desdeTrabajado(today, 30, pausasDe(settings))
  for (const s of sales) {
    if (!inRange(s.date, desde30, today)) continue
    const targets = stockTargets(s.productId, s.qty)
    if (s.productId === 'kit') fila('kit').ventas30 += num(s.qty)
    for (const t of targets) fila(t.productId).ventas30 += t.delta
  }

  return [...filas.values()]
    .map((f) => {
      const ganancia = f.ventas - f.costo - f.packaging - f.comision
      const porDia = f.ventas30 / 30
      return {
        ...f,
        ganancia,
        gananciaUnidad: f.unidades ? ganancia / f.unidades : 0,
        margen: f.ventas > 0 ? (ganancia / f.ventas) * 100 : 0,
        porDia,
        diasStock: f.stock === null ? null : porDia > 0 ? Math.max(0, f.stock) / porDia : Infinity,
        sinCosto: !costUnit.get(f.id),
      }
    })
    .filter((f) => f.unidades > 0 || f.ventas30 > 0)
}
