// Mail automático del seguimiento al pasar al paso 4 Avisar, para los que van por Correo (en cuanto está el
// código). Lo dispara el Hub abierto en Ventas; la web no deja que salga dos veces.
// Retiros: a propósito sin mail automático (Santino, 2026-12-17: se hará más adelante).
import { useEffect } from 'react'
import { mandarMailSeguimiento } from './seguimiento.js'
import { modoPrueba } from './modoPrueba.js'
import { addDays, todayISO } from '../utils/format.js'

// Lo que ya estaba en el paso 4 antes de esto no se manda solo (quedan los botones).
const DESDE = '2026-12-17'
// Margen para deshacer si se marcó sin querer.
const ESPERA = 60_000

const esperando = new Map()
const fallados = new Set()
let actual = { compras: [] }

/** ¿A esta compra le toca el mail automático? */
function toca(g) {
  if (!g.despachada || !g.pedido?.numero || !g.email || g.destino?.ml || g.destino?.retira) return false
  const listo = g.despachadaEl || ''
  // Compras viejas marcadas de golpe como despachadas: no.
  if (listo < DESDE || g.date < addDays(todayISO(), -30)) return false
  return !!g.seguimiento && !g.rotuloDeOtro && !g.avisadoMail && !(listo === DESDE && g.avisadoSeguimiento)
}

async function mandar(key) {
  esperando.delete(key)
  const g = actual.compras.find((x) => x.key === key)
  if (!g || !toca(g)) return
  const nombre = g.nombre || g.pedido.numero
  try {
    await mandarMailSeguimiento(g, { auto: true })
    const hoy = todayISO()
    actual.onCambio(g, { avisadoMail: hoy, avisadoSeguimiento: g.avisadoSeguimiento || hoy })
    actual.notify(`Mail con el seguimiento enviado a ${nombre}`)
  } catch (e) {
    // No se reintenta hasta recargar: queda el botón.
    fallados.add(key)
    actual.notify(`No salió el mail automático de ${nombre}: ${e.message}`, 'error')
  }
}

export function useAvisosAutomaticos(compras, onCambio, notify) {
  useEffect(() => {
    actual = { compras, onCambio, notify }
    if (modoPrueba) return
    const pendientes = new Set(compras.filter((g) => toca(g) && !fallados.has(g.key)).map((g) => g.key))
    for (const [key, t] of esperando) {
      if (!pendientes.has(key)) {
        clearTimeout(t)
        esperando.delete(key)
      }
    }
    for (const key of pendientes) if (!esperando.has(key)) esperando.set(key, setTimeout(() => mandar(key), ESPERA))
  })
}
