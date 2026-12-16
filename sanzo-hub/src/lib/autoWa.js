// WhatsApp en automático (2026-12-15): qué contesta solo el agente y qué le pasa a una persona.
// Lo usan igual el servidor (api/whatsapp.js) y el simulador del hub: lo que se ve en «Probalo» es lo que mandaría.
import { responderConReglas, AVISO_HUMANO, ultimos8, motivoHumano } from './agenteWa.js'
import { conSaludo } from './respuestaAMedida.js'
import { RESPUESTAS } from '../data/respuestas.js'
import { cobertura } from './buscarRespuesta.js'

// Respuestas guardadas que puede mandar sin que nadie mire: solo las informativas. Las que afirman algo que hay que
// verificar («recibimos tu pago», «lo cambiamos», una devolución) quedan afuera y las manda una persona.
const SEGURAS = new Set([
  'info', 'consulta', 'como-compro', 'gracias', 'medidas', 'dos-lados', 'foto-perro', 'formas', 'como-quedan', 'dos-telefonos', 'gatos',
  'en-el-momento', 'gancho', 'garantia', 'precio', 'precio-combos', 'medios', 'efectivo', 'transferencia', 'envio-precio', 'demora',
  'puntos', 'direccion-scalabrini', 'retiro-timbre', 'retira-otro', 'kit', 'kit-color', 'kits-3', 'correa-arnes', 'collar-chico',
  'talle', 'talle-no', 'm-envio', 'm-talle', 'm-precio', 'm-pedido', 'm-scalabrini',
])
/** Más de esto en una hora en un mismo chat: algo raro pasa (otro bot, una discusión). Lo ve una persona. */
export const MAX_POR_HORA = 12

const plano = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const aPersona = (motivo, texto = AVISO_HUMANO) => ({ texto, humano: true, motivo, sticker: '', fuente: 'reglas' })

/** Le debitaron pero la web le dijo que no pasó (Lola, 15/12/2026): se mira el pedido en vez de dudar. */
function pagoDudoso(texto, pedidos) {
  const t = plano(texto)
  if (/(dos|2|doble) veces|reembols|devol/.test(t)) return null
  const pago = /\b(pago|pague|abone|compre|compra|plata|dinero|mercado ?pago)\b/.test(t)
  const problema = /descont|debit|cobraron|cobro|no se (registr|complet|acredit|proces)|no (me )?(paso|figura|aparece|registr|tom)|rechaz|error/.test(t)
  const yaPago = /\b(transferi|pague|abone|deposite|(hice|mande|realice) (el|la|un|una) (pago|transferencia|deposito))\b/.test(t)
  if (!yaPago && !(pago && problema)) return null
  const ultimo = [...pedidos].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0]
  if (ultimo?.aplicado && ultimo.estado === 'pagado')
    return { texto: `¡Hola! Ya lo revisé: tu pago entró bien y tu pedido ${ultimo.numero} está confirmado 🤎 No tenés que pagar de nuevo. Te avisamos por acá cuando esté listo.`, humano: false, motivo: '', sticker: '', fuente: 'reglas' }
  if (!problema) return aPersona('Dice que ya pagó: revisalo y confirmá la venta', '¡Gracias por avisarnos! Lo revisamos y te confirmamos por acá 🤎 Si tenés el comprobante, mandanoslo.')
  return aPersona('Dice que pagó y el pago no figura: revisalo en Mercado Pago', 'Gracias por avisarnos. Por las dudas no pagues de nuevo: ya lo revisa alguien del equipo y te responde por acá 🤎')
}

/** Los mensajes del cliente que todavía no contestamos, juntos (la gente escribe en varios mensajes seguidos). */
export function sinContestar(mensajes = []) {
  const out = []
  for (let i = mensajes.length - 1; i >= 0 && mensajes[i].de === 'cliente'; i--) out.unshift(mensajes[i])
  return out
}

/**
 * Qué hacer con lo último que escribió: { texto, humano, motivo, sticker, fuente } o null si no hay que contestar nada
 * (una reacción, un sticker). Con humano: true se manda `texto` una vez y el chat queda para una persona.
 * `pensarIA(mensajes)`: opcional, la respuesta de la IA; si falla, siguen las reglas.
 */
