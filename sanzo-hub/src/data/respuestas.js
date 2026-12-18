// Respuestas rápidas de WhatsApp. Salieron de leer los chats con clientes (Santino, 2026-12-13): lo que más preguntan
// y cómo les contestan. Emojis: los que usan ellos (🥰 y 🤎 sobre todo; 🐾 y 🫶🏻 a veces). Nada de listas largas: si falta
// un dato (de dónde es, qué busca), la respuesta lo pregunta. Cuando el mensaje ya trae el dato, la arma lib/respuestaAMedida.js.
// Desde la sección Respuestas se pueden editar, sacar o agregar otras: se guarda en la base (tabla de notas, tipo 'respuesta').
// `buscar`: palabras con las que pregunta el cliente.
import { PUNTOS_RETIRO, RETIRO_ACTIVO } from '../lib/entrega.js'
import { WEB } from '../lib/seguimiento.js'
import { PRECIOS as P, pesos } from './tienda.js'

export const CATEGORIAS = ['Saludo', 'Chapitas', 'Precios y pago', 'Envíos', 'Retiro', 'Kit y talles', 'Pedido y problemas']

// Igual en los dos puntos. En la semana es más amplio y se coordina por chat (Santino, 2026-12-13).
export const HORARIO = 'los sábados de 12 a 15 h, y en la semana tenemos un horario más amplio que coordinamos por acá'
export const MAPAS = { scalabrini: 'https://maps.app.goo.gl/NdaFpFnaZNVWBxM97', moldes: 'https://maps.app.goo.gl/dRRt467UJbzxTo6T6' }

const r = (clave, categoria, titulo, texto, buscar) => ({ clave, categoria, titulo, texto: [].concat(texto).join('\n\n'), buscar })

