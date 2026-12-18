// Qué está preguntando el cliente, para cuando el agente contesta solo (2026-12-15: "hay cosas que responde que no tienen
// sentido"). Antes se elegía la respuesta más parecida por palabras sueltas; acá cada pregunta se reconoce por cómo la
// escribe la gente. Y si queda algo que no conocemos ("collares con LUZ"), no se contesta: lo ven ellos.
import { RESPUESTAS, HORARIO, MAPAS } from '../data/respuestas.js'
import { PUNTOS_RETIRO, RETIRO_ACTIVO } from './entrega.js'
import { WEB } from './seguimiento.js'

export const plano = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const guardada = (clave) => () => RESPUESTAS.find((x) => x.clave === clave).texto
const PUNTO = PUNTOS_RETIRO.scalabrini
const SIN_RETIRO = 'No tenemos local a la calle ni retiro en persona por ahora, pero enviamos a todo el país por Correo Argentino 🥰 ¿De dónde sos? Así te paso el envío.'
const CH = '(?:chapita|chapa|chapina|placa|placita|identificatoria|dije|medalla|medallita)s?'
const FAMILIA = 'mama|papa|hermano|hermana|novio|novia|marido|esposa|esposo|amigo|amiga|hijo|hija|pareja|viejo|vieja'

