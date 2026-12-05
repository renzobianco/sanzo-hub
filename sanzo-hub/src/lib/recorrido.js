// Recorrido del cliente (idea de Escalafy, código propio): la web anota cada entrada en la cookie sz_vis
// y la guarda con el pedido en meta.visitas = [[segundos, fuente, detalle?], ...] (sanzo-web lib/visitas.ts).
import { isPaid } from './rinde.js'

export const FUENTES = {
  anuncio: { emoji: '🎯', texto: 'Anuncio' },
  instagram: { emoji: '📸', texto: 'Instagram' },
  facebook: { emoji: '👍', texto: 'Facebook' },
  'instagram/facebook': { emoji: '📸', texto: 'Instagram o Facebook' },
  whatsapp: { emoji: '💬', texto: 'WhatsApp' },
  tiktok: { emoji: '🎵', texto: 'TikTok' },
  google: { emoji: '🔎', texto: 'Google' },
  mercadolibre: { emoji: '🟡', texto: 'Mercado Libre / MP' },
  directo: { emoji: '⌨️', texto: 'Directo (escribió la web o volvió)' },
  x: { emoji: '✖️', texto: 'X' },
  youtube: { emoji: '▶️', texto: 'YouTube' },
  'otro sitio': { emoji: '🔗', texto: 'Otro sitio' },
}
// Alias que llegan en utm_source (ej. el link de la bio dice ?utm_source=ig).
const ALIAS = { ig: 'instagram', insta: 'instagram', fb: 'facebook', wa: 'whatsapp', wpp: 'whatsapp', tt: 'tiktok', ml: 'mercadolibre', yt: 'youtube' }
export const fuenteInfo = (f) => FUENTES[ALIAS[f] || f] || { emoji: '🔗', texto: f }

const fechaPedido = (o) => Date.parse(o.pago?.fecha || o.createdAt || '') || null

/** Recorrido de un pedido: visitas antes de la compra, primera y última fuente, días hasta comprar. null si no hay datos. */
export function recorridoDe(o) {
  const vis = Array.isArray(o?.meta?.visitas) ? o.meta.visitas : []
  if (!vis.length) return null
  const compra = fechaPedido(o)
  const antes = vis
    .filter((v) => Array.isArray(v) && typeof v[0] === 'number' && (!compra || v[0] * 1000 <= compra + 60 * 1000))
    .map(([t, fuente, detalle]) => ({ fecha: new Date(t * 1000).toISOString(), fuente, detalle: detalle || '' }))
  if (!antes.length) return null
  const dias = compra ? Math.max(0, Math.floor((compra - Date.parse(antes[0].fecha)) / 864e5)) : null
  return { visitas: antes, n: antes.length, primera: antes[0], ultima: antes[antes.length - 1], dias }
}

/** Resumen de los pedidos web pagados desde `desde` (YYYY-MM-DD). */
export function resumenRecorridos(webOrders, desde) {
  const pedidos = (webOrders || []).filter((o) => isPaid(o) && o.canal !== 'mercadolibre' && o.estado !== 'cancelado' && String(o.createdAt || '').slice(0, 10) >= desde)
  const con = pedidos.map((o) => ({ o, r: recorridoDe(o) })).filter((x) => x.r)
  const cuenta = (pick) => {
    const m = new Map()
    for (const x of con) {
      const k = pick(x.r)
      m.set(k, (m.get(k) || 0) + 1)
    }
    return [...m.entries()].map(([fuente, n]) => ({ fuente, n })).sort((a, b) => b.n - a.n)
  }
  const prom = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null)
  const tramos = [
    { label: 'En la 1ª visita', test: (n) => n === 1 },
    { label: '2 o 3 visitas', test: (n) => n >= 2 && n <= 3 },
    { label: '4 o más', test: (n) => n >= 4 },
  ].map((t) => ({ label: t.label, n: con.filter((x) => t.test(x.r.n)).length }))
  return {
    total: pedidos.length,
    conDatos: con.length,
    visitasProm: prom(con.map((x) => x.r.n)),
    diasProm: prom(con.map((x) => x.r.dias).filter((d) => d !== null)),
    tramos,
    primera: cuenta((r) => r.primera.fuente),
    ultima: cuenta((r) => r.ultima.fuente),
    ultimos: con.sort((a, b) => String(b.o.createdAt).localeCompare(String(a.o.createdAt))).slice(0, 8),
  }
}