export const RESPUESTAS = [
  r('info', 'Saludo', '¿Puedo obtener más información?', [
    '¡Hola! ¿Cómo estás? Gracias por escribirnos 🥰',
    `Son chapitas de acero inoxidable grabadas a láser. Tenemos 3x2: te llevás 3 por ${pesos(P.manada)} en total, cada una con la forma, el nombre y la letra que quieras.`,
    `Las podés armar acá y ver cómo quedan: ${WEB}`,
    '¿De dónde sos? Así te cuento cómo te las hacemos llegar 🤎',
  ], 'anuncio info informacion promo promocion interesa'),
  r('consulta', 'Saludo', 'Tengo una consulta', '¡Hola! ¿Cómo estás? Contame, ¿en qué te ayudo? 🥰', 'consulta pregunta duda ayuda'),
  r('como-compro', 'Saludo', '¿Cómo hago el pedido?', [
    `Lo hacés todo desde la web: ${WEB}`,
    'Elegís el producto, lo personalizás, ponés si querés envío o retiro y pagás. Si te trabás en algo, escribinos y te ayudamos 🥰',
  ], 'como compro comprar pedir pedido hago pagina web encargar proceso'),
  r('gracias', 'Saludo', 'Cierre y gracias', '¡Muchas gracias por confiar en Sanzo! 🤎 Cualquier otra duda, estamos por acá.', 'gracias genial perfecto'),

  r('medidas', 'Chapitas', '¿Qué medida tienen?', 'Depende un poco de la forma, pero miden más o menos 2 x 2 cm. Son livianas y quedan muy bien en perros chicos y medianos, y también en gatos 🥰', 'medida medidas tamaño grande chica mide miden cm aprox'),
  r('dos-lados', 'Chapitas', '¿Se graban de los dos lados?', '¡Sí! Podés poner el nombre adelante y el teléfono atrás, o su carita adelante y los datos atrás 🥰 En la huesito los dos lados son iguales; en las otras formas, la parte de atrás es un poco más opaca, pero se lee bien.', 'lado lados atras detras dorso adelante carita numero'),
  r('foto-perro', 'Chapitas', '¿Puedo grabar la foto de mi perro?', `¡Sí! Subís una foto de su cara en la web y nosotros la pasamos a grabado láser 🥰 Te recomendamos la carita con el nombre adelante y el teléfono atrás, así se ve todo bien: ${WEB}`, 'foto imagen carita cara grabar'),
  r('formas', 'Chapitas', '¿Qué formas y letras hay?', `Hay cuatro formas: circular, huesito, corazón y placa. Y nueve tipos de letra. En la web ves cómo queda cada una antes de comprar 🥰 ${WEB}`, 'formas forma letra letras tipo tipos modelos redonda hueso corazon placa'),
  r('como-quedan', 'Chapitas', '¿Tenés fotos de cómo quedan?', [`En la web la armás con su nombre y la letra que te guste, y ves cómo queda: ${WEB}`, 'Si querés, también te paso fotos de algunas que ya hicimos 🥰'], 'foto fotos ejemplo ejemplos quedan ver mostrar se lee'),
  r('dos-telefonos', 'Chapitas', '¿Entran dos teléfonos?', 'Sí, y sin costo extra. Para que se lea bien, te recomendamos el nombre adelante y los dos teléfonos atrás 🥰', 'dos telefonos numeros adicional otro telefono numero'),
  r('gatos', 'Chapitas', '¿Sirven para gatos?', '¡Sí! Son livianas y miden más o menos 2 x 2 cm, así que a los gatos les quedan muy bien 🥰', 'gato gatos gata gatita gatito michi liviana tamaño medida'),
  r('en-el-momento', 'Chapitas', '¿Me la hacen en el momento?', 'Las hacemos por pedido: la cargás en la web, la preparamos en más o menos un día hábil y te avisamos cuando está lista 🥰', 'momento hacen acto antes hoy listo lista tardan hacerse hacerlas'),
  r('gancho', 'Chapitas', '¿Con qué se engancha?', 'Viene con su argolla doble, lista para enganchar al collar 🥰', 'gancho argolla engancha colgar enganchar vienen'),
  r('falta-tercera', 'Chapitas', 'Le faltó la tercera chapita', 'Vimos que cargaste dos chapitas y te falta la tercera, que va de regalo 🥰 ¿Cómo te gustaría que sea? Pasanos la forma, el nombre, el teléfono y la letra.', 'tercera falta 3ra'),
  r('garantia', 'Chapitas', 'Garantía', 'Las chapitas tienen un año de garantía: si se gasta o se rompe, te la reemplazamos 🤎', 'garantia rompe oxida borra gasta calidad resistente'),

  r('precio', 'Precios y pago', '¿Cuánto salen las chapitas?', `Una chapita sale ${pesos(P.chapita)}, y con el 3x2 te llevás 3 por ${pesos(P.manada)} en total 🥰 ¿De dónde sos? Así te paso el envío.`, 'precio cuesta sale cuanto valor costo chapita chapitas'),
  r('precio-combos', 'Precios y pago', 'Precios de los combos', [
    `Tenemos combos desde ${pesos(P.identidad)} hasta el Kit Completo, que sale ${pesos(P.kit)} y viene con una chapita grabada de regalo. Los ves todos acá: ${WEB}`,
    '¿Qué estás buscando para tu perro? Así te recomiendo el mejor 🥰',
  ], 'combo combos precios'),
  r('medios', 'Precios y pago', '¿Qué medios de pago tienen?', (RETIRO_ACTIVO ? 'Podés pagar con Mercado Pago, por transferencia (con 3% de descuento) o en efectivo si lo retirás en persona 🥰' : 'Podés pagar con Mercado Pago (tarjeta, con cuotas) o por transferencia, que tiene 3% de descuento 🥰'), 'medios formas pago tarjeta debito credito mercado pago cuotas aceptan'),
  r('mp-rechazado', 'Precios y pago', 'Mercado Pago rechazó el pago', 'A veces Mercado Pago rechaza un pago por seguridad. Podés probar con otra tarjeta o pagar por transferencia al alias sanzopets, que además tiene 3% de descuento. Tu pedido queda guardado 🤎', 'rechazo rechazado rechaza error pago mercado tarjeta deja'),
  r('efectivo', 'Precios y pago', '¿Puedo pagar en efectivo?', (RETIRO_ACTIVO ? 'Sí, si lo retirás en persona podés pagar en efectivo en el momento 🥰 Al finalizar la compra en la web, elegí retiro y efectivo.' : 'Por ahora no recibimos efectivo: podés pagar con Mercado Pago o por transferencia, que tiene 3% de descuento 🥰'), 'efectivo efvo contraentrega abonar pagar retirar entrega'),
  r('transferencia', 'Precios y pago', 'Datos para transferir', 'Nuestro alias es sanzopets. Con transferencia tenés 3% de descuento, y el monto exacto te aparece al final de la compra. Cuando la hagas, mandanos el comprobante por acá 🤎', 'transferir transferencia alias cbu cvu pagar pago abonar datos realizar realizarte'),
  r('recibimos-pago', 'Precios y pago', 'Recibimos tu pago', '¡Genial, recibimos tu pago! Ya nos ponemos manos a la obra 🥰 Te avisamos por acá apenas esté listo. ¡Gracias por confiar en Sanzo!', 'comprobante pague transferi mando'),

  r('envio-precio', 'Envíos', '¿Cuánto sale el envío?', 'Enviamos a todo el país por Correo Argentino 🥰 ¿De qué ciudad o provincia sos? Así te paso el precio exacto.', 'envio envios envian mandan costo interior provincia correo'),
  r('demora', 'Envíos', '¿Cuánto tarda en llegar?', 'Lo preparamos en más o menos un día hábil. Después, el Correo suele tardar de 2 a 5 días hábiles, según la zona. Apenas sale te pasamos el link de seguimiento 🥰', 'demora tarda tardan llega llegar semana dias'),
  r('finde', 'Envíos', '¿Ya salió? (fin de semana)', 'Los fines de semana el Correo no recibe paquetes. Apenas abre lo despachamos y te mandamos el link de seguimiento 🤎', 'salio despacharon despachado despachan sabado domingo finde'),
  r('seguimiento', 'Envíos', '¿Dónde veo el seguimiento?', 'Te llega por mail y por acá apenas despachamos tu pedido 🥰 ¿Me pasás tu número de pedido (empieza con SZ)? Así lo reviso.', 'seguimiento codigo rastrear link pedido donde'),

  r('puntos', 'Retiro', '¿Dónde están? ¿Tienen local?', `No tenemos local a la calle, pero lo podés retirar gratis en CABA, en ${PUNTOS_RETIRO.scalabrini} o en ${PUNTOS_RETIRO.moldes}: ${HORARIO} 🥰 ¿Cuál te queda más cómodo?`, 'local tienda fisica donde estan ubicados direccion punto puntos retiro caba'),
  r('retiro-recibido', 'Retiro', '¿Cuándo puedo pasar? (todavía no está)', `¡Gracias por tu compra! Ya lo estamos preparando y te avisamos por acá apenas esté listo 🥰 Podés retirar ${HORARIO}. ¿Qué día y a qué hora te quedaría bien?`, 'dia horario pasar puedo retirar retirarlo hora buscar'),
  r('direccion-scalabrini', 'Retiro', 'Dirección: Scalabrini Ortiz', `Te esperamos en ${PUNTOS_RETIRO.scalabrini}, CABA: ${MAPAS.scalabrini}\n\nAvisanos cuando estés a unas cuadras 🥰`, 'direccion mapa ubicacion scalabrini ortiz palermo'),
  r('direccion-moldes', 'Retiro', 'Dirección: Moldes', `Te esperamos en ${PUNTOS_RETIRO.moldes}, CABA: ${MAPAS.moldes}\n\nAvisanos cuando estés a unas cuadras 🥰`, 'direccion mapa ubicacion moldes belgrano'),
  r('retiro-timbre', 'Retiro', 'Cómo es el retiro', 'Es un edificio. Avisanos por acá cuando estés a unas cuadras y bajamos 🥰', 'llegue afuera edificio abajo entrada timbre'),
  r('retira-otro', 'Retiro', '¿Puede retirar otra persona?', '¡Sí, sin problema! Solo pasanos el nombre de quien viene y que nos diga tu número de pedido 🥰', 'mama papa amigo otra persona lugar retira'),
  r('te-esperamos', 'Retiro', 'Confirmar el día', '¡Dale, te esperamos! 🫶🏻 Avisanos cuando estés por llegar.', 'paso voy confirmo quedamos'),

  r('kit', 'Kit y talles', '¿Qué trae el kit y cuánto sale?', `El Kit Completo sale ${pesos(P.kit)} y trae arnés, correa, collar, moño, bandana y porta bolsitas, todo combinado. Además, va con una chapita grabada de regalo 🥰 Lo ves acá: ${WEB}`, 'kit completo trae incluye precio'),
  r('kit-color', 'Kit y talles', '¿Viene en otro color?', 'Por ahora el kit viene solo en terracota. Si querés que sea único, lo podés personalizar con un parche con su nombre, su foto o tu teléfono 🥰', 'color colores marron tonos terracota negro otro'),
  r('kits-3', 'Kit y talles', 'Quiere 3 kits', `Llevando 3 Kits Completos te salen ${pesos(P.kits3)} los tres por transferencia, y cada uno va con su chapita grabada de regalo 🥰`, '3 kits tres varios cantidad descuento'),
  r('correa-arnes', 'Kit y talles', '¿La correa engancha con el arnés?', 'Sí, engancha perfecto con el arnés y también con el collar 🥰 Mide 152 cm de largo.', 'correa engancha enganchar pretal arnes mosqueton largo'),
  r('collar-chico', 'Kit y talles', 'Collar para gatitos o cachorros', 'Nuestro collar regula de 33 a 51 cm, así que a un gatito o a un cachorro muy chico le queda grande. La chapita sí le sirve 🤎', 'collar gatito gatitos bebe cachorro chiquito cuello'),
  r('talle', 'Kit y talles', '¿Qué talle le va?', '¿Qué raza es y cuánto mide de pecho? El contorno se mide justo detrás de las patas de adelante. Con eso te digo el talle 🥰 Si querés, mandanos también una foto.', 'talle talles medida pecho raza guia'),
  r('talle-no', 'Kit y talles', 'No tenemos su talle', 'Por ahora tenemos S y M, así que a tu perro el arnés no le quedaría bien. Te avisamos cuando entren más talles. Mientras tanto, la chapita grabada le sirve igual 🤎', 'grande grandes talle l xl border collie'),

  r('cambiar-grabado', 'Pedido y problemas', 'Se equivocó en el grabado', 'No pasa nada, lo cambiamos 🥰 Decinos cómo lo querés: nombre, teléfono, forma y letra.', 'equivoque error letra cambiar corregir mal nombre'),
  r('no-llego-mail', 'Pedido y problemas', 'No me llegó la confirmación', 'Ahí lo reviso. ¿Me pasás tu número de pedido (empieza con SZ) o el nombre con el que compraste? Fijate también en el correo no deseado 🤎', 'mail confirmacion llego nada spam'),
  r('pago-pendiente', 'Pedido y problemas', 'Falta el pago', 'Tu pedido quedó guardado, pero todavía no nos figura el pago. ¿Tuviste algún problema? Podés pagar por transferencia al alias sanzopets y mandarnos el comprobante, o en efectivo si lo retirás 🤎', 'pendiente pago carrito'),
  r('disculpas', 'Pedido y problemas', 'Pedir disculpas por un error', 'Te pedimos disculpas por la confusión. Ya lo estamos viendo y te confirmamos por acá cómo lo resolvemos 🤎', 'reclamo queja problema mal'),
  r('resena', 'Pedido y problemas', 'Pedir una reseña', `¡Qué bueno que te haya gustado! 🥰 Si tenés un minuto, nos ayudás un montón con una reseña en Google: ${MAPAS.scalabrini}`, 'reseña resena valoracion google opinion encanto hermosas'),
  r('devolucion', 'Pedido y problemas', 'Quiere devolverlo', 'Tenés 10 días corridos desde que lo recibiste para devolverlo, sin costo. Pasanos tu número de pedido y lo coordinamos 🤎', 'devolver devolucion arrepenti cambio cambiar'),
]
