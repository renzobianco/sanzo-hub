// WhatsApp en automático (2026-12-15): qué contesta solo el agente y qué les deja a ellos.
// Lo usan igual el servidor (api/whatsapp.js) y el simulador del hub: lo que se ve en «Probalo» es lo que mandaría.
import { ultimos8, motivoHumano, responderConReglas } from './agenteWa.js'
import { aMedida, buscarLugar, conSaludo, nombreZona } from './respuestaAMedida.js'
import { PUNTOS_RETIRO } from './entrega.js'
import { intenciones, noSeEntiende, plano } from './intencionesWa.js'

/** Más de esto en una hora en un mismo chat: algo raro pasa (otro bot, una discusión). Lo ven ellos. */
export const MAX_POR_HORA = 12

// Lo que no puede contestar bien lo lee, se calla y queda marcado en el hub con el motivo. Al cliente no se le manda nada:
// ni "te paso con alguien" ni una excusa (Renzo, 2026-12-15).
const paraEllos = (motivo) => ({ texto: '', humano: true, motivo, sticker: '', fuente: 'reglas' })
const contesta = (texto, sticker = '') => ({ texto, humano: false, motivo: '', sticker, fuente: 'reglas' })

/** Temas que siempre ven ellos. */
const TEMAS = [
  [/\b(xxl|xl|extra grande|mas grandes?|gigante|grande)\b.*\b(chapita|chapa|medalla|medallita|placa|huesito)s?\b|\b(chapita|chapa|medalla|medallita|placa|huesito)s?\b.*\b(xxl|xl|extra grande|mas grandes?|gigante|grande|tamano)\b/, 'Pregunta por un tamaño grande o XXL (hay medallas que no están en la web)'],
  [/\b(sos|eres|es|hablo con) (un |una )?(robot|bot|maquina|ia|persona|humano)\b/, 'Pregunta si es un robot'],
  [/\b(equivoqu\w*|equivoc\w*|confundi|me olvide|corregi\w*|modific\w*|cancel\w*|cambi(o|ar|arle|arlo|arla|ame|en)|devolu\w*|devolver\w*|arrepent\w*)\b/, 'Quiere cambiar, cancelar o devolver algo'],
  [/\b(factura|monotribut\w*|cuit)\b/, 'Pregunta por la factura'],
  [/^(?!.*transfer).*\b(descuento|rebaja|mas barato|me (haces|hacen|dejas) (un )?(precio|mejor)|precio por (cantidad|\d+)|codigo de)\b/, 'Pide un descuento'],
  [/\b(urgente|apurad[oa]|para (hoy|manana|el (lunes|martes|miercoles|jueves|viernes|sabado|domingo|\d+))|antes (de|del)|navidad|nochebuena|reyes|llega(n|ria)? (hoy|manana|para))\b/, 'Lo necesita para una fecha: confirmale si llega'],
  [/\b(puedo|podria|paso|voy|pasar|retiro|retirar|busco|buscar)\b.*\b(hoy|manana|ahora|en un rato|este (sabado|finde))\b/, 'Quiere pasar a retirar: coordinar'],
  [/\b(cumple|fallecio|murio|se (me )?(perdio|escapo)|perdid[oa])\b/, 'Cuenta algo personal: contestale ustedes'],
]

/** Le debitaron pero la web le dijo que no pasó (Lola, 15/12/2026): se mira el pedido en vez de dudar. */
function sobreElPago(texto, pedidos) {
  const t = plano(texto)
  if (/(dos|2|doble) veces|reembols|devol/.test(t)) return null
  const pago = /\b(pago|pague|abone|compre|compra|plata|dinero|mercado ?pago)\b/.test(t)
  const problema = /descont(o|aron)|debit(o|aron|ado)\b|cobraron|no se (registr|complet|acredit|proces)|no (me )?(paso|figura|aparece|registr|tom)|rechaz|\berror\b/.test(t)
  const yaPago = /\b(transferi|pague|abone|deposite|(hice|mande|realice) (el|la|un|una) (pago|transferencia|deposito))\b/.test(t)
  if (!yaPago && !(pago && problema)) return null
  const ultimo = [...pedidos].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0]
  if (ultimo?.aplicado && ultimo.estado === 'pagado')
    return contesta(`¡Hola! Ya lo revisé: tu pago entró bien y tu pedido ${ultimo.numero} está confirmado 🤎 No tenés que pagar de nuevo. Te avisamos por acá cuando esté listo.`)
  return paraEllos(problema ? 'Dice que pagó y el pago no figura: revisalo en Mercado Pago' : 'Dice que ya pagó: revisalo y confirmá la venta')
}

