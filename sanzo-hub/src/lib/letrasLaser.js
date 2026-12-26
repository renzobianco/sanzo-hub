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

const LETRA_RE = new RegExp("(^|· |: )Letra (" + Object.keys(LETRAS_LIGHTBURN).join("|") + ")(?= ·| al | adelante|,| /|$)", "g")

/** Lo que agrega la web cuando el teléfono no va en la letra elegida (sanzo-web/lib/chapita.ts → TEL_MODERNA). */
export const TEL_MODERNA = ', teléfono en Moderna'
const FECHA = /^(\d{1,2}[ -]+\d{1,2}[ -]+(19|20)\d{2}|(19|20)\d{2}[ -]+\d{1,2}[ -]+\d{1,2}|(19|20)\d{2} ?- ?(19|20)\d{2})$/
/** La misma cuenta que la web (sanzo-web/lib/telefono.ts). */
export const esTelefono = (x) => {
  const n = String(x || '').replace(/\D/g, '').length
  return /^[\d +-]+$/.test(x) && n >= 8 && n <= 13 && !FECHA.test(x)
}

/** "Letra Clásica adelante" (web, 26/12/2026): la elegida va solo adelante y atrás va Jost. Sin "adelante", la misma en los dos lados.
 * "…, teléfono en Moderna": el teléfono va en Jost aunque el resto lleve otra letra; sin eso (pedidos de antes), en la elegida. */
export function leerLetra(parte) {
  const [, letra, solo, tel] = /^Letra (.+?)( adelante)?(, teléfono en Moderna)?$/.exec(parte) || []
  return { letra: letra || '', atras: solo ? 'Moderna' : letra || '', telJost: !!tel }
}

/** "… · Letra Clásica al 80 % · Toto" → "… · Letra Playfair Display al 80 % · Toto". */
export function conLetraLightburn(texto) {
  if (!texto) return texto
  return String(texto).replace(LETRA_RE, (_, antes, web) => `${antes}Letra ${LETRAS_LIGHTBURN[web]}`).replaceAll(TEL_MODERNA, ', teléfono en Jost')
}
