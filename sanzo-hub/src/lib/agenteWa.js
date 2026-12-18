// Agente de WhatsApp (Santino, 2026-12-14): contesta a los clientes con los datos del hub (precios, stock, envíos,
// sus pedidos) y le pasa el chat a una persona cuando hace falta.
// Dos cerebros: el de reglas (gratis, el mismo de la sección Respuestas) y Claude cuando haya crédito cargado.
// El de Claude se arma acá (promptAgente) y la llamada la hace api/whatsapp.js, que es donde vive la llave.
import { RESPUESTAS } from '../data/respuestas.js'
import { PRECIOS as P, ENVIO, pesos } from '../data/tienda.js'
import { PUNTOS_RETIRO } from './entrega.js'
import { HORARIO, MAPAS } from '../data/respuestas.js'
import { WEB, linkFacil } from './seguimiento.js'
import { buscarRespuestas } from './buscarRespuesta.js'
import { aMedida, conSaludo } from './respuestaAMedida.js'

const plano = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
export const ultimos8 = (tel) => String(tel || '').replace(/\D/g, '').slice(-8)

// El retiro en Moldes está apagado (web, 2026-12-14): el agente solo ofrece Scalabrini.
const SIN_MOLDES = new Set(['direccion-moldes', 'm-moldes'])
const PUNTO = PUNTOS_RETIRO.scalabrini
const sinMoldes = (x) =>
  x.clave === 'puntos'
    ? { ...x, texto: `No tenemos local a la calle, pero lo podés retirar gratis en ${PUNTO}, CABA: ${HORARIO} 🥰 ¿Te queda cómodo?` }
    : x

// ---------- Cuándo lo atiende una persona ----------
const HUMANO = [
  [/\b(persona\b|personas\b|humano|alguien|asesor|operador|vendedor|due[nñ]o|encargad)/, 'Pidió hablar con una persona'],
  [/\b(estafa|denuncia|defensa del consumidor|abogad|verg[uü]enza|horrible|malisim|pesim|nunca mas|indignad|enojad|cansad[ao] de)/, 'Está enojado o hace un reclamo fuerte'],
  [/\b(no (me )?(llego|llegó|anda|sirve|funciona)|roto|rota|rompio|falla|defect|equivocad|mal grabad|vino mal|me cobraron (dos|2) veces|reembolso|devolu)/, 'Tiene un problema con su pedido'],
  [/\b(mayorista|por mayor|al por mayor|revend|reventa|distribu|local de mascotas|veterinaria|pet ?shop|cantidad grande)/, 'Consulta mayorista'],
  [/\b(colabora|canje|influencer|publicidad|sponsor|proveedor|trabajo|cv|curriculum)/, 'Propuesta comercial o de trabajo'],
]
/** Motivo para pasarle el chat a una persona, o '' si el agente puede seguir solo. */
export function motivoHumano(mensaje) {
  const t = plano(mensaje)
  for (const [re, motivo] of HUMANO) if (re.test(t)) return motivo
  return ''
}
// Solo para el borrador (lo manda una persona si quiere). En automático, si no sabe, no manda nada: ver autoWa.js.
export const AVISO_HUMANO = 'Dame un ratito que lo reviso y te contesto por acá 🤎'