// [clave, cómo lo preguntan, respuesta]. Van en orden: si coinciden dos, se contestan las dos primeras juntas.
const INTENCIONES = [
  ['como-compro', /\b(como|donde) (hago (para|el) |se |puedo |hay que |tengo que )?(compr|pid|ped|encarg)|\b(quiero|quisiera|me gustaria) (hacer un pedido|encargar|pedir)\b|\b(link|pagina|web|catalogo|tienda online)\b/, guardada('como-compro')],
  ['dos-telefonos', /\b(dos|2) (telefonos|numeros|celulares|contactos)\b|\botro (telefono|numero|celular)\b/, guardada('dos-telefonos')],
  ['dos-lados', /\b(dos|2|ambos|ambas) (lados|caras)\b|\b(atras|reverso|dorso|doble faz)\b/, guardada('dos-lados')],
  ['color-gorra', /\b(colou?r|colores)\b.*\b(gorras?|pilusos?)\b|\b(gorras?|pilusos?)\b.*\b(colou?r|colores)\b/, () => `La gorra viene en Beige y Océano, y el piluso en Granate y Jade 🥰 Los ves en la web: ${WEB}`],
  ['nombre-chapita', new RegExp(`^(?!.*\\b(cuanto|precio|sale|cuesta|valor)\\b).*\\b(nombre|graban?|grabarle|poner|ponen|pueden poner)\\b.*\\b${CH}\\b|^(?!.*\\b(cuanto|precio|sale|cuesta|valor)\\b).*\\b${CH}\\b.*\\b(nombre|grabad\\w+|con el nombre)\\b`), () => `¡Sí! Le grabamos el nombre de tu peludo, y atrás el teléfono, con la forma y la letra que elijas 🥰 La armás y ves cómo queda acá: ${WEB}`],
  ['foto-perro', /\bpersonaliz\w*\b.*\bfoto\b|\b(foto|fotito|imagen|carita|cara|dibujo|silueta)\b.*\b(grab|chapita|perr|gat|mascota)|\b(grab|pon|hac)\w*\b.*\b(foto|imagen|carita|cara|dibujo|silueta)\b/, guardada('foto-perro')],
  ['como-quedan', /\bcomo (quedan|se ven|queda|es la chapita|son las chapitas)\b|\b(me )?(mostras|muestran|pasas|mandas|tenes|tienen) (unas |algunas )?(fotos?|ejemplos|modelos)\b/, () => guardada('como-quedan')().split('\n\n')[0]],
  ['formas', /\b(que|cuales|cuantas?) (formas?|modelos?|tipos?|letras?|fuentes?|disenos?)\b|\b(formas?|modelos?|letras?|disenos?|tipos?) (hay|tienen|tenes|son|de letra)\b|\b(tienen|tenes|hay|hacen)\b.*\b(huesito|hueso|corazon|redondas?|circular)/, guardada('formas')],
  ['medidas', new RegExp(`\\b(que|cual|cuanto) (es (la|el) )?(medidas?|tamanos?|mide|miden)\\b(?!.*\\b(correa|collar|arnes|pecho|kit)\\b)|\\b(tamano|medidas?|pesad[ao]s?|pesan?)\\b.*\\b${CH}\\b|\\b${CH}\\b.*\\b(tamano|medidas?|mide|miden|pesad[ao]s?|pesan?|grandes?|chicas?)\\b`), guardada('medidas')],
  ['gatos', /\b(gat(o|a|os|as|ito|ita|itos|itas)|michis?)\b(?!.*\bcollar)/, guardada('gatos')],
  ['gancho', /\b(argolla|anillo|gancho)\b|\bcomo se (engancha|cuelga|pone|coloca)\b/, guardada('gancho')],
  ['garantia', /\b(garantia|oxidan?|borran?|gastan?|despintan?|acero|material|calidad|resistentes?|resisten?)\b/, () => 'Son de acero inoxidable y van grabadas a láser. Tienen un año de garantía: si se gasta o se rompe, te la reemplazamos 🤎'],
  ['en-el-momento', /\b(en el (momento|acto|dia))\b/, guardada('en-el-momento')],

  ['cuotas', /\bcuotas?\b/, () => 'Podés pagar con tarjeta por Mercado Pago. Las cuotas que te ofrece tu tarjeta las ves al final de la compra, antes de pagar 🥰'],
  ['transferencia', /\b(transfer\w*|transfier\w*|alias|cbu|cvu)\b/, guardada('transferencia')],
  ['efectivo', /\b(efectivo|efvo|contra ?entrega)\b|\bpag(o|ar) al retirar\b/, guardada('efectivo')],
  ['medios', /\b(medios?|formas?|metodos?) de pago\b|\b(como|con que) (hago para |se |puedo |te )?(pago|paga|pagar|abono|abonar)\b|\b(tarjeta|debito|credito|mercado ?pago)\b/, guardada('medios')],

  ['retira-otro', new RegExp(`\\b(retir|busc|pas)\\w*\\b.*\\b(otra persona|alguien (mas|por mi)|mi (${FAMILIA}))\\b|\\bmi (${FAMILIA})\\b.*\\b(retir|busc)`), guardada('retira-otro')],
  ['horario', /\b(horarios?|a que hora|que dias?|hasta que hora|desde que hora)\b/, () => (RETIRO_ACTIVO ? `El retiro es en ${PUNTO}, CABA: ${HORARIO} 🥰` : SIN_RETIRO)],
  ['puntos', /\b(local|showroom|negocio|direccion de ustedes|ubicacion|ubicados?|ubicadas?)\b|\b(donde|de donde) (estan|son|queda|quedan|se retira|retiro|puedo retirar|lo retiro|los retiro|la retiro)\b|\b(se puede|puedo|podria|quiero|quisiera) (pasar a )?(retirar|buscar)\w*\b|\bretir(o|ar) (en persona|gratis|personalmente)\b/, () => (RETIRO_ACTIVO ? `No tenemos local a la calle, pero lo podés retirar gratis en ${PUNTO}, CABA (${MAPAS.scalabrini}): ${HORARIO} 🥰` : SIN_RETIRO)],

  ['demora', /\b(cuanto|cuantos dias) (se )?(tarda\w*|demora\w*)\b|\b(demora|tardan|demoran|tiempo de (entrega|envio))\b|\bcuando (me |les? )?(llega|llegaria|estaria)\b/, guardada('demora')],
  ['envio-precio', /\b(envios?|envian|enviar|mandan|correo)\b/, guardada('envio-precio')],

  ['collar-chico', /\bcollar\w*\b.*\b(gat\w+|cachorr\w+|chiquit\w+|chic[oa]s?|bebe|toy)\b|\b(medidas? del? collar|collar (mide|regula)|mide el collar|ajustable.*collar|collar.*ajustable)\b/, guardada('collar-chico')],
  ['correa-arnes', /\bcorrea\b.*\b(arnes|engancha|larg\w+|mide|medidas?)\b|\b(larg\w+|mide|medidas?|engancha)\b.*\bcorrea\b/, guardada('correa-arnes')],
  ['kit-color', /\b(color|colores|tonos?|terracota)\b/, guardada('kit-color')],
  ['kits-3', /\b(3|tres) kits\b/, guardada('kits-3')],
  ['kit', /\bkits?\b.*\b(trae|incluye|viene|completo)\b|\b(que|cuanto) (trae|incluye|tiene|sale) (el|un) kit\b|\bkit completo\b/, guardada('kit')],
  ['precio-combos', /\bcombos?\b/, guardada('precio-combos')],
  ['talle-no', /\btalles? (l|xl|xxl|3|4|grandes?|mas grandes?)\b/, guardada('talle-no')],
  ['talle', /\btalles?\b|\bcomo (lo )?mido\b/, guardada('talle')],
  ['talle-rango', /\b(arnes|pretal)\b.*\b(ajustable|regula|regulable)\b/, () => 'Sí, el arnés se ajusta. El talle S va de 41 a 54 cm de contorno de pecho y el M, de 46 a 61 cm 🥰 ¿Cuánto mide el tuyo?'],

  ['precio', new RegExp(`\\b(precios?|cuanto (sale|salen|cuesta|cuestan|esta|estan|es|valen?|seria)|valor|costo|cuestan?|3 ?x ?2|promo\\w*|oferta\\w*)\\b|\\b(tienen|tenes|venden|hacen|quiero|quisiera|busco|necesito)\\b.*\\b${CH}\\b`), guardada('precio')],
  ['info', /\b(info|informacion|me interesa\w*|interesad[oa])\b|\bvi (el|su|un) (anuncio|publicacion|video)\b/, () => guardada('info')().split('\n\n').slice(1).join('\n\n')],
]

