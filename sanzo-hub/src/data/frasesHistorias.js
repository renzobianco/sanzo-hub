// Títulos y subtítulos que propone el editor de historias. Salen de una lista (no de una IA): no gastan nada.
// Estilo de las historias publicadas: frases cortas, voseo, cálidas, mostrando la producción del día e invitando a comprar.
// Reglas de marca: nada de "cuero", "stock", cantidades, fechas de llegada, "resistente", "edición limitada".
// {producto} = "la bandana", {uno} = "la bandana", {Producto} = "Bandana", {nombre} = nombre del perro.

export const TIPOS = [
  { value: 'produccion', label: 'Producción', emoji: '🛠️', estilos: ['clasico', 'minimal', 'cinta', 'marco'] },
  { value: 'oferta', label: 'Oferta', emoji: '🔥', estilos: ['titular', 'etiqueta', 'cinta', 'clasico'], sticker: '3x2' },
  { value: 'cliente', label: 'Cliente', emoji: '🐶', estilos: ['clasico', 'marco', 'etiqueta', 'minimal'] },
  { value: 'producto', label: 'Producto', emoji: '✨', estilos: ['editorial', 'mitad', 'marco', 'minimal'] },
  { value: 'envios', label: 'Envíos', emoji: '📦', estilos: ['clasico', 'cinta', 'titular', 'minimal'] },
  { value: 'novedad', label: 'Novedad', emoji: '🆕', estilos: ['editorial', 'titular', 'etiqueta', 'mitad'] },
]

export const PRODUCTOS = [
  { value: 'chapitas', nombre: 'Chapitas', articulo: 'las chapitas', uno: 'la chapita' },
  { value: 'bandana', nombre: 'Bandana', articulo: 'la bandana', uno: 'la bandana' },
  { value: 'arnes', nombre: 'Arnés', articulo: 'el arnés', uno: 'el arnés' },
  { value: 'correa', nombre: 'Correa', articulo: 'la correa', uno: 'la correa' },
  { value: 'collar', nombre: 'Collar', articulo: 'el collar', uno: 'el collar' },
  { value: 'mono', nombre: 'Moño', articulo: 'el moño', uno: 'el moño' },
  { value: 'gorra', nombre: 'Gorra', articulo: 'la gorra', uno: 'la gorra' },
  { value: 'piluso', nombre: 'Piluso', articulo: 'el piluso', uno: 'el piluso' },
  { value: 'poobag', nombre: 'Poo bag', articulo: 'el poo bag', uno: 'el poo bag' },
  { value: 'kit', nombre: 'Kit completo', articulo: 'el kit', uno: 'el kit' },
]

export const EXTRAS_LINK = ['Link en el perfil', 'Pedilo por la web', 'Escribinos por DM', 'Envíos a todo el país']