/** Los mensajes del cliente que todavía no contestamos, juntos (la gente escribe en varios mensajes seguidos). */
export function sinContestar(mensajes = []) {
  const out = []
  for (let i = mensajes.length - 1; i >= 0 && mensajes[i].de === 'cliente'; i--) out.unshift(mensajes[i])
  return out
}

/** ¿Puede estar mandando el comprobante? Una foto, un archivo o "ya te transferí". */
export const hablaDePago = (mensajes) =>
  sinContestar(mensajes).some((m) => ['image', 'document'].includes(m.tipo) || /\b(transferi|pague|abone|deposite|comprobante|transferencia|pago)\b/.test(plano(m.texto)))

const PRODUCTO = 'kits?|arnes|pretal|correas?|collar(?:es)?|monos?|bandanas?|panuelos?|porta ?bolsitas?|gorras?|pilusos?|chapitas?|combo (?:aventura|paseo|estilo|sol|identidad|manada)'
const ID_PRODUCTO = [[/\bkits?\b/, 'kit'], [/\b(arnes|pretal)/, 'arnes'], [/\bcorrea/, 'correa'], [/\bcollar/, 'collar'], [/\bmono/, 'mono'], [/\b(bandana|panuelo)/, 'bandana'], [/\bporta ?bolsita/, 'portabolsa'], [/\bgorra/, 'gorra'], [/\bpiluso/, 'piluso']]

/** Completa lo que da por sentado: "50" después de "¿cuánto mide de pecho?", "¿y la correa?", "¿tienen correas?". */
function conContexto(texto, anterior) {
  const t = plano(texto).trim()
  const solo = t.match(/^(?:mide |tiene |son |unos |como |aprox )*(\d{2,3})(?: ?cms?| ?centimetros)?[.! ]*$/)
  if (solo && /pecho|talle/.test(plano(anterior))) return `mide ${solo[1]} cm de pecho`
  const prod = t.match(new RegExp(`^[¿¡ ]*(?:(?:y|e|ah|ok|el|la|los|las|un|una|de|por|solo) )*(${PRODUCTO})(?: sol[oa]s?)?[?!. ]*$`))
  if (prod) return `cuanto sale ${prod[1]}`
  const tienen = t.match(new RegExp(`\\b(?:tienen|tenes|venden|hay|quiero|quisiera|busco|necesito)(?: (?:comprar|un|una|el|la|los|las|algun|solo))* (${PRODUCTO})\\b`))
  if (tienen && !/chapit/.test(tienen[1]) && !/cuanto|precio|color|talle|mide|medida/.test(t)) return `${texto} cuanto sale ${tienen[1]}`
  return texto
}

const SALUDO = /^(?:(?:hola+|buenas+|holis|buen(?:os|as)? (?:dias?|tardes?|noches?)|que tal|como (?:estas|estan|andas|va|andan)|todo bien|(?:tengo |tenia )?una (?:consulta|pregunta|duda)|(?:queria|quisiera|quiero) (?:consultar|preguntar|hacer)(?:te|les)?(?: algo| una consulta| una pregunta)?)[\s!?.,¿¡]*)+$/
const CIERRE = /^(?:(?:ok+|oka+|okey|dale+|listo|perfecto|genial|buenisimo|barbaro|joya|de una|excelente|(?:muchas |mil |muchisimas )?gracias+|super|ah|bueno|entiendo|entendido|muy amables?|te aviso|les aviso|lo pienso|despues (?:te|les) (?:aviso|escribo))[\s!.,]*)+$/

/**
 * Qué hacer con lo último que escribió: { texto, humano, motivo, sticker, fuente } o null si no hay que contestar nada
 * (una reacción, un sticker, un "gracias" después de despedirnos). Con humano: true no se le manda nada y queda para ellos.
 * `pensarIA(mensajes)`: opcional, la respuesta de la IA; si falla, siguen las reglas. `productos`: con su stock.
 */
