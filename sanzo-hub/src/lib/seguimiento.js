// Aviso al cliente con el código de seguimiento del Correo, cuando dejamos el paquete.
// El mail lo manda la web (sanzo-web, /api/aviso-envio, desde el Gmail de sanzo); el WhatsApp no se
// puede mandar solo: el Hub arma el link con el mensaje escrito y se manda con un toque.

export const SEGUIMIENTO_CORREO = 'https://www.correoargentino.com.ar/formularios/e-commerce'
const WEB = (import.meta.env.VITE_WEB_URL || 'https://sanzo-web.vercel.app').replace(/\/+$/, '')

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
      ? `Lo podés seguir acá: ${facil} (puede tardar 1 o 2 días hábiles en aparecer).`
      : `Lo podés seguir acá: ${SEGUIMIENTO_CORREO} (elegí "Origen Nacional - Destino Nacional" y pegá el código). Puede tardar 1 o 2 días hábiles en aparecer.`,
    '¡Gracias por tu compra!',
  ].join('\n\n')
}

/** Le pide a la web que mande el mail con el seguimiento. Tira error con el motivo si no salió. */
export async function mandarMailSeguimiento(g) {
  const res = await fetch(`${WEB}/api/aviso-envio`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ numero: g.pedido?.numero, seguimiento: g.seguimiento }),
  })
  const r = await res.json().catch(() => ({}))
  if (!res.ok || !r.ok) throw new Error(r.error || `la web respondió ${res.status}`)
}