const FRASES = {
  produccion: [
    ['Hoy salen así', 'Cada pedido, hecho a mano'],
    ['Producción del día', 'Grabamos tu pedido con cariño'],
    ['Cada pedido sale con su tarjeta', 'Gracias por sumarte a la familia Sanzo'],
    ['Recién salido del taller', 'Listo para salir a pasear'],
    ['Así preparamos {producto}', 'Detalle por detalle'],
    ['Otro día en el taller', 'Hecho a mano, con nombre y teléfono'],
    ['Empacando con amor', 'Tu pedido ya está en camino'],
    ['{nombre}, ya listo para salir', 'Nombre, teléfono y hasta su retrato'],
    ['Manos a la obra', 'Hoy grabamos {producto}'],
    ['Así nace {uno}', 'De nuestro taller a tu casa'],
    ['El detalle que hace la diferencia', 'Cada pieza, revisada una por una'],
    ['Hoy fue un día de mucho laburo', 'Gracias por confiar en nosotros'],
    ['Grabado en vivo', 'Nombre y teléfono, para siempre'],
    ['Ya casi está', '{Producto} en proceso'],
    ['Lo hacemos para que vuelva a casa', 'Chapitas con nombre y teléfono'],
    ['Detrás de cada pedido', 'Hay un peludo esperando'],
  ],
  oferta: [
    ['Aprovechá el 3x2 en chapitas', 'Una para cada uno de la manada'],
    ['3x2 en chapitas', 'Elegí tres y pagás dos'],
    ['¿Tenés más de un perro?', 'El 3x2 en chapitas es para vos'],
    ['Llevá tres, pagá dos', 'Chapitas personalizadas Sanzo'],
    ['Todavía estás a tiempo', 'Aprovechá el 3x2 en chapitas'],
    ['Una para cada peludo', '3x2 en chapitas personalizadas'],
    ['Armá el combo de tu manada', 'Encontralo en la web'],
    ['Pedí la tuya hoy', 'Link en el perfil'],
    ['3x2', 'En chapitas personalizadas'],
    ['La manada completa', 'Tres chapitas, pagás dos'],
    ['Regalale una a tu amiga', 'Con el 3x2 te sobra una'],
    ['El combo perfecto', '{Producto} + chapita con su nombre'],
    ['Combo Sanzo', 'Te ahorrás armándolo junto'],
    ['Ideal para regalar', 'Elegilo en la web'],
    ['¿Ya tiene su chapita?', 'Aprovechá el 3x2'],
    ['Último empujón', 'El 3x2 sigue activo'],
  ],
  cliente: [
    ['Y se animó a {uno}', '{Producto} Sanzo'],
    ['{nombre}, con su carita grabada', 'Nombre, teléfono y hasta su retrato'],
    ['{nombre} ya estrena {uno}', 'Gracias por elegirnos'],
    ['Así le quedó a {nombre}', '{Producto} Sanzo'],
    ['Nos encanta verlos así', 'Gracias por sumarte a la familia Sanzo'],
    ['Llegó y ya salió a pasear', '{Producto} Sanzo'],
    ['Pasea con estilo', 'Gracias por mandarnos la foto'],
    ['Otro integrante de la manada', 'Familia Sanzo'],
    ['Mirá qué facha', '{Producto} Sanzo'],
    ['Le queda pintado', 'Gracias por compartirlo'],
    ['{nombre} aprueba', '{Producto} Sanzo'],
    ['Así llegan a casa', 'Gracias por la foto 🤎'],
    ['El más lindo del barrio', 'Con {uno} Sanzo'],
    ['Nuestros clientes son los mejores', 'Mandanos la foto de tu peludo'],
    ['Estrenando', '{Producto} Sanzo'],
    ['Listo para la foto', 'Familia Sanzo'],
  ],
  producto: [
    ['{Producto}', 'El detalle que cambia el paseo'],
    ['{Producto}', 'Hecho para acompañar cada paseo'],
    ['{Producto}', 'Simple, lindo y suyo'],
    ['{Producto}', 'Con su nombre, para siempre'],
    ['{Producto}', 'Para salir con estilo'],
    ['{Producto}', 'Elegilo en la web'],
    ['{Producto}', 'Diseñado en Buenos Aires'],
    ['{Producto}', 'Pensado para cada día'],
    ['{Producto}', 'El toque que le faltaba'],
    ['{Producto}', 'Combinalo con su chapita'],
  ],
  envios: [
    ['Hoy salieron así', 'Rumbo a todo el país'],
    ['Paquetes listos', 'Ya van camino a casa'],
    ['Despachado', 'Te avisamos con el seguimiento'],
    ['¿Te llegó?', 'Mandanos la foto de tu peludo'],
    ['De Buenos Aires a todo el país', 'Envíos por Correo Argentino'],
    ['Otro día de envíos', 'Gracias por elegirnos'],
    ['Cada caja, armada a mano', 'Con su tarjeta adentro'],
    ['Ya está en camino', 'Prepará la correa'],
    ['Salen hoy', 'Retiro en sucursal o en tu casa'],
    ['Viajando', 'Hacia muchos peludos felices'],
  ],
  novedad: [
    ['Nuevo', '{Producto} Sanzo'],
    ['Llegó {producto}', 'Ya lo podés pedir en la web'],
    ['Te presentamos {uno}', 'Lo nuevo de Sanzo'],
    ['Recién llegado', '{Producto}'],
    ['Lo estaban pidiendo', 'Ya está {uno}'],
    ['Primero acá', 'Lo nuevo de Sanzo'],
    ['Algo nuevo para el paseo', '{Producto} Sanzo'],
    ['Lo nuevo', 'Disponible en la web'],
  ],
}

function rellenar(texto, prod, nombre) {
  return texto
    .replaceAll('{Producto}', prod.nombre)
    .replaceAll('{producto}', prod.articulo)
    .replaceAll('{uno}', prod.uno)
    .replaceAll('{nombre}', (nombre || '').trim() || 'Tu perro')
}

// Propuestas para ese tipo. Sin nombre, saca las que lo necesitan.
export function proponerFrases(tipo, productoValue, nombre) {
  const prod = PRODUCTOS.find((p) => p.value === productoValue) || PRODUCTOS[0]
  const lista = FRASES[tipo] || FRASES.produccion
  return lista
    .filter(([t, s]) => nombre?.trim() || !`${t} ${s}`.includes('{nombre}'))
    .map(([t, s]) => ({ titulo: rellenar(t, prod, nombre), subtitulo: rellenar(s, prod, nombre) }))
}