/** Respuestas que sobran si está alguna de la lista (más específica). */
const SOBRA = {
  'kit-color': ['color-gorra'],
  precio: ['nombre-chapita', 'kit', 'kits-3', 'precio-combos', 'formas', 'foto-perro', 'medidas', 'gatos', 'dos-lados', 'dos-telefonos', 'gancho', 'garantia', 'como-quedan', 'm-precio', 'm-envio', 'm-talle'],
  'precio-combos': ['kit', 'kits-3', 'm-precio', 'm-envio'],
  kit: ['kits-3', 'm-precio', 'kit-color', 'm-envio'],
  medios: ['cuotas', 'transferencia', 'efectivo'],
  efectivo: ['transferencia'],
  puntos: ['horario', 'retira-otro'],
  horario: ['retira-otro'],
  'envio-precio': ['m-envio', 'demora'],
  demora: ['m-envio'],
  medidas: ['gatos', 'collar-chico', 'correa-arnes', 'm-talle', 'talle'],
  gatos: ['collar-chico'],
  talle: ['talle-no', 'm-talle', 'collar-chico', 'talle-rango'],
  formas: ['foto-perro', 'como-quedan', 'medidas'],
  'como-quedan': ['foto-perro'],
  'dos-lados': ['dos-telefonos'],
  'en-el-momento': ['demora'],
  'como-compro': ['precio', 'm-precio', 'm-envio', 'kit'],
  info: ['precio', 'm-precio', 'm-envio', 'm-talle', 'kit', 'envio-precio', 'como-compro', 'talle', 'formas', 'puntos', 'medios'],
}

/** [{ clave, texto }] de lo que pregunta. `medida`: claves que ya resolvió respuestaAMedida (m-…). */
export function intenciones(mensaje, medida = []) {
  const t = plano(mensaje)
  const halladas = INTENCIONES.filter(([, re]) => re.test(t))
  const claves = new Set([...halladas.map(([c]) => c), ...medida])
  return halladas.filter(([c]) => !(SOBRA[c] || []).some((x) => claves.has(x))).map(([clave, , texto]) => ({ clave, texto: texto() }))
}

