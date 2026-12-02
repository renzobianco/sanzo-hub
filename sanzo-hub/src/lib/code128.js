// Código de barras Code 128 (el que usa Correo Argentino en los rótulos), para volver a dibujarlo
// con barras de ancho exacto en puntos de la impresora térmica. Devuelve los anchos en módulos.

// Anchos de barra/espacio de los 107 símbolos (el 106 es STOP, con su barra final).
const PATRONES = (
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 ' +
  '123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 ' +
  '232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 ' +
  '313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 ' +
  '111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 ' +
  '111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 ' +
  '114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'
).split(' ')

const START_B = 104
const START_C = 105
const CODE_B = 100
const CODE_C = 99
const STOP = 106

const digitosDesde = (t, i) => {
  let n = 0
  while (i + n < t.length && t[i + n] >= '0' && t[i + n] <= '9') n++
  return n
}

/** Símbolos (con el dígito verificador y STOP) para un texto ASCII imprimible. */
export function simbolos(texto) {
  const t = String(texto)
  if (!t || /[^\x20-\x7e]/.test(t)) throw new Error('Code 128: texto inválido')
  const out = []
  let modo = ''
  let i = 0
  while (i < t.length) {
    const n = digitosDesde(t, i)
    // Tramos de 4 dígitos o más van de a pares en modo C (más corto); si el tramo es impar, el primero va en B.
    if (n >= 4 || (modo === 'C' && n >= 2)) {
      if (modo !== 'C' && n % 2 === 1) {
        if (modo !== 'B') out.push(out.length ? CODE_B : START_B)
        modo = 'B'
        out.push(t.charCodeAt(i) - 32)
        i++
      }
      if (modo !== 'C') out.push(out.length ? CODE_C : START_C)
      modo = 'C'
      const pares = Math.floor(digitosDesde(t, i) / 2)
      for (let k = 0; k < pares; k++, i += 2) out.push(Number(t.slice(i, i + 2)))
      continue
    }
    if (modo !== 'B') out.push(out.length ? CODE_B : START_B)
    modo = 'B'
    out.push(t.charCodeAt(i) - 32)
    i++
  }
  const suma = out.reduce((s, v, k) => s + v * (k || 1), 0)
  return [...out, suma % 103, STOP]
}

/** Anchos alternados barra/espacio/barra… en módulos, empezando por barra. */
export function anchos(texto) {
  return simbolos(texto).flatMap((s) => [...PATRONES[s]].map(Number))
}

/** Largo total en módulos (sin zonas en blanco). */
export const modulos = (texto) => anchos(texto).reduce((a, b) => a + b, 0)