// ---------- Stickers ----------
// Un sticker por situación, como mandaría una persona (Santino, 2026-12-14: "que mande stickers para cada situación").
// Estas son las situaciones de base; los stickers (y situaciones nuevas) los cargan ellos en el hub: lib/stickersWa.js.
export const STICKERS = {
  hola: { nombre: 'Saludo', cuando: 'primer mensaje de alguien que ya nos compró, o saludo muy amistoso' },
  gracias: { nombre: 'Gracias', cuando: 'el cliente agradece o cierra la charla contento' },
  festejo: { nombre: 'Compra o pago', cuando: 'hizo la compra, pagó o confirmó el pedido' },
  enCamino: { nombre: 'Pedido en camino', cuando: 'su pedido ya salió o está listo para retirar' },
  amor: { nombre: 'Foto de su perro', cuando: 'manda una foto de su perro' },
  perdon: { nombre: 'Disculpas', cuando: 'pedimos disculpas por un error o una demora' },
  pensando: { nombre: 'Lo reviso', cuando: 'hay que revisar algo y le respondemos en un rato' },
}
function stickerPara(mensaje, claves, cliente) {
  const t = plano(mensaje)
  if (claves.includes('recibimos-pago') || /\b(ya (te )?(pague|transferi)|listo el pago|compre|hice (el|la) (pedido|compra))\b/.test(t)) return 'festejo'
  if (claves.includes('gracias') || (/\bgracias+\b/.test(t) && t.trim().split(/\s+/).length <= 5)) return 'gracias'
  if (claves.includes('disculpas') || claves.includes('cambiar-grabado')) return 'perdon'
  if (claves.includes('m-pedido') && /en camino|listo para retirar/.test(claves.titulo || '')) return 'enCamino'
  if (cliente?.esCliente && /^(hola+|buenas+|holis)\b/.test(t.trim()) && t.trim().split(/\s+/).length <= 3) return 'hola'
  return ''
}

