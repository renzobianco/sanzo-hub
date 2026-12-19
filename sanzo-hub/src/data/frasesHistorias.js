// Títulos y subtítulos que propone el editor de historias. Salen de una lista (no de una IA): no gastan nada.
// Estilo de las historias publicadas: frases cortas, voseo, cálidas, mostrando la producción del día e invitando a comprar.
// Reglas de marca: nada de "cuero", "stock", cantidades, fechas de llegada, "resistente", "edición limitada".
// {producto} = el producto elegido ("la bandana"); {Producto} = su nombre ("Bandana"); {nombre} = nombre del perro o cliente.

export const TIPOS = [
  { value: 'produccion', label: 'Producción del día', plantilla: 'cliente' },
  { value: 'oferta', label: 'Oferta / promo', plantilla: 'cliente' },
  { value: 'cliente', label: 'Cliente feliz', plantilla: 'cliente' },
  { value: 'producto', label: 'Producto', plantilla: 'producto' },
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
  ],
  producto: [
    ['{Producto}', 'El detalle que cambia el paseo'],
    ['{Producto}', 'Hecho para acompañar cada paseo'],
    ['{Producto}', 'Simple, lindo y suyo'],
    ['{Producto}', 'Con su nombre, para siempre'],
    ['{Producto}', 'Para salir con estilo'],
    ['{Producto}', 'Elegilo en la web'],
  ],
}

function rellenar(texto, prod, nombre) {
  const n = (nombre || '').trim()
  return texto
    .replaceAll('{Producto}', prod.nombre)
    .replaceAll('{producto}', prod.articulo)
    .replaceAll('{uno}', prod.uno)
    .replaceAll('{nombre}', n || 'Tu perro')
}

// Devuelve las propuestas para ese tipo. Si no hay nombre, saca las que lo necesitan (quedan raras con "Tu perro" al principio).
export function proponerFrases(tipo, productoValue, nombre) {
  const prod = PRODUCTOS.find((p) => p.value === productoValue) || PRODUCTOS[0]
  const lista = FRASES[tipo] || FRASES.produccion
  return lista
    .filter(([t, s]) => nombre?.trim() || !(`${t} ${s}`.includes('{nombre}')))
    .map(([t, s]) => ({ titulo: rellenar(t, prod, nombre), subtitulo: rellenar(s, prod, nombre) }))
}
