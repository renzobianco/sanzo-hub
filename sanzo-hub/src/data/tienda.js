// Precios y envíos para las respuestas de WhatsApp. Son los de la web (sanzo-web/data/products.ts y envios.ts):
// si cambian allá, cambiarlos acá y listo, todas las respuestas los toman de este archivo.
export const PRECIOS = {
  kit: 59999, kits3: 170000, aventura: 34999, paseo: 26999, estilo: 24499, sol: 21999, identidad: 14499, manada: 16000,
  arnes: 18999, correa: 12499, collar: 10499, mono: 9499, bandana: 10499, bolsitas: 10499, gorra: 11999, piluso: 11999, chapita: 8000,
}
export const pesos = (n) => `$${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`

const AMBA = { sucursal: 5938, domicilio: 9330 }
const CENTRO = { sucursal: 7372, domicilio: 11188 }
const INTERIOR = { sucursal: 8112, domicilio: 12186 }
const EXTREMOS = { sucursal: 8473, domicilio: 12275 }
export const ENVIO = {
  CABA: AMBA, GBA: AMBA,
  'Buenos Aires': CENTRO, Córdoba: CENTRO, 'Santa Fe': CENTRO, 'Entre Ríos': CENTRO, 'La Pampa': CENTRO,
  Catamarca: INTERIOR, Chaco: INTERIOR, Corrientes: INTERIOR, Formosa: INTERIOR, 'La Rioja': INTERIOR, Mendoza: INTERIOR, Misiones: INTERIOR,
  'San Juan': INTERIOR, 'San Luis': INTERIOR, 'Santiago del Estero': INTERIOR, Tucumán: INTERIOR, Neuquén: INTERIOR, 'Río Negro': INTERIOR,
  Salta: EXTREMOS, Jujuy: EXTREMOS, Chubut: EXTREMOS, 'Santa Cruz': EXTREMOS, 'Tierra del Fuego': EXTREMOS,
}