// ---------- ¿Se entendió todo? ----------
// Palabras que sabemos qué hacen en una consulta. Si lo importante del mensaje no está acá (ni es un lugar o una raza que
// ya se reconoció), el agente no sabe de qué le hablan.
const CONOCIDAS = new Set(
  `hola holis buenas buenos buen dia dias tarde tardes noche noches como estas estan andas andan bien que tal che gente chicos chicas
  yo vos ustedes ella ellos nosotros les los las nos mis tus sus una unos unas uno del con sin por para pero porque muy mas menos tan solo tambien aparte ademas igual entonces aproximadamente aprox mismo misma
  este esta esto esos esas eso ese esa estos estas aca ahi alla alli algo alguno alguna algun otro otra otros otras cada cual cuales quien cuando donde cuanto cuanta cuantos cuantas porfa porfavor favor gracias dale listo joya genial perfecto buenisimo
  ser son soy somos era fue seria sean hay hace hacen haces hacer hago hacemos hacerle hacerla hacerlo tengo tiene tienen tenes tenemos tener quiero queria quisiera quisieramos gustaria necesito necesitaria busco buscando estoy estaba estamos puedo puede pueden podes podria podrian podrias poder poner pone ponen ponerle van voy vienen viene venir vas saber sabes sabe decir decime dice contame pasas pasan pasame pasarme mandas mandan mandame mandar mandarme mandarlo mostras mostrame ver veo usar uso usa sirve sirven serviria queda quedan quedaria llega llegan llegar llegaria cobran cobras cobrar venden vendes vender comprar compro compre comprarle comprando compra pedir pido encargar elegir elijo llevar llevo llevando aceptan acepta reciben trabajan consulta consultar consultarte consultarles pregunta preguntar duda dudas ayuda ayudas informacion info interesa interesada interesado interesan obtener sobre anuncio publicacion video instagram asesoras asesorar recomendas recomiendan conviene
  precio precios cuesta cuestan sale salen vale valen valor valores costo costos total promo promos promocion promociones oferta ofertas 3x2 plata pesos
  chapita chapitas chapa chapas chapina placa placas placita placitas identificatoria identificatorias dije medalla medallita medallitas kit kits combo combos completo aventura paseo estilo sol identidad manada arnes arneses pretal pretales correa correas collar collares mono monos bandana bandanas panuelo porta bolsitas gorra gorras piluso pilusos producto productos accesorios trae incluye
  perro perra perros perras perrito perrita perritos perritas perri perris gato gata gatos gatas gatito gatita gatitos michi michis mascota mascotas cachorro cachorra cachorrito cachorrita cachorros raza chico chica chiquito chiquita grande grandes mediano mediana adulto meses kilos
  grabar graba graban grabado grabada grabadas grabados grabarle personalizar personalizada personalizadas personalizado personalizados nombre nombres telefono telefonos numero numeros celular celulares contacto datos foto fotos fotito imagen cara carita dibujo silueta letra letras fuente forma formas modelo modelos tipo tipos diseno disenos hueso huesito corazon redonda redondas circular lado lados caras atras adelante reverso dorso ambos dos tres cuatro
  medida medidas medir mide miden mido tamano tamanos largo larga centimetros talle talles pecho contorno pesa pesan peso pesada color colores tono tonos terracota material acero inoxidable calidad garantia oxida oxidan borra borran gasta gastan despinta resiste resisten resistente argolla anillo gancho engancha enganchar ajustable regula regulable
  envio envios envian enviar enviarlo correo argentino domicilio casa sucursal interior provincia ciudad pais todo toda todos tarda tardan tardaria demora demoran tiempo entrega entregan semana semanas habiles retirar retiro retira retiran retirarlo retirarla buscar buscarlo pasar paso persona personalmente gratis local negocio showroom ubicacion ubicados horario horarios hora horas sabado sabados semana zona cerca link pagina web tienda catalogo online
  pago pagos pagar pagarlo pagando abonar abono medio medios metodo metodos tarjeta tarjetas debito credito mercado mercadopago cuotas cuota transferencia transferir transfiero transferirte alias cbu cvu efectivo
  mama papa hermano hermana novio novia marido esposa esposo amigo amiga hijo hija pareja regalo regalar momento ejemplos ejemplo linda lindas lindo lindos hermosa hermosas hermoso divino divina encanta encantan descuento descuentos estar lista listas scalabrini moldes graben graban`.split(/\s+/),
)

/** Palabras importantes que no se entendieron. `sabidas`: las que reconoció otra parte (el lugar, la raza). */
export function noSeEntiende(mensaje, sabidas = '') {
  const t = plano(mensaje)
    .replace(/https?:\S+/g, ' ')
    .replace(/\b(me llamo|mi nombre es|se llaman?|de nombre|llamad[oa]) [a-z]+( y [a-z]+)?/g, ' ')
    .replace(/\bsoy ([a-z]+)/g, (x, w) => (w === 'de' ? x : ' '))
  const ok = new Set(plano(sabidas).split(/[^a-z0-9]+/))
  const ws = [...new Set(t.split(/[^a-z0-9]+/))].filter((w) => w.length > 2 && !/^\d+$/.test(w))
  const casi = (w) => [w, w.replace(/(.)\1+/g, '$1'), w.replace(/s$/, ''), w.replace(/es$/, '')].some((x) => CONOCIDAS.has(x) || ok.has(x))
  const raras = ws.filter((w) => !casi(w))
  return raras.length / (ws.length || 1) >= 0.12 ? raras : []
}
