// La web muestra las letras con un nombre lindo ("Clásica"); en la máquina láser (LightBurn) hay que
// buscar la fuente real. En Ventas y Pedidos web mostramos directamente la de LightBurn.
// Misma lista que sanzo-web/data/products.ts → personalizacion.fuentes.
export const LETRAS_LIGHTBURN = {
  Moderna: 'Jost',
  Clásica: 'Playfair Display',
  Romana: 'Cinzel',
  Firme: 'Bebas Neue',
  Redonda: 'Fredoka',
  Máquina: 'Courier Prime',
  Cursiva: 'Great Vibes',
  Divertida: 'Pacifico',
  'A mano': 'Caveat',
}

/** "Clásica" → "Playfair Display" (si no la conoce, la deja igual). */
export const letraLightburn = (web) => LETRAS_LIGHTBURN[web] || web

const LETRA_RE = new RegExp("(^|· |: )Letra (" + Object.keys(LETRAS_LIGHTBURN).join("|") + ")(?= ·| al | adelante| /|$)", "g")

/** "Letra Clásica adelante" (web, 26/12/2026): la elegida va solo adelante y atrás va Jost. Sin "adelante", la misma en los dos lados. */
export function leerLetra(parte) {
  const [, letra, solo] = /^Letra (.+?)( adelante)?$/.exec(parte) || []
  return { letra: letra || '', atras: solo ? 'Moderna' : letra || '' }
}

/** "… · Letra Clásica al 80 % · Toto" → "… · Letra Playfair Display al 80 % · Toto". */
export function conLetraLightburn(texto) {
  if (!texto) return texto
  return String(texto).replace(LETRA_RE, (_, antes, web) => `${antes}Letra ${LETRAS_LIGHTBURN[web]}`)
}
