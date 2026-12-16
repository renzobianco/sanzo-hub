// Envío de una venta cargada a mano (las que se arreglan por WhatsApp). Los datos quedan en la venta (envioDatos),
// con los mismos nombres que el checkout de la web, así sigue el mismo circuito: Fácil Uno → rótulo → avisar.

export const ENVIO_VACIO = { entrega: '', dni: '', email: '', calle: '', altura: '', pisoDepto: '', codigoPostal: '', localidad: '', provincia: '', sucursalNombre: '', sucursalDireccion: '' }

export const esPorCorreo = (e) => e?.entrega === 'domicilio' || e?.entrega === 'sucursal'

// Lo mismo que pide la web (sanzo-web/lib/validacion.ts). El nombre y el celular son los de la venta.
const OBLIGATORIOS = [
  ['nombre', 'nombre y apellido'],
  ['dni', 'DNI'],
  ['celular', 'celular'],
  ['email', 'email'],
  ['calle', 'calle'],
  ['altura', 'número'],
  ['codigoPostal', 'código postal'],
  ['localidad', 'localidad'],
  ['provincia', 'provincia'],
]

/** Qué datos faltan para poder cargar el envío. Vacío si está todo (o si no va por Correo). */
export function faltanDatos(c) {
  if (!esPorCorreo(c)) return []
  const campos = c.entrega === 'sucursal' ? [...OBLIGATORIOS, ['sucursalNombre', 'sucursal']] : OBLIGATORIOS
  return campos.filter(([k]) => !String(c[k] || '').trim()).map(([, texto]) => texto)
}

/** Mensaje para pegarle al cliente en WhatsApp pidiéndole los datos. */
export const MENSAJE_PEDIR_DATOS = `¡Hola! 😊 Para hacerte el envío necesito estos datos:

• Nombre y apellido:
• DNI:
• Celular:
• Email:
• ¿A domicilio o a sucursal del Correo?
• Calle y número:
• Piso y depto (si tenés):
• Código postal:
• Localidad:
• Provincia:
• Si es a sucursal, ¿cuál? (nombre o dirección):

¡Gracias! 🐾`
