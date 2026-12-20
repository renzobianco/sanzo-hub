// Aviso al cliente con el código de seguimiento del Correo, cuando dejamos el paquete.
// El mail lo manda la web (sanzo-web, /api/aviso-envio, desde el Gmail de sanzo); el WhatsApp no se
// puede mandar solo: el Hub arma el link con el mensaje escrito y se manda con un toque.

import { PUNTOS_RETIRO, HORARIOS_RETIRO } from './entrega.js'

export const SEGUIMIENTO_CORREO = 'https://www.correoargentino.com.ar/formularios/e-commerce'
export const WEB = (import.meta.env?.VITE_WEB_URL || 'https://sanzo-web.vercel.app').replace(/\/+$/, '')

/** Mensaje para avisarle al cliente que su pedido salió, con el código de seguimiento del Correo. */
/** Link de seguimiento: el de Fácil Uno si está (se abre directo), si no la página del Correo. */
export const linkFacil = (facil) => (facil ? `https://www.facil.uno/seguimiento/${facil.toLowerCase()}` : '')

export function mensajeSeguimiento(g) {
  const facil = linkFacil(g.seguimientoFacil)
  const nombre = (g.nombre || '').split(' ')[0]
  const destino = g.pedido?.cliente?.entrega === 'sucursal' ? ' a la sucursal' : ''
  return [
    `¡Hola${nombre ? ` ${nombre}` : ''}! Tu pedido${g.pedido?.numero ? ` ${g.pedido.numero}` : ''} de Sanzo ya salió 🐾`,
    `Va por Correo Argentino${destino}. Tu código de seguimiento es ${g.seguimiento}`,
    facil
      ? `Lo podés seguir acá: ${facil}`
      : `Lo podés seguir acá: ${SEGUIMIENTO_CORREO} (elegí "Origen Nacional - Destino Nacional" y pegá el código).`,
    '¡Gracias por tu compra! 🤎',
  ].join('\n\n')
}

/** Retira en persona: ya está listo, le pedimos que confirme día y hora aproximada para esperarlo. */
export function mensajeRetiroListo(g) {
  const nombre = (g.nombre || '').trim().split(/\s+/)[0]
  const lugar = PUNTOS_RETIRO[g.pedido?.cliente?.puntoRetiro] || `${PUNTOS_RETIRO.scalabrini} o ${PUNTOS_RETIRO.moldes}`
  return [
    `¡Hola${nombre ? ` ${nombre}` : ''}! Tu pedido${g.pedido?.numero ? ` ${g.pedido.numero}` : ''} de Sanzo ya está listo para retirar 🐾`,
    `Lo podés pasar a buscar por ${lugar}, ${HORARIOS_RETIRO}.`,
    '¿Nos confirmás qué día y a qué hora más o menos venís? Así te esperamos 🤎',
  ].join('\n\n')
}

/** Avisado hace unos días y no vino: recordatorio amable para que pase a buscarlo. */
export function mensajeRecordatorioRetiro(g) {
  const nombre = (g.nombre || '').trim().split(/\s+/)[0]
  const lugar = PUNTOS_RETIRO[g.pedido?.cliente?.puntoRetiro] || `${PUNTOS_RETIRO.scalabrini} o ${PUNTOS_RETIRO.moldes}`
  return [
    `¡Hola${nombre ? ` ${nombre}` : ''}! Te escribimos de Sanzo 🐾 Tu pedido${g.pedido?.numero ? ` ${g.pedido.numero}` : ''} sigue esperándote para retirar.`,
    `Lo podés pasar a buscar por ${lugar}, ${HORARIOS_RETIRO}.`,
    '¿Qué día te queda cómodo venir? Así te esperamos 🤎',
  ].join('\n\n')
}

/** Código de 10% por foto o reseña: GRACIAS- + el número del pedido (lo valida la web, sanzo-web/lib/cupon.ts). */
export const cuponDe = (g) => (g.pedido?.numero ? `GRACIAS-${g.pedido.numero.replace(/^SZ-/, '')}` : '')

/** Ya le llegó: le pedimos una foto o reseña a cambio de 10% en la próxima compra. */
export function mensajePedirFoto(g) {
  const nombre = (g.nombre || '').trim().split(/\s+/)[0]
  return [
    `¡Hola${nombre ? ` ${nombre}` : ''}! Te escribimos de Sanzo 🐾 ¿Cómo le quedó todo a tu perro?`,
    'Nos encantaría verlo: si nos mandás una foto con lo que compraste (o nos dejás una reseña), te regalamos un 10% OFF para tu próxima compra 🤎',
  ].join('\n\n')
}

/** Mandó la foto o la reseña: le pasamos su código. */
export function mensajeCupon(g) {
  const nombre = (g.nombre || '').trim().split(/\s+/)[0]
  return [
    `¡Gracias${nombre ? ` ${nombre}` : ''}! 🐾 Nos encantó.`,
    `Acá tenés tu 10% OFF para la próxima compra: código ${cuponDe(g)}`,
    `Lo ponés al finalizar la compra en ${WEB} (sirve una vez). ¡Te esperamos! 🤎`,
  ].join('\n\n')
}

/** Verano 2027: ya lo usó unos días, le preguntamos qué mejoraría (producto, web, envío). */
export function mensajePedirMejora(g) {
  const nombre = (g.nombre || '').trim().split(/\s+/)[0]
  return [
    `¡Hola${nombre ? ` ${nombre}` : ''}! Te escribimos de Sanzo 🐾`,
    'Queremos mejorar y nos sirve mucho tu opinión: ¿qué cambiarías o agregarías? Puede ser del producto, de la web o del envío, lo que sea.',
    'Con una línea nos alcanza. ¡Gracias! 🤎',
  ].join('\n\n')
}

/** Le pide a la web que mande el mail con el seguimiento. Tira error con el motivo si no salió. */
export async function mandarMailSeguimiento(g, { auto = false } = {}) {
  const res = await fetch(`${WEB}/api/aviso-envio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ numero: g.pedido?.numero, seguimiento: g.seguimiento, auto }),
  })
  const r = await res.json().catch(() => ({}))
  if (!res.ok || !r.ok) throw new Error(r.error || `la web respondió ${res.status}`)
}

/** Mail de "recibimos tu pago" para las transferencias (las de Mercado Pago salen solas). */
export async function mandarMailConfirmacion(numero) {
  const r = await fetch(`${WEB}/api/confirmacion`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ numero }) })
  const data = await r.json().catch(() => ({}))
  if (data === null) return false // modo prueba del localhost: no se mandó nada
  if (!r.ok || !data.ok) throw new Error(data.error || `Error ${r.status}`)
  return true
}