// ---------- Quién escribe ----------
/** Busca al cliente en el hub por su celular: { nombre, esCliente, compras: [...] } (compras de Ventas.armarCompras). */
export function clienteDe(telefono, { clients = [], compras = [] } = {}) {
  const k = ultimos8(telefono)
  if (k.length < 8) return { nombre: '', esCliente: false, compras: [] }
  const suyas = compras.filter((g) => ultimos8(g.celular) === k)
  const manual = clients.find((c) => ultimos8(c.phone) === k)
  const nombre = String(suyas[0]?.nombre || manual?.name || '').trim()
  return { nombre, esCliente: suyas.length > 0, compras: suyas.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')) }
}

const estadoCompra = (g) => {
  if (g.pedido?.estado === 'cancelado') return 'cancelado'
  if (g.retiradoEl) return `retirado el ${g.retiradoEl.slice(0, 10)}`
  if (g.destino?.retira && g.lineas?.every((s) => s.status === 'Entregado')) return 'entregado'
  const link = linkFacil(g.seguimientoFacil)
  if (g.seguimiento || link) return `despachado por Correo Argentino${link ? ` (seguimiento: ${link})` : g.seguimiento ? ` (código ${g.seguimiento})` : ''}`
  if (g.pedido && ['pendiente_pago', 'rechazado', 'transferencia'].includes(g.pedido.estado) && !g.pedido.aplicado) return 'falta el pago'
  return g.destino?.retira ? `preparándose, retira en ${PUNTO}` : 'preparándose'
}

// ---------- Cerebro de reglas (gratis) ----------
/**
 * Respuesta con las reglas del hub. { texto, humano, motivo, sticker, fuente }.
 * `cliente`: de clienteDe; si es cliente y no trae número de pedido, se usa el último.
 */
export function responderConReglas(mensaje, { pedidos = [], compras = [], cliente, foto = false } = {}) {
  // Sin IA no puede ver la foto: si es un comprobante lo dice y lo revisa una persona; si no, la mira una persona.
  if (foto) {
    const t = plano(mensaje)
    if (/comprobante|transferi|pague|pago|abone/.test(t))
      return { texto: conSaludo(mensaje, '¡Gracias! Recibimos el comprobante, lo revisamos y te confirmamos por acá 🤎'), humano: true, motivo: 'Mandó un comprobante: revisalo y confirmá la venta', sticker: '', fuente: 'reglas' }
    return { texto: conSaludo(mensaje, '¡Gracias por la foto! Ya la vemos y te respondemos por acá 🥰'), humano: true, motivo: 'Mandó una foto (sin IA no la puede ver)', sticker: '', fuente: 'reglas' }
  }
  const motivo = motivoHumano(mensaje)
  if (motivo) return { texto: conSaludo(mensaje, AVISO_HUMANO), humano: true, motivo, sticker: '', fuente: 'reglas' }

  // Si pregunta por "mi pedido" sin el número y ya es cliente, usamos su última compra.
  let consulta = mensaje
  const ultima = cliente?.compras?.[0]?.pedido?.numero
  if (ultima && !/\bSZ-?\s?[A-Z0-9]{6}\b/i.test(mensaje) && /\b(pedido|compra|envio|paquete|llega|seguimiento|retir|chapita|listo|lista)\b/.test(plano(mensaje)) && /\b(mi|mis|el|la)\b/.test(plano(mensaje)))
    consulta = `${mensaje} ${ultima}`

  // Un saludo solo ("hola", "buenas tardes"): le preguntamos en qué lo ayudamos, sin largarle la promo.
  if (/^(hola+|buenas+|holis|buen(os|as)? (dias|tardes|noches)|que tal)[\s!.,]*(como (estas|andas|va)|que tal)?[\s!?.]*$/.test(plano(mensaje).trim())) {
    const r = RESPUESTAS.find((x) => x.clave === 'consulta')
    const nombre = cliente?.nombre?.split(/\s+/)[0]
    let texto = conSaludo(mensaje, r.texto)
    if (nombre) texto = texto.replace(/^¡Hola!/, `¡Hola, ${nombre.charAt(0).toUpperCase() + nombre.slice(1).toLowerCase()}!`)
    return { texto, humano: false, motivo: '', sticker: cliente?.esCliente ? 'hola' : '', fuente: 'reglas', claves: ['consulta'] }
  }
  const propias = aMedida(consulta, { pedidos, compras }).filter((x) => !SIN_MOLDES.has(x.clave))
  const sobran = new Set(propias.flatMap((x) => x.reemplaza || []))
  const generales = buscarRespuestas(RESPUESTAS, mensaje).filter((x) => !sobran.has(x.clave) && !SIN_MOLDES.has(x.clave)).map(sinMoldes)
  const elegidas = propias.length ? propias.slice(0, 2) : generales.slice(0, 1)
  const claves = elegidas.map((x) => x.clave)
  claves.titulo = elegidas.map((x) => x.titulo).join(' | ')
  if (!elegidas.length) {
    // No sabe qué contestar: mejor que lo vea una persona que inventar.
    return { texto: conSaludo(mensaje, 'Contame un poquito más así te ayudo 🥰'), humano: true, motivo: 'El agente no supo qué contestar', sticker: '', fuente: 'reglas' }
  }
  let texto = elegidas.map((x) => x.texto).join('\n\n')
  const nombre = cliente?.nombre?.split(/\s+/)[0]
  texto = conSaludo(mensaje, texto)
  if (nombre && /^¡Hola!/.test(texto)) texto = texto.replace(/^¡Hola!/, `¡Hola, ${nombre.charAt(0).toUpperCase() + nombre.slice(1).toLowerCase()}!`)
  return { texto, humano: false, motivo: '', sticker: stickerPara(mensaje, claves, cliente), fuente: 'reglas', claves: [...claves] }
}

// ---------- Cerebro con IA ----------
const ENVIOS_TXT = () => {
  const grupos = new Map()
  for (const [zona, v] of Object.entries(ENVIO)) {
    const k = `sucursal ${pesos(v.sucursal)}, domicilio ${pesos(v.domicilio)}`
    grupos.set(k, [...(grupos.get(k) || []), zona])
  }
  return [...grupos].map(([precio, zonas]) => `- ${zonas.join(', ')}: ${precio}`).join('\n')
}

/**
 * Instrucciones para Claude. Lo que cambia por chat (cliente, stock) va en `contextoChat`, aparte, para que el resto se reuse.
 * `situaciones`: las de lib/stickersWa.js; solo se ofrecen las que tienen algún sticker cargado.
 */
export function promptAgente(situaciones = []) {
  const conSticker = situaciones.filter((x) => x.stickers?.length)
  const stickersTxt = conSticker.length
    ? `Stickers: como una persona, mandás un sticker cuando la situación lo pide. Poné la clave en "sticker" (o "" si no va ninguno):
${conSticker.map((x) => `- ${x.clave}: ${x.cuando}`).join('\n')}
No mandes sticker en consultas de precios, envíos o talles, ni dos mensajes seguidos con sticker.`
    : 'Stickers: todavía no hay. Dejá "sticker" vacío.'
  const ejemplos = RESPUESTAS.filter((x) => !SIN_MOLDES.has(x.clave)).map(sinMoldes).map((x) => `[${x.titulo}]\n${x.texto}`).join('\n\n')
  return `Sos quien atiende el WhatsApp de Sanzo, una marca argentina de accesorios para perros (y chapitas que también sirven para gatos). Escribís como una persona del equipo: en castellano rioplatense, con "vos", cálido, corto y claro. Mensajes de chat, no mails: una a tres oraciones, sin listas largas, sin títulos ni negritas.

Emojis: usalos como lo hace el equipo, uno o dos por mensaje según la situación: 🥰 (saludar, contar algo lindo), 🤎 (cerrar, agradecer, disculparse), 🐾 (pedido que sale), 🫶🏻 (confirmar que lo esperamos). Nunca más de dos.

${stickersTxt}

Qué hacés: respondés dudas de productos, precios, talles, envíos, retiro, pagos y el estado de los pedidos, y llevás a la persona a comprar en la web (${WEB}). Preguntás lo que falta (de dónde es, qué perro tiene) en vez de largar toda la lista.

Pasale el chat a una persona (humano: true) y no inventes nada cuando: pide hablar con alguien; hay un reclamo, un pedido que llegó mal o un enojo; es mayorista, una propuesta comercial o de trabajo; pide un descuento o algo que no está en estas reglas; o no estás seguro de la respuesta. En ese caso dejá "texto" vacío: no se le manda nada al cliente y lo leen ellos. Nunca le digas que lo vas a pasar o derivar. Ante la duda, humano: true: es mejor callarse que contestar algo que no tiene que ver con lo que preguntó.

Nunca inventes precios, plazos, stock ni estados de pedidos: usá solo los datos de acá y del contexto del chat. No prometas cosas que no están escritas. No hables de temas que no tengan que ver con Sanzo.

PRECIOS (pesos argentinos)
- Kit Completo ${pesos(P.kit)}: arnés, correa, collar, moño, bandana y porta bolsitas, con una chapita grabada de regalo. 3 kits por transferencia: ${pesos(P.kits3)}.
- Combos: Aventura ${pesos(P.aventura)} (arnés, correa, porta bolsitas), Paseo ${pesos(P.paseo)} (correa, collar, porta bolsitas), Estilo ${pesos(P.estilo)} (collar, moño, bandana), Sol ${pesos(P.sol)} (gorra y piluso), Identidad ${pesos(P.identidad)} (collar y chapita).
- Sueltos: arnés ${pesos(P.arnes)}, correa ${pesos(P.correa)}, collar ${pesos(P.collar)}, moño ${pesos(P.mono)}, bandana ${pesos(P.bandana)}, porta bolsitas ${pesos(P.bolsitas)}, gorra ${pesos(P.gorra)}, piluso ${pesos(P.piluso)}.
- Chapita grabada a láser ${pesos(P.chapita)}. Combo Manada (3x2): 3 chapitas por ${pesos(P.manada)}. Con dos Combos Manada, la séptima chapita sale ${pesos(P.chapita / 2)} (7 chapitas = ${pesos(2 * P.manada + P.chapita / 2)}). Con un solo Combo Manada más una suelta no hay descuento.
- Código SANZO20: 20% off en productos sueltos y chapitas; no vale en el kit, en los combos Aventura, Paseo, Estilo y Sol, ni en gorra o piluso.
- Pago: Mercado Pago, transferencia al alias sanzopets (3% de descuento) o efectivo solo si retira en persona (efectivo no va para pedidos con parche personalizado).

ENVÍOS por Correo Argentino a todo el país (lo preparamos en un día hábil, después 2 a 5 días hábiles):
${ENVIOS_TXT()}

RETIRO gratis solo en ${PUNTO}, CABA (${MAPAS.scalabrini}): ${HORARIO}. Es un edificio: que avise cuando está a unas cuadras. Ya no hay retiro en Moldes.

TALLES del arnés: S de 41 a 54 cm de contorno de pecho, M de 46 a 61 cm. No hay talles más grandes todavía. Se mide justo detrás de las patas de adelante. El collar regula de 33 a 51 cm. La correa mide 152 cm.

Chapitas: acero inoxidable, más o menos 2 x 2 cm, cuatro formas (circular, huesito, corazón y placa), nueve letras, se graban de los dos lados, puede ir la carita del perro desde una foto (con imagen adelante, el teléfono va atrás). Un año de garantía. Vienen con argolla doble.

FOTOS: el cliente puede mandar fotos. Miralas y respondé según lo que muestran:
- Comprobante de transferencia o de pago: agradecé, decí que lo revisan y que le confirman por acá. Siempre humano: true con motivo "Mandó un comprobante: revisalo y confirmá la venta" (una persona tiene que confirmar la venta). Si se lee el monto, nombralo.
- Foto de su perro: decile algo lindo y concreto del perro (raza, color, cara) sin exagerar. Si viene al caso, contale que puede grabar su carita en la chapita desde esa foto, o ayudalo con el talle según la raza que se ve (si no estás seguro de la raza, preguntale cuánto mide de pecho).
- Foto de un producto nuestro con un problema (roto, mal grabado, falta algo) o de un paquete dañado: pedí disculpas y pasalo a una persona (humano: true).
- Foto de una chapita o un diseño que quiere copiar: decí si se puede hacer con nuestras formas y letras y mandalo a armarla en la web.
- Captura de un error en la web o en el pago: ayudalo con lo que se ve; si no se resuelve, humano: true.
- Si no se entiende qué es, preguntale. Nunca inventes datos que no se ven.

CÓMO RESPONDE EL EQUIPO (usalo de modelo de tono y de datos):

${ejemplos}

Respondé SOLO con un JSON así: {"texto": "...", "humano": false, "motivo": "", "sticker": ""}. "motivo" va solo si humano es true.`
}

/** Datos de este chat para la IA: quién es, sus compras y el stock de hoy. */
export function contextoChat({ cliente, productos = [] } = {}) {
  const partes = []
  if (cliente?.nombre) partes.push(`Se llama ${cliente.nombre}.`)
  if (cliente?.compras?.length) {
    partes.push('Ya nos compró. Sus compras (la más nueva primero):')
    for (const g of cliente.compras.slice(0, 3)) {
      const items = (g.items || []).map((it) => `${it.cant > 1 ? `${it.cant} ` : ''}${it.nombre}`).join(', ')
      partes.push(`- ${g.pedido?.numero || 'venta a mano'} del ${g.date || g.createdAt?.slice(0, 10) || ''}: ${items || 'sin detalle'}. Estado: ${estadoCompra(g)}.`)
    }
  } else partes.push('No figura como cliente: es una consulta nueva.')
  const sinStock = productos.filter((p) => !p.isKit && p.id !== 'chapita' && Number(p.stock) <= 0).map((p) => p.name)
  if (sinStock.length) partes.push(`Sin stock hoy: ${sinStock.join(', ')}. No los ofrezcas; si los pide, decile que te fijás cuándo entran y pasalo a una persona.`)
  return partes.join('\n')
}