export async function decidir({ mensajes, cliente, telefono = '', pedidos = [], compras = [], productos = [], pensarIA = null, recienPagado = '' }) {
  const nuevos = sinContestar(mensajes)
  const conTexto = nuevos.filter((m) => !['sticker', 'reaction'].includes(m.tipo))
  if (!conTexto.length) return null
  const texto = conTexto.map((m) => m.texto || '').filter((x) => !/^\[(Foto|Sticker)\]$/.test(x)).join('\n').replace(/\b(?:ja|je|ji|ha){2,}j?\b/gi, ' ').trim()
  // Sin emojis para entenderlo: "gracias 🥰" es "gracias".
  const limpio = texto.replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|️|‍/gu, ' ').replace(/\s+/g, ' ').trim()
  const t = plano(limpio)
  const foto = conTexto.some((m) => m.imagen || m.mediaId || m.tipo === 'image')
  const nuestros = mensajes.filter((m) => m.de !== 'cliente' && m.texto)

  // Mandó el comprobante (o avisó que pagó) y la plata ya figura en Mercado Pago: se le confirma.
  if (recienPagado) return contesta(`¡Gracias! Ya vimos tu transferencia y tu pedido ${recienPagado} quedó confirmado 🤎 Te avisamos por acá cuando esté listo.`, 'festejo')

  if (mensajes.filter((m) => m.de === 'agente' && Date.parse(m.fecha) > Date.now() - 3600e3).length >= MAX_POR_HORA) return paraEllos('Muchos mensajes seguidos en una hora')
  const otro = conTexto.find((m) => ['audio', 'video', 'document', 'location', 'contacts'].includes(m.tipo))
  if (otro) return paraEllos({ audio: 'Mandó un audio', video: 'Mandó un video', document: 'Mandó un archivo (puede ser un comprobante)' }[otro.tipo] || 'Mandó algo que el agente no puede leer')
  if (!foto && /^[\s!.,?]*$|^(?:ja|je|ji|aj|ha)[jaeih\s!.]*$/.test(t)) return null // solo emojis o una risa

  // Solo ve los pedidos de ese celular: el estado de un pedido ajeno no se le cuenta a cualquiera que sepa el número.
  const k = ultimos8(telefono)
  const suyos = k.length === 8 ? pedidos.filter((o) => ultimos8(o.cliente?.celular) === k) : []
  const susCompras = k.length === 8 ? compras.filter((g) => ultimos8(g.celular) === k) : []
  const pago = foto ? null : sobreElPago(limpio, suyos)
  if (pago) return pago
  for (const [re, motivo] of TEMAS) if (re.test(t)) return paraEllos(motivo)
  const motivo = /\basesor/.test(t) && /\b(talle|medida)/.test(t) ? '' : motivoHumano(limpio)
  if (motivo) return paraEllos(motivo)
  const numero = limpio.toUpperCase().match(/\bSZ-?\s?([A-Z0-9]{6})\b/)
  if (numero && !suyos.some((o) => o.numero === `SZ-${numero[1]}`)) return paraEllos(`Pregunta por el pedido SZ-${numero[1]}, que no es de este celular`)

  if (pensarIA) {
    const r = await pensarIA(mensajes).catch(() => null)
    if (r?.humano) return { ...r, texto: '', sticker: '', fuente: 'ia' }
    if (r?.texto) return { ...r, fuente: 'ia' }
  }
  if (foto) return paraEllos(/comprobante|transfer|pag(o|ue)|abone/.test(t) ? 'Mandó un comprobante: revisalo y confirmá la venta' : 'Mandó una foto (sin la IA no la puede ver)')

  // ---------- Reglas ----------
  if (CIERRE.test(t)) {
    // Ya nos despedimos: no seguir contestando "de nada" para siempre.
    if (!nuestros.length || /cualquier otra duda/i.test(nuestros.at(-1).texto)) return null
    return /gracias/.test(t) ? contesta('¡Gracias a vos! 🤎 Cualquier otra duda, estamos por acá.', 'gracias') : contesta('¡Genial! 🤎 Cualquier otra duda, estamos por acá.')
  }
  if (SALUDO.test(t)) {
    const hola = t.match(/\bbuen(?:os|as)? (?:dias?|tardes?|noches?)/)?.[0] || 'hola'
    return { ...contesta(conNombre(responderConReglas(hola, {}).texto, cliente)), sticker: cliente?.esCliente ? 'hola' : '' }
  }

  // Pregunta por su pedido: si ya compró con ese celular, se mira el último.
  const porSuPedido = /\b(donde|cuando|como|ya|llego|salio|estado|seguimiento|codigo)\b.*\b(mi|mis) (pedido|compra|paquete|envio|chapitas?|kit)\b|\b(mi|mis) (pedido|compra|paquete|envio|chapitas?|kit)\b.*\b(llega\w*|salio|esta|estan|listas?|listos?|viene|enviaron|despach\w+)\b|\b(numero|codigo|link) de seguimiento\b|\bya (esta|estan|salio|salieron|lo enviaron|la enviaron|lo despacharon)\b/.test(t)
  if (numero || porSuPedido) {
    const ultimo = [...suyos].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))[0]?.numero
    const n = numero ? `SZ-${numero[1]}` : susCompras[0]?.pedido?.numero || ultimo
    const r = n && aMedida(n, { pedidos: suyos, compras: susCompras }).find((x) => x.clave === 'm-pedido')
    return r ? contesta(sinMoldes(r.texto), /en camino|listo para retirar/.test(r.titulo) ? 'enCamino' : '') : paraEllos('Pregunta por su pedido y no lo encuentro con este celular')
  }

  const anterior = nuestros.at(-1)?.texto || ''
  const suyosAntes = mensajes.slice(0, mensajes.length - nuevos.length).filter((m) => m.de === 'cliente' && m.texto).map((m) => m.texto)
  // Le preguntamos la provincia porque el lugar se repite: lo que contesta completa lo que había dicho.
  const consulta = /¿De qué provincia sos\?/.test(anterior) && suyosAntes.length ? `envio a ${buscarLugar(suyosAntes.at(-1), true)?.nombre || ''}, ${limpio}` : conContexto(limpio, anterior)
  const preguntaMedida = /\b(mide|miden|medidas?|largo)\b/.test(plano(consulta)) && !/\b(precio|sale|cuesta|vale)\b/.test(plano(consulta))
  const todas = aMedida(consulta, { pedidos: suyos, compras: susCompras }).filter((x) => !/moldes/.test(x.clave) && !(preguntaMedida && x.clave === 'm-precio'))
  const lugar = buscarLugar(consulta, true)
  const raras = noSeEntiende(consulta, `${lugar ? `${lugar.nombre} ${nombreZona(lugar.zona)} gran buenos aires capital federal` : ''} ${todas.map((x) => (x.clave === 'm-talle' ? x.titulo : '')).join(' ')}`)
  if (raras.length) return paraEllos(`No entendí «${raras.slice(0, 4).join(', ')}»`)
  // El nombre se repite en varias provincias y el envío no sale lo mismo: se pregunta.
  if (todas.some((x) => x.otros?.length)) return contesta(conSaludo(limpio, '¡Enviamos a todo el país! ¿De qué provincia sos? Así te paso el envío exacto 🥰'))

  // Sin stock no se ofrece.
  const ids = ID_PRODUCTO.filter(([re]) => re.test(plano(consulta))).map(([, id]) => id)
  const agotado = productos.find((p) => ids.includes(p.id) && Number(p.stock) <= 0)
  if (agotado) return paraEllos(`Pregunta por ${agotado.name}, que está sin stock`)

  const sobran = new Set(todas.flatMap((x) => x.reemplaza || []))
  const generales = intenciones(consulta, todas.map((x) => x.clave)).filter((x) => !sobran.has(x.clave))
  // Si ya dijo de dónde es, no se le vuelve a preguntar.
  const yaDijo = suyosAntes.some((x) => buscarLugar(x, true))
  const partes = [...todas, ...generales].map((x) => sinMoldes(x.texto)).map((x) => (yaDijo ? x.replace(/\s*¿De dónde sos\? Así te paso el envío\./, '') : x))
  if (!partes.length) return paraEllos('No supo qué contestar')
  if (partes.length > 3) return paraEllos('Pregunta muchas cosas juntas')
  // Ya le dijimos exactamente esto: si vuelve a preguntar es porque no le sirvió.
  if (nuestros.slice(-4).some((m) => m.texto.includes(partes[0]))) return paraEllos('Volvió a preguntar lo mismo: no le sirvió la respuesta')
  const respuesta = unir(partes)
  return contesta(nuestros.length ? respuesta : conNombre(conSaludo(limpio, respuesta), cliente))
}

const conNombre = (texto, cliente) => {
  const n = cliente?.nombre?.trim().split(/\s+/)[0]
  return n ? texto.replace(/^¡Hola([!,])/, (_, s) => `¡Hola, ${n.charAt(0).toUpperCase() + n.slice(1).toLowerCase()}${s}`) : texto
}
/** El retiro en Moldes está apagado (web, 2026-12-14): no se ofrece. */
const sinMoldes = (x) => x.replace(` o en ${PUNTOS_RETIRO.moldes}`, '')
/** Varias respuestas en un mensaje: la pregunta ("¿de dónde sos?") queda solo en la última. */
const unir = (partes) => partes.map((x, i) => (i < partes.length - 1 ? x.replace(/\s*¿[^?]*\?[^¿?]*$/u, '').trim() || x : x)).join('\n\n')
