// Arma la respuesta con los datos que trae el mensaje del cliente (Santino, 2026-12-13: "lo más personalizado posible",
// sin mandarle toda la lista): de qué ciudad es, qué producto quiere, qué perro tiene o su número de pedido.
// Todo se resuelve acá adentro, sin mandar el mensaje a ningún lado.
import LOCALIDADES from '../data/localidades.json' with { type: 'json' } // datos.gob.ar (Georef), por zona de envío
import { ENVIO, PRECIOS as P, pesos } from '../data/tienda.js'
import { HORARIO, MAPAS } from '../data/respuestas.js'
import { PUNTOS_RETIRO, RETIRO_ACTIVO } from './entrega.js'
import { linkFacil } from './seguimiento.js'

const plano = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const junto = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}` : xs[0])
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1)

// ---------- Lugares ----------
const BARRIOS = 'Agronomía|Almagro|Balvanera|Barracas|Belgrano|Boedo|Caballito|Chacarita|Coghlan|Colegiales|Constitución|Flores|Floresta|La Boca|La Paternal|Liniers|Mataderos|Monte Castro|Montserrat|Nueva Pompeya|Núñez|Palermo|Parque Avellaneda|Parque Chacabuco|Parque Chas|Parque Patricios|Puerto Madero|Recoleta|Retiro|Saavedra|San Cristóbal|San Nicolás|San Telmo|Vélez Sarsfield|Versalles|Villa Crespo|Villa del Parque|Villa Devoto|Villa Lugano|Villa Luro|Villa Ortúzar|Villa Pueyrredón|Villa Real|Villa Riachuelo|Villa Santa Rita|Villa Soldati|Villa Urquiza|Congreso|Once|Barrio Norte|Las Cañitas'
const lugares = new Map() // nombre sin tildes → [{ nombre, zona }]
const sumar = (nombre, zona) => {
  const k = plano(nombre).replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
  const ya = lugares.get(k) || []
  if (!ya.some((x) => x.zona === zona)) lugares.set(k, [...ya, { nombre, zona }])
}
// Primero lo más conocido: si el nombre se repite en otra provincia, gana el primero y los demás quedan para elegir.
for (const n of ['CABA', 'Capital Federal', 'Capital', 'Ciudad de Buenos Aires', 'Ciudad Autónoma de Buenos Aires']) sumar(n, 'CABA')
for (const n of ['GBA', 'Gran Buenos Aires', 'Zona Oeste', 'Zona Norte', 'Zona Sur', 'Conurbano', 'San Martín', 'Laferrere', 'Don Torcuato', 'Pacheco', 'Lanús', 'José C. Paz']) sumar(n, 'GBA')
for (const [n, z] of [['Bariloche', 'Río Negro'], ['Carlos Paz', 'Córdoba'], ['Mar del Plata', 'Buenos Aires'], ['Rosario', 'Santa Fe'], ['Santa Rosa', 'La Pampa'], ['La Costa', 'Buenos Aires'], ['Iguazú', 'Misiones'], ['Puerto Iguazú', 'Misiones'], ['Resistencia', 'Chaco'], ['Paraná', 'Entre Ríos'], ['San Rafael', 'Mendoza']]) sumar(n, z)
for (const z of Object.keys(ENVIO)) if (z !== 'GBA' && z !== 'CABA') sumar(z, z)
for (const n of BARRIOS.split('|')) sumar(n, 'CABA')
for (const z of ['GBA', ...Object.keys(LOCALIDADES).filter((x) => x !== 'GBA')]) for (const n of LOCALIDADES[z].split('|')) sumar(n, z)

// Nombres de lugares que también son palabras de todos los días: solas no cuentan, salvo "soy de / vivo en / envío a".
const COMUNES = new Set('retiro once capital flores esperanza victoria paz centro union progreso colon pilar estacion correo sucursal domicilio casa kit perro gato talle letra corazon placa collar correa pago efectivo dia semana sabado libertad independencia mercedes rosas juarez colonia'.split(' '))
const NUNCA = new Set('correo sucursal domicilio casa kit perro gato talle letra corazon placa collar correa pago efectivo dia semana sabado chapita chapitas estacion moldes scalabrini ortiz la el los las'.split(' '))
const ANTES = /^(a|al|de|en|hasta|para|desde|hacia|por|localidad|ciudad|provincia|zona|barrio|partido)$/

// A una letra de distancia ("avellaned" → "avellaneda"), solo para nombres largos.
function parecido(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
}

/** { nombre, zona, otros: [{ nombre, zona }] } o null. `sueltas`: acepta el nombre sin "a / de / en" adelante. */
export function buscarLugar(mensaje, sueltas = false) {
  const ws = plano(mensaje).split(/[^a-z0-9]+/).filter(Boolean)
  // "retirar en Moldes / Scalabrini Ortiz" es nuestro punto de retiro, no de dónde es el cliente.
  const ocupado = new Set()
  ws.forEach((w, i) => /^(moldes|scalabrini|ortiz)$/.test(w) && ocupado.add(i))
  const hallados = []
  for (let n = 5; n >= 1; n--) {
    for (let i = 0; i + n <= ws.length; i++) {
      if ([...Array(n).keys()].some((j) => ocupado.has(i + j))) continue
      const k = ws.slice(i, i + n).join(' ')
      if (n === 1 && NUNCA.has(k)) continue
      const conAntes = i > 0 && ANTES.test(ws[i - 1])
      let l = lugares.get(k)
      if (!l && n === 1 && k.length >= 7 && conAntes) for (const [kk, v] of lugares) if (!kk.includes(' ') && parecido(k, kk)) { l = v; break }
      if (!l) continue
      if (n === 1 && k !== 'caba' && k !== 'gba' && !(conAntes || ((sueltas || hallados.length) && !COMUNES.has(k)))) continue
      if (k === 'retiro' && !/^(soy|vivo|barrio)$/.test(ws[i - 2] || ws[i - 1])) continue
      for (let j = 0; j < n; j++) ocupado.add(i + j)
      hallados.push({ i, l })
    }
  }
  if (!hallados.length) return null
  hallados.sort((a, b) => a.i - b.i)
  // "San Jorge, Santa Fe": la provincia que sigue decide cuál es. "Santa Fe, Rosario" también.
  const esProvincia = (h) => h.l.some((x) => x.zona === 'CABA' ? /^(caba|capital|ciudad)/.test(plano(x.nombre)) : plano(x.nombre) === plano(x.zona))
  const ciudad = hallados.find((h) => !esProvincia(h) && !/^Zona /.test(h.l[0].nombre)) || hallados[0]
  const prov = hallados.find((h) => h !== ciudad && esProvincia(h))
  const coincide = prov && ciudad.l.find((x) => prov.l.some((p) => p.zona === x.zona || (p.zona === 'Buenos Aires' && x.zona === 'GBA')))
  const elegido = coincide || ciudad.l[0]
  return { ...elegido, otros: coincide ? [] : ciudad.l.filter((x) => x !== elegido && ENVIO[x.zona] !== ENVIO[elegido.zona]) }
}

const NOMBRE_ZONA = { GBA: 'Gran Buenos Aires', 'Buenos Aires': 'interior de Buenos Aires' }
export const nombreZona = (z) => NOMBRE_ZONA[z] || z
const aLugar = (n) => {
  if (/^(GBA|Conurbano|Gran Buenos Aires)$/.test(n)) return 'al Gran Buenos Aires'
  if (/^Zona /.test(n)) return `a ${n.toLowerCase()}`
  if (/^El /.test(n)) return `a ${n}`
  return `a ${n}`
}

/** `precio`: si también preguntó cuánto sale algo, van las dos cosas en el mismo mensaje. */
function textoEnvio({ nombre, zona }, precio = '') {
  const e = ENVIO[zona]
  const cuanto = `${pesos(e.sucursal)} si lo retirás en la sucursal del Correo o ${pesos(e.domicilio)} a domicilio.`
  const base = precio ? `${precio} 🥰 El envío ${aLugar(nombre)} sale ${cuanto}` : `Sí, enviamos ${aLugar(nombre)} por Correo Argentino 🥰 Sale ${cuanto}`
  if (RETIRO_ACTIVO && zona === 'CABA') return `${base} También lo podés retirar gratis en ${PUNTOS_RETIRO.scalabrini} o en ${PUNTOS_RETIRO.moldes} 🤎`
  if (RETIRO_ACTIVO && zona === 'GBA') return `${base} Si te queda cómodo, también lo podés retirar gratis en CABA 🤎`
  return `${base} Suele tardar de 2 a 5 días hábiles 🤎`
}

// ---------- Productos ----------
const PRODUCTOS = [
  [/\bkits?\b/, 'el Kit Completo', P.kit, 'Trae arnés, correa, collar, moño, bandana y porta bolsitas, y va con una chapita grabada de regalo'],
  [/\baventura\b/, 'el Combo Aventura', P.aventura, 'Trae arnés, correa y porta bolsitas'],
  [/\bcombo (de )?paseo\b/, 'el Combo Paseo', P.paseo, 'Trae correa, collar y porta bolsitas'],
  [/\bcombo (de )?estilo\b/, 'el Combo Estilo', P.estilo, 'Trae collar, moño y bandana'],
  [/\bcombo (de )?sol\b/, 'el Combo Sol', P.sol, 'Trae gorra y piluso'],
  [/\bcombo (de )?identidad\b/, 'el Combo Identidad', P.identidad, 'Trae el collar y su chapita grabada'],
  [/\bcombo (de )?manada\b/, 'el Combo Manada', P.manada, 'Son 3 chapitas grabadas, cada una como quieras'],
  [/\b(arnes|arneses|pretal|pretales|pechera)\b/, 'el arnés', P.arnes],
  [/\bcorreas?\b/, 'la correa', P.correa],
  [/\bcollar(es)?\b/, 'el collar', P.collar],
  [/\b(monos?|monito|corbatin)\b/, 'el moño', P.mono],
  [/\b(bandanas?|panuelos?)\b/, 'la bandana', P.bandana],
  [/\b(poo ?bags?|porta ?bolsitas?|bolsitas?)\b/, 'el porta bolsitas', P.bolsitas],
  [/\bgorras?\b/, 'la gorra', P.gorra],
  [/\b(pilusos?|gorrito)\b/, 'el piluso', P.piluso],
]
const CHAPITA = /\b(chapitas?|chapas?|chapinas?|placas?|placitas?|identificatorias?|dijes?|medallas?|medallitas?)\b/

// ---------- Perros ----------
// Los mismos grupos que la web (sanzo-web/data/products.ts → porRaza). [cómo lo escriben, cómo lo decimos]
const RAZAS = {
  S: [['(perro )?salchichas?|dachshund', 'un salchicha'], ['shih ?tzu|shi ?tzu|shitzu|shitsu', 'un shih tzu'], ['caniche mini', 'un caniche mini'], ['jack russ?ell?', 'un jack russell'], ['westie', 'un westie'], ['schnauzer mini', 'un schnauzer mini']],
  M: [['bulldog frances|frenchie', 'un bulldog francés'], ['beagle', 'un beagle'], ['cocker', 'un cocker'], ['pug|carlino', 'un pug'], ['caniche mediano', 'un caniche mediano']],
  grande: [['labrador', 'un labrador'], ['golden', 'un golden'], ['ovejero|pastor aleman', 'un ovejero alemán'], ['rottweiler', 'un rottweiler'], ['doberman', 'un dóberman'], ['husky', 'un husky'], ['dogo', 'un dogo'], ['boxer', 'un bóxer'], ['galg[oa]', 'un galgo']],
  chico: [['chihuahua', 'un chihuahua'], ['york(ie?|shire)', 'un yorkshire'], ['caniche toy', 'un caniche toy'], ['pomerania|pomeriana', 'un pomerania']],
}
const COMO_MEDIR = 'el contorno del pecho, justo detrás de las patas de adelante'
const CHAPITA_IGUAL = 'Mientras tanto, la chapita grabada le sirve igual 🤎'

function talleDe(t) {
  const cm = Number(t.match(/\b(\d{2,3}) ?(cms?|centimetros)\b/)?.[1] || 0)
  if (cm && /talle|pecho|contorno|arnes|pretal|kit/.test(t)) {
    const titulo = `Talle para ${cm} cm de pecho`
    if (cm < 41) return { titulo, texto: `Con ${cm} cm de pecho todavía es chiquito para el arnés: el talle S arranca en 41 cm. ${CHAPITA_IGUAL}` }
    if (cm > 61) return { titulo, texto: `Con ${cm} cm de pecho el arnés no le entraría: el talle M llega a 61 cm. Te avisamos cuando entren talles más grandes. ${CHAPITA_IGUAL}` }
    if (cm >= 46 && cm <= 54) return { titulo, texto: `Con ${cm} cm de pecho le entran los dos talles. Si todavía está creciendo, te conviene el M; si ya es adulto, el S le queda más justo 🥰` }
    return { titulo, texto: `Con ${cm} cm de pecho le va perfecto el talle ${cm < 46 ? 'S' : 'M'} 🥰` }
  }
  const cachorro = /cachorr|\bmes(es)?\b|creciendo/.test(t)
  for (const [grupo, razas] of Object.entries(RAZAS)) {
    const raza = razas.find(([re]) => new RegExp(`\\b(${re})\\b`).test(t))?.[1]
    if (!raza) continue
    const titulo = `Talle para ${raza}`
    if (grupo === 'grande' && cachorro) return { titulo: `${titulo} cachorro`, texto: `Como es cachorro, depende de cuánto mida hoy. ¿Le podés medir ${COMO_MEDIR}? El S va de 41 a 54 cm y el M, de 46 a 61 cm. Tené en cuenta que de adulto no le va a entrar 🤎` }
    if (grupo === 'grande') return { titulo, texto: `Para ${raza} todavía no tenemos talle de arnés: el más grande, el M, llega a 61 cm de pecho. Te avisamos cuando entren talles más grandes. ${CHAPITA_IGUAL}` }
    if (grupo === 'chico') return { titulo, texto: `A ${raza} el arnés le suele quedar grande, porque el talle S arranca en 41 cm de pecho. ¿Le podés medir ${COMO_MEDIR}? Así te confirmo. La chapita le sirve seguro 🤎` }
    return { titulo, texto: `A ${raza} le suele ir muy bien el talle ${grupo} 🥰 Para estar seguros, medile ${COMO_MEDIR}: el ${grupo} va de ${grupo === 'S' ? '41 a 54' : '46 a 61'} cm.${cachorro ? ' Como es cachorro, tené en cuenta que todavía va a crecer.' : ''}` }
  }
  return null
}

// ---------- Pedidos ----------
const dia = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '')
function textoPedido(numero, o, g) {
  const c = o?.cliente || {}
  const nombre = mayus(String(c.nombre || g?.nombre || '').trim().split(/\s+/)[0].toLowerCase())
  const tu = `Tu pedido ${numero}`
  const punto = PUNTOS_RETIRO[c.puntoRetiro] || 'el punto que elegiste'
  const retira = c.entrega === 'retiro'
  const armar = (estado, texto) => ({ titulo: `Pedido ${numero}: ${estado}`, texto: `¡Hola${nombre ? `, ${nombre}` : ''}! 🥰 ${texto}` })
  if (o?.estado === 'cancelado') return armar('cancelado', `${tu} figura como cancelado. ¿Querés que lo volvamos a armar? Contanos y te ayudamos 🤎`)
  if (g?.retiradoEl) return armar('retirado', `${tu} figura como retirado el ${dia(g.retiradoEl)}. ¿Está todo bien? Contanos y lo vemos 🤎`)
  if (g && !retira && g.entregada) return armar('entregado', `${tu} figura como entregado${g.entregadoEl ? ` el ${dia(g.entregadoEl)}` : ''}. ¿Te llegó todo bien? 🤎`)
  if (g?.despachada && retira) return armar('listo para retirar', `${tu} ya está listo. Lo podés pasar a buscar por ${punto}: ${HORARIO}. ¿Qué día y a qué hora venís? Así te esperamos 🫶🏻`)
  if (g?.despachada) {
    const link = linkFacil(g.seguimientoFacil)
    const como = link ? `Lo podés seguir acá: ${link}` : g.seguimiento ? `Tu código de seguimiento es ${g.seguimiento}.` : 'En un ratito te pasamos el código de seguimiento.'
    return armar('en camino', `${tu} ya salió por Correo Argentino y suele tardar de 2 a 5 días hábiles 🤎 ${como}`)
  }
  if (o && !o.aplicado && !g) {
    const conComprobante = Array.isArray(o.comprobantes) && o.comprobantes.length > 0
    if (o.estado === 'transferencia' && conComprobante) return armar('revisar el comprobante', `Recibimos el comprobante de tu pedido ${numero}. Lo revisamos y te confirmamos por acá 🤎`)
    if (['pendiente_pago', 'rechazado', 'transferencia'].includes(o.estado)) return armar('falta el pago', `${tu} quedó guardado, pero todavía no nos figura el pago. Podés hacer una transferencia al alias sanzopets y mandarnos el comprobante por acá. ¿Te ayudamos con algo? 🤎`)
  }
  if (retira) return armar('preparándose', `Ya estamos preparando tu pedido ${numero} y te avisamos por acá apenas esté listo. Lo vas a poder retirar en ${punto}: ${HORARIO}. ¿Qué día te quedaría bien? 🤎`)
  return armar('preparándose', `Ya estamos preparando tu pedido ${numero}. Apenas lo despachemos te pasamos el link de seguimiento por acá 🤎`)
}

// ---------- Todo junto ----------
/**
 * Respuestas armadas para ese mensaje: [{ clave, titulo, texto, reemplaza, zona?, otros? }]. `reemplaza`: las generales que
 * ya no hacen falta. `zona`: la que eligieron a mano cuando el nombre del lugar se repite en varias provincias.
 */
export function aMedida(mensaje, { pedidos = [], compras = [], zona = '' } = {}) {
  const t = plano(mensaje)
  if (!t.trim()) return []
  const out = []

  const numero = mensaje.toUpperCase().match(/\bSZ-?\s?([A-Z0-9]{6})\b/)
  if (numero) {
    const n = `SZ-${numero[1]}`
    const g = compras.find((x) => x.pedido?.numero === n)
    const o = pedidos.find((x) => x.numero === n) || g?.pedido
    if (o) out.push({ clave: 'm-pedido', reemplaza: ['retiro-recibido', 'seguimiento', 'direccion-scalabrini', 'direccion-moldes', 'consulta', 'puntos', 'como-compro'], ...textoPedido(n, o, g) })
  }

  const hablaEnvio = /\benv[iy]|mand(an|ar)|correo|llega|hasta|despach|domicilio|sucursal/.test(t)
  const corto = t.trim().split(/\s+/).length <= 4
  const lugar = !numero && (hablaEnvio || corto || /\b(soy|vivo|estoy|estamos|somos) (de|en)\b/.test(t)) ? buscarLugar(mensaje, hablaEnvio || corto) : null
  const pidePrecio = /cuanto|precio|cuesta|\bsale\b|\bvale\b|valor|costo/.test(t)
  // Qué producto quiere: solo el precio de eso, no la lista entera.
  let precio = null
  if (pidePrecio && !/\b(3|tres) kits\b/.test(t)) {
    const tiene = PRODUCTOS.filter(([re]) => re.test(t))
    // "el kit con correa y collar": la correa y el collar ya vienen adentro.
    const combo = tiene.find(([, , , trae]) => trae)
    const cuales = combo ? [combo] : tiene
    const partes = cuales.map(([, n, p], i) => (i ? `${n}, ${pesos(p)}` : `${n} sale ${pesos(p)}`))
    if (!combo && CHAPITA.test(t) && partes.length) partes.push(`la chapita grabada, ${pesos(P.chapita)} (o 3 por ${pesos(P.manada)})`)
    if (partes.length) precio = { titulo: junto(cuales.map(([, n]) => n.replace(/^(el|la) /, ''))), texto: mayus(junto(partes)), trae: combo ? ` ${combo[3]}.` : '' }
    else if (lugar && (CHAPITA.test(t) || /con (el )?envio/.test(t))) precio = { titulo: 'chapitas', texto: `Una chapita sale ${pesos(P.chapita)}, y con el 3x2 te llevás 3 por ${pesos(P.manada)} en total`, trae: '' }
  }
  if (lugar) {
    const opciones = [{ nombre: lugar.nombre, zona: lugar.zona }, ...lugar.otros]
    const elegido = opciones.find((x) => x.zona === zona) || opciones[0]
    const tarda = /tarda|demora|(cuando|cuanto) (me |les? )?llega/.test(t) && !/cuesta|precio|costo|\bsale\b/.test(t)
    const texto = tarda
      ? `Nosotros lo preparamos en más o menos un día hábil y después el Correo suele tardar de 2 a 5 días hábiles en llegar ${aLugar(elegido.nombre)} 🥰 Apenas sale te pasamos el link de seguimiento.`
      : textoEnvio(elegido, precio?.texto)
    const aclara = plano(elegido.nombre) !== plano(nombreZona(elegido.zona)) && !/^(capital|gba|zona|conurbano)/.test(plano(elegido.nombre)) ? ` (${nombreZona(elegido.zona)})` : ''
    out.push({ clave: 'm-envio', titulo: `${tarda ? 'Cuánto tarda en llegar' : precio ? `Precio de ${precio.titulo} y envío` : 'Envío'} ${aLugar(elegido.nombre)}${aclara}`, texto, zona: elegido.zona, otros: opciones.length > 1 ? opciones : [], reemplaza: ['envio-precio', 'demora', 'finde', ...(precio ? ['precio', 'precio-combos', 'kit'] : [])] })
  }

  const talle = talleDe(t)
  if (talle) out.push({ clave: 'm-talle', ...talle, reemplaza: ['talle', 'talle-no', 'medidas'] })

  if (precio && !lugar) out.push({ clave: 'm-precio', titulo: `Precio: ${precio.titulo}`, texto: `${precio.texto} 🥰${precio.trae} ¿De dónde sos? Así te paso el envío.`, reemplaza: ['precio', 'precio-combos', 'kit', 'envio-precio'] })

  if (!numero && /direccion|donde (es|queda|esta)|ubicacion|mapa/.test(t))
    for (const k of ['moldes', 'scalabrini'])
      if (t.includes(k)) out.push({ clave: `m-${k}`, titulo: `Dirección: ${PUNTOS_RETIRO[k]}`, texto: `Te esperamos en ${PUNTOS_RETIRO[k]}, CABA: ${MAPAS[k]}\n\nAvisanos cuando estés a unas cuadras 🥰`, reemplaza: ['direccion-moldes', 'direccion-scalabrini', 'puntos'] })
  return out
}

/** Le contesta el saludo si saludó ("buenas tardes" → "¡Hola, buenas tardes!"), salvo que la respuesta ya salude. */
export function conSaludo(mensaje, texto) {
  if (/^¡Hola/.test(texto)) return texto
  const t = plano(mensaje)
  const m = t.match(/\bbuen(?:os|as|a)?\s+(dia|tarde|noche)s?\b/)
  if (m) return `¡Hola, ${{ dia: 'buenos días', tarde: 'buenas tardes', noche: 'buenas noches' }[m[1]]}! ${texto}`
  return /\b(hola+|buenas+|holis)\b/.test(t) ? `¡Hola! ¿Cómo estás? ${texto}` : texto
}
