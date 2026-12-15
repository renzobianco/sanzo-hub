// Pedidos de la web que quedaron sin pagar: por qué no pasó el pago y qué escribirle a cada uno.
// El motivo lo guarda el webhook de Mercado Pago en o.pago.detalle (status_detail).

// Mismo descuento y cuenta que muestra la web (sanzo-web/data/products.ts → transferencia).
export const DESCUENTO_TRANSFERENCIA = 0.03
const ALIAS = 'sanzopets'
const TITULAR = 'Santino Bruno Miani'

const pesos = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-AR')}`
const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const juntar = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0] || '')

/**
 * `nosotros`: lo que se lee en la tarjeta del Hub. `cliente`: sigue a "el pago … no pasó:".
 * `probar`: sigue a "Podés …" (siempre se le suma la transferencia).
 */
const OTRA_TARJETA = 'probar con otra tarjeta'
const REVISAR = (que) => ({
  nosotros: `Cargó mal ${que}`,
  cliente: `parece que hubo un error al cargar ${que}`,
  probar: 'intentarlo de nuevo revisando ese dato, usar otra tarjeta',
})
const SEGURIDAD = {
  nosotros: 'Mercado Pago lo frenó por seguridad',
  cliente: 'Mercado Pago lo frenó con un control de seguridad automático. A veces pasa y no es por algo que hayas hecho mal',
  probar: OTRA_TARJETA,
}
const MOTIVOS = {
  rejected_high_risk: SEGURIDAD,
  cc_rejected_high_risk: SEGURIDAD,
  cc_rejected_blacklist: SEGURIDAD,
  cc_rejected_call_for_authorize: {
    nosotros: 'El banco le pide autorizar la compra',
    cliente: 'el banco te pide que autorices la compra',
    probar: 'autorizarla con tu banco e intentar de nuevo, usar otra tarjeta',
  },
  cc_rejected_card_disabled: {
    nosotros: 'La tarjeta no está activa',
    cliente: 'la tarjeta figura como no activada (se activa hablando con el banco)',
    probar: OTRA_TARJETA,
  },
  cc_rejected_insufficient_amount: {
    nosotros: 'No le alcanzó el saldo o el límite',
    cliente: 'la tarjeta no autorizó el monto',
    probar: OTRA_TARJETA,
  },
  cc_rejected_invalid_installments: {
    nosotros: 'La tarjeta no acepta esas cuotas',
    cliente: 'la tarjeta no acepta la cantidad de cuotas que elegiste',
    probar: 'intentarlo con otras cuotas, usar otra tarjeta',
  },
  cc_rejected_max_attempts: {
    nosotros: 'Llegó al límite de intentos con esa tarjeta',
    cliente: 'esa tarjeta llegó al límite de intentos',
    probar: OTRA_TARJETA,
  },
  cc_rejected_duplicated_payment: {
    nosotros: 'Mercado Pago lo tomó como pago repetido: fijate que no haya pagado ya',
    cliente: 'Mercado Pago lo tomó como un pago repetido',
    probar: OTRA_TARJETA,
  },
  cc_rejected_bad_filled_card_number: REVISAR('el número de la tarjeta'),
  cc_rejected_bad_filled_date: REVISAR('la fecha de vencimiento'),
  cc_rejected_bad_filled_security_code: REVISAR('el código de seguridad'),
  cc_rejected_bad_filled_other: REVISAR('los datos de la tarjeta'),
  expired: {
    nosotros: 'Se venció el plazo para pagar',
    cliente: 'se venció el plazo para completarlo',
    probar: 'volver a intentarlo con tarjeta',
  },
}
const SIN_MOTIVO = { nosotros: 'El banco o Mercado Pago no lo aprobó', cliente: 'el banco o Mercado Pago no lo aprobó', probar: OTRA_TARJETA }

export function motivoRechazo(o) {
  if (o?.estado !== 'rechazado') return null
  const m = MOTIVOS[o.pago?.detalle] || SIN_MOTIVO
  // Pagaba con plata de su cuenta de Mercado Pago: no había "otra" tarjeta, la opción es usar una.
  return m.probar === OTRA_TARJETA && o.pago?.medio === 'account_money' ? { ...m, probar: 'probar con una tarjeta en vez del dinero en cuenta' } : m
}

/** Pagó y Mercado Pago todavía lo está revisando: no hay que pedirle que pague de nuevo. */
export const pagoEnRevision = (o) =>
  !o.aplicado && o.estado === 'pendiente_pago' && (['in_process', 'authorized'].includes(o.pago?.estado) || /contingency|review/.test(o.pago?.detalle || ''))

