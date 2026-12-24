// Clientes que vuelven (cohortes) y productos que se compran juntos. Ideas de Escalafy, código propio.
import { addDays, todayISO } from '../utils/format.js'
import { saleRevenue, normalizeHandle } from '../utils/calc.js'
import { nombreProducto } from './nombreProducto.js'

const num = (v) => Number(v) || 0

// Quién es la persona: celular (últimos 8), mail, @ o nombre. Igual que el 🔁 de Ventas.
function quien(s, pedido) {
  const c = pedido?.cliente || {}
  const tel = String(c.celular || s.clientPhone || '').replace(/\D/g, '').slice(-8)
  if (tel.length === 8) return `t:${tel}`
  if (c.email) return `e:${String(c.email).toLowerCase()}`
  const h = normalizeHandle(s.clientHandle)
  if (h) return `h:${h}`
  const n = String(c.nombre || s.clientName || '').trim().toLowerCase()
  return n ? `n:${n}` : ''
}

/** Compras por persona: [{ persona, date, monto }] (varias líneas el mismo día = 1 compra). */
export function comprasPorPersona(sales, webOrders) {
  const pedidos = new Map((webOrders || []).map((o) => [o.id, o]))
  const map = new Map()
  for (const s of sales) {
    const k = quien(s, s.webOrderId ? pedidos.get(s.webOrderId) : null)
    if (!k || !s.date) continue
    const key = `${k}|${s.date}`
    if (!map.has(key)) map.set(key, { persona: k, date: s.date, monto: 0 })
    map.get(key).monto += saleRevenue(s)
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date))
}

const mesesEntre = (mkA, mkB) => (Number(mkB.slice(0, 4)) - Number(mkA.slice(0, 4))) * 12 + Number(mkB.slice(5, 7)) - Number(mkA.slice(5, 7))

/**
 * Cohortes por mes de primera compra.
 * gastoPorMes: { 'AAAA-MM': pesos en Meta } para el costo por cliente nuevo (opcional).
 * Devuelve filas: { mes, clientes, primera, meses: [monto mes 0..6], ltv, recompra: {30,60,90}, ncpa, ltvCac }
 */
export function cohortes(sales, webOrders, gastoPorMes = {}, today = todayISO()) {
  const compras = comprasPorPersona(sales, webOrders)
  const primera = new Map()
  for (const c of compras) if (!primera.has(c.persona)) primera.set(c.persona, c.date)
  const filas = new Map()
  for (const [persona, fecha] of primera) {
    const mk = fecha.slice(0, 7)
    if (!filas.has(mk)) filas.set(mk, { mes: mk, personas: new Map(), meses: Array(7).fill(0), primera: 0 })
    filas.get(mk).personas.set(persona, fecha)
  }
  for (const c of compras) {
    const p0 = primera.get(c.persona)
    const f = filas.get(p0.slice(0, 7))
    const m = mesesEntre(p0.slice(0, 7), c.date.slice(0, 7))
    if (c.date === p0) f.primera += c.monto
    if (m >= 0 && m <= 6) f.meses[m] += c.monto
  }
  // Recompra a N días: de los que ya tuvieron N días para volver, cuántos compraron otra vez dentro de esos N días.
  const otrasDe = new Map()
  for (const c of compras) {
    if (c.date === primera.get(c.persona)) continue
    if (!otrasDe.has(c.persona)) otrasDe.set(c.persona, [])
    otrasDe.get(c.persona).push(c.date)
  }
  return [...filas.values()]
    .sort((a, b) => b.mes.localeCompare(a.mes))
    .map((f) => {
      const clientes = f.personas.size
      const recompra = {}
      for (const n of [30, 60, 90]) {
        let base = 0
        let volvieron = 0
        for (const [persona, p0] of f.personas) {
          if (addDays(p0, n) > today) continue
          base++
          if ((otrasDe.get(persona) || []).some((d) => d <= addDays(p0, n))) volvieron++
        }
        recompra[n] = base ? { pct: (volvieron / base) * 100, base } : null
      }
      const total = f.meses.reduce((a, v) => a + v, 0)
      const ltv = clientes ? total / clientes : 0
      const gasto = num(gastoPorMes[f.mes])
      const ncpa = gasto && clientes ? gasto / clientes : null
      const transcurridos = mesesEntre(f.mes, today.slice(0, 7))
      return {
        mes: f.mes,
        clientes,
        primera: f.primera,
        meses: f.meses.map((v, i) => (i <= transcurridos ? v : null)),
        ltv,
        volvieron: [...f.personas.keys()].filter((p) => otrasDe.has(p)).length,
        recompra,
        ncpa,
        ltvCac: ncpa ? ltv / ncpa : null,
      }
    })
}

/** Pares de productos que se compran juntos (en la misma compra), de más a menos veces. */
export function seCompranJuntos(sales, webOrders, products) {
  const pedidos = new Map((webOrders || []).map((o) => [o.id, o]))
  const nombre = (id) => nombreProducto(products, id, id)
  const porCompra = new Map()
  for (const s of sales) {
    const k = s.webOrderId ? `o:${s.webOrderId}` : `${quien(s, s.webOrderId ? pedidos.get(s.webOrderId) : null) || s.id}|${s.date}`
    if (!porCompra.has(k)) porCompra.set(k, new Set())
    porCompra.get(k).add(s.productId)
  }
  const pares = new Map()
  const conteo = new Map()
  for (const ids of porCompra.values()) {
    const arr = [...ids].sort()
    for (const id of arr) conteo.set(id, (conteo.get(id) || 0) + 1)
    for (let i = 0; i < arr.length; i++)
      for (let j = i + 1; j < arr.length; j++) {
        const k = `${arr[i]}|${arr[j]}`
        pares.set(k, (pares.get(k) || 0) + 1)
      }
  }
  return [...pares.entries()]
    .map(([k, veces]) => {
      const [a, b] = k.split('|')
      return { a: nombre(a), b: nombre(b), veces, pctA: (veces / conteo.get(a)) * 100, pctB: (veces / conteo.get(b)) * 100 }
    })
    .sort((x, y) => y.veces - x.veces)
}