export async function decidir({ mensajes, cliente, telefono = '', pedidos = [], compras = [], pensarIA = null }) {
  const nuevos = sinContestar(mensajes)
  const conTexto = nuevos.filter((m) => !['sticker', 'reaction'].includes(m.tipo))
  if (!conTexto.length) return null
  const texto = conTexto.map((m) => m.texto || '').filter((t) => !/^\[(Foto|Sticker)\]$/.test(t)).join('\n').trim()
  const foto = conTexto.some((m) => m.imagen || m.mediaId || m.tipo === 'image')

  const haceUnaHora = Date.now() - 3600e3
  if (mensajes.filter((m) => m.de === 'agente' && Date.parse(m.fecha) > haceUnaHora).length >= MAX_POR_HORA) return { ...aPersona('Muchos mensajes seguidos en una hora'), texto: '' }
  const otro = conTexto.find((m) => ['audio', 'video', 'document', 'location', 'contacts'].includes(m.tipo))
  if (otro) return aPersona({ audio: 'Mandó un audio', video: 'Mandó un video', document: 'Mandó un archivo (puede ser un comprobante)' }[otro.tipo] || 'Mandó algo que el agente no puede leer')

  // Solo ve los pedidos de ese celular: el estado de un pedido ajeno no se le cuenta a cualquiera que sepa el número.
  const k = ultimos8(telefono)
  const suyos = k.length === 8 ? pedidos.filter((o) => ultimos8(o.cliente?.celular) === k) : []
  const susCompras = k.length === 8 ? compras.filter((g) => ultimos8(g.celular) === k) : []
  const dudoso = pagoDudoso(texto, suyos)
  if (dudoso) return dudoso
  if (/\b(factura|monotribut|cuit)/.test(plano(texto))) return aPersona('Pregunta por la factura')
  if (/\b(descuento|rebaja|me (haces|hacen|dejas) (un )?(precio|mejor)|precio por (cantidad|\d+)|mas barato)/.test(plano(texto))) return aPersona('Pide un descuento o precio por cantidad')
  if (/\b(equivoqu|equivoc|confundi|me olvide|corregi|modific|cancel|cambi(o|ar|arle|arlo|arla|ame|en)\b)/.test(plano(texto))) return aPersona('Quiere cambiar o cancelar algo de un pedido')
  const motivo = motivoHumano(texto)
  if (motivo) return aPersona(motivo)
  const numero = texto.toUpperCase().match(/\bSZ-?\s?([A-Z0-9]{6})\b/)
  if (numero && !suyos.some((o) => o.numero === `SZ-${numero[1]}`)) return aPersona(`Pregunta por el pedido SZ-${numero[1]}, que no es de este celular`)

  if (pensarIA) {
    const r = await pensarIA(mensajes).catch(() => null)
    if (r?.humano) return { ...r, texto: r.texto || AVISO_HUMANO, fuente: 'ia' }
    if (r?.texto) return { ...r, fuente: 'ia' }
  }
  const r = responderConReglas(texto, { pedidos: suyos, compras: susCompras, cliente, foto })
  if (r.humano) return foto ? r : aPersona(r.motivo)
  // Las generales salen por parecido de palabras. Vale la elegida si es segura y habla de al menos la mitad de lo que
  // preguntó; si no, otra segura que hable justo de eso ("cuánto mide la chapita" se parecía más a la del precio).
  const claves = r.claves || []
  const segura = claves.length > 0 && claves.every((c) => SEGURAS.has(c))
  if (segura && claves.some((c) => c.startsWith('m-') || c === 'consulta' || c === 'gracias')) return r
  const general = RESPUESTAS.find((x) => x.clave === claves[0])
  const comoPagar = /\b(como|donde) (hago para |puedo |se )?(pago|pagar|abono|abonar|paga)\b/.test(plano(texto))
  if (!comoPagar && segura && general && cobertura(general, texto) >= 0.5) return r
  const justa = RESPUESTAS.find((x) => (comoPagar ? x.clave === 'medios' : SEGURAS.has(x.clave) && x.clave !== 'puntos' && cobertura(x, texto) >= 0.99))
  if (!justa) return aPersona(claves.length ? 'El agente no estaba seguro de qué contestar' : 'El agente no supo qué contestar')
  return { texto: conSaludo(texto, justa.texto), humano: false, motivo: '', sticker: '', fuente: 'reglas' }
}