/** Se quedó antes de pagar, el pago no pasó, o eligió transferencia y no subió el comprobante. */
export const estaSinPagar = (o) =>
  !o.aplicado &&
  !pagoEnRevision(o) &&
  (o.estado === 'pendiente_pago' || o.estado === 'rechazado' || (o.estado === 'transferencia' && !(Array.isArray(o.comprobantes) && o.comprobantes.length)))

const ms = (iso) => Date.parse(iso || '') || 0

/** ¿Ya le escribimos por esto? Si después del mensaje volvió a intentar y lo rechazaron, hay que escribirle otra vez. */
export const yaLeEscribimos = (o) => !!o.escritoAt && !(o.estado === 'rechazado' && !o.aplicado && ms(o.pago?.fecha) > ms(o.escritoAt))

/** Por qué datos se reconoce a la persona: celular, DNI o mail (a veces en el segundo intento cambia uno). */
const clavesDe = (o) => {
  const digitos = (v) => String(v || '').replace(/\D/g, '')
  const tel = digitos(o.cliente?.celular).slice(-8)
  const dni = digitos(o.cliente?.dni)
  const mail = String(o.cliente?.email || '').trim().toLowerCase()
  return [tel.length === 8 && `t${tel}`, dni.length >= 7 && `d${dni}`, mail && `m${mail}`].filter(Boolean)
}

/** Junta los pedidos de la misma persona: alcanza con que coincida uno de sus datos. */
function porPersona(orders) {
  const grupoDe = new Map() // clave → { pedidos, claves }
  for (const o of orders) {
    const claves = clavesDe(o)
    if (!claves.length) continue
    const g = { pedidos: [o], claves: new Set(claves) }
    for (const otro of new Set(claves.map((k) => grupoDe.get(k)).filter(Boolean))) {
      g.pedidos.push(...otro.pedidos)
      otro.claves.forEach((k) => g.claves.add(k))
    }
    g.claves.forEach((k) => grupoDe.set(k, g))
  }
  return [...new Set(grupoDe.values())].map((g) => g.pedidos)
}

/**
 * Cuando alguien prueba varias veces queda un pedido por intento. Devuelve, por id:
 *  - reemplazo: Map id → pedido que vale en su lugar (después pagó otro, o es un intento repetido).
 *  - intentos: Map id → cuántas veces intentó (para el que vale).
 */
export function agruparIntentos(orders) {
  const reemplazo = new Map()
  const intentos = new Map()
  for (const grupo of porPersona(orders)) {
    const pendientes = []
    for (const o of grupo.filter(estaSinPagar)) {
      const pagado = grupo.find((x) => x.aplicado && ms(x.aplicadoAt || x.createdAt) > ms(o.createdAt))
      if (pagado) reemplazo.set(o.id, pagado)
      else pendientes.push(o)
    }
    if (!pendientes.length) continue
    pendientes.sort((a, b) => ms(b.createdAt) - ms(a.createdAt))
    // Vale el más nuevo, salvo que ya le hayamos escrito por otro después del último intento.
    const vale = pendientes.find((o) => yaLeEscribimos(o) && ms(o.escritoAt) > ms(pendientes[0].createdAt)) || pendientes[0]
    for (const o of pendientes) if (o !== vale) reemplazo.set(o.id, vale)
    intentos.set(vale.id, pendientes.length)
  }
  return { reemplazo, intentos }
}

/** Nombre de la mascota en una chapita: "Huesito · Con su foto · Lali · Tel. …" → "Lali". */
export function mascotaDe(opcion) {
  const partes = String(opcion || '').split(' · ').map((x) => x.trim())
  const n = partes.slice(1).find((x) => x && !/^con (su foto|tu imagen)$/i.test(x))
  return n && !/^(atrás:|tel\.|letra |tamaño )/i.test(n) ? n : ''
}
const nombrePropio = (n) => (n === n.toUpperCase() || n === n.toLowerCase() ? n.toLowerCase().replace(/(^|\s)\S/g, (l) => l.toUpperCase()) : n)

