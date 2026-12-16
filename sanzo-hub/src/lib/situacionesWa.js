// Qué stickers hay para cada situación. Aparte de stickersWa.js para que también lo use el servidor.
import { STICKERS } from './agenteWa.js'

/** Todas las situaciones (las de base + las que agregaron), cada una con sus stickers. */
export function situacionesStickers(notes = []) {
  const propias = notes.filter((n) => n.tipo === 'wa-situacion' && n.clave)
  const lista = [
    ...Object.entries(STICKERS).map(([clave, v]) => ({ clave, nombre: v.nombre, cuando: v.cuando, base: true })),
    ...propias.map((n) => ({ clave: n.clave, nombre: n.nombre, cuando: n.cuando, id: n.id })),
  ]
  const stickers = notes.filter((n) => n.tipo === 'wa-sticker' && n.url)
  return lista.map((s) => ({ ...s, stickers: stickers.filter((x) => x.situacion === s.clave) }))
}

/** Uno de los stickers de esa situación, al azar (así no manda siempre el mismo). */
export function stickerDe(situaciones, clave) {
  const s = situaciones.find((x) => x.clave === clave)
  if (!s?.stickers.length) return null
  return s.stickers[Math.floor(Math.random() * s.stickers.length)]
}