/** Qué compró, para seguir a "el pago de …": "las chapitas de Tony y Momi", "tu Kit Completo (talle S)". */
export function queCompro(o) {
  const items = o.items || []
  const chapitas = items.filter((it) => /chapita/i.test(it.nombre))
  const mascotas = [...new Set(chapitas.map((it) => nombrePropio(mascotaDe(it.opcion))).filter(Boolean))]
  const unidades = chapitas.reduce((a, it) => a + (Number(it.cantidad) || 1), 0)
  const textoChapitas = !chapitas.length ? '' : mascotas.length ? `${unidades > 1 ? 'las chapitas' : 'la chapita'} de ${juntar(mascotas)}` : unidades > 1 ? 'tus chapitas' : 'tu chapita'
  const otros = items
    .filter((it) => !chapitas.includes(it))
    .map((it) => {
      const detalle = String(it.opcion || '').split(' · ').filter((x) => /^(talle|color|gorra|piluso)\b/i.test(x.trim())).join(', ')
      return `${Number(it.cantidad) > 1 ? `${it.cantidad} × ` : ''}${it.nombre}${detalle ? ` (${detalle.charAt(0).toLowerCase()}${detalle.slice(1)})` : ''}`
    })
  if (!otros.length) return textoChapitas || 'tu pedido'
  if (otros.length === 1 && !textoChapitas) return /^\d/.test(otros[0]) ? `tu pedido (${otros[0]})` : `tu ${otros[0]}`
  return `tu pedido (${juntar([...otros, textoChapitas].filter(Boolean))})`
}
const deQue = (o) => `de ${queCompro(o)}`

/** Lo que tiene que transferir. Si ya había elegido transferencia, el total viene con el descuento. */
export const montoTransferencia = (o) => Math.round((Number(o.total) || 0) * (o.medioPago === 'transferencia' ? 1 : 1 - DESCUENTO_TRANSFERENCIA))

const conEnvio = (o) => (/^\$/.test(String(o.envio || '').trim()) ? ' con el envío incluido' : '')
const porTransferencia = (o) =>
  o.envioACotizar || !(Number(o.total) > 0)
    ? 'pagarlo por transferencia con 3% de descuento'
    : `pagarlo por transferencia con 3% de descuento (te queda en ${pesos(montoTransferencia(o))}${conEnvio(o)})`

const hola = (o) => {
  const nombre = String(o.cliente?.nombre || '').trim().split(/\s+/)[0]
  return `¡Hola${nombre ? ` ${nombrePropio(nombre)}` : ''}!`
}

/** Primer mensaje, según en qué se quedó y por qué. */
export function mensajeSinPagar(o) {
  const inicio = `${hola(o)} ¿Cómo estás? Te escribimos de Sanzo 🐾.`
  if (o.estado === 'rechazado') {
    const m = motivoRechazo(o)
    return `${inicio} Vimos que el pago ${deQue(o)} no pasó: ${m.cliente}. Tu pedido quedó guardado. Podés ${m.probar} o ${porTransferencia(o)}. ¿Qué te queda más cómodo? Te ayudamos por acá.`
  }
  if (o.estado === 'transferencia') {
    return `${inicio} Tu pedido ${o.numero || ''} quedó guardado y solo falta la transferencia de ${pesos(montoTransferencia(o))}. Si ya la hiciste, mandanos el comprobante por acá y lo empezamos a preparar. ¿Necesitás que te pasemos los datos de nuevo?`
  }
  const soloChapitas = (o.items || []).length > 0 && o.items.every((it) => /chapita/i.test(it.nombre))
  return `${inicio} Vimos que te quedó pendiente el pago ${deQue(o)}. Te guardamos el pedido. Podés terminarlo con tarjeta o Mercado Pago, o ${porTransferencia(o)}. ¿Te surgió alguna duda con ${soloChapitas ? 'el diseño' : 'el talle'}, el envío o el pago? Contanos y lo resolvemos.`
}

/** Segundo mensaje, para el que no contestó o no terminó de pagar. */
export function mensajeInsistir(o) {
  const inicio = `${hola(o)} Te escribimos de nuevo de Sanzo 🐾.`
  if (o.estado === 'transferencia') return `${inicio} Seguimos guardando tu pedido ${o.numero || ''}. ¿Pudiste hacer la transferencia? Cualquier duda, contanos.`
  const probar = o.estado === 'rechazado' ? motivoRechazo(o).probar : 'pagarlo con tarjeta'
  return `${inicio} Seguimos guardando tu pedido y falta el pago ${deQue(o)}. Podés ${probar} o ${porTransferencia(o)}. ¿Querés que te ayudemos a terminarlo?`
}

/** Para cuando contesta que prefiere transferir. */
export const datosTransferencia = (o) =>
  `¡Genial! Transferí ${pesos(montoTransferencia(o))} al alias ${ALIAS} (a nombre de ${TITULAR}) y mandanos el comprobante por acá. Apenas lo vemos, empezamos a preparar tu pedido 🤎`

export const tituloRechazo = (o) => mayus(motivoRechazo(o)?.nosotros || '')
