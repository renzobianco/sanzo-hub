// Combos de la web (sanzo-web/data/products.ts), para cargarlos a mano en Ventas.
// Igual que un pedido web, un combo se guarda como una venta por pieza (así descuenta el stock de cada una),
// con el precio repartido según lo que vale cada pieza suelta. Todas llevan el mismo `compraId`,
// así cuentan como 1 sola venta aunque no tengan nombre de cliente.
// El kit completo no va acá: ya es un producto del Hub.
export const COMBOS = [
  { id: 'combo-sol', nombre: 'Combo Sol', incluye: ['gorra', 'piluso'], precio: 21999 },
  { id: 'combo-estilo', nombre: 'Combo Estilo', incluye: ['collar', 'mono', 'bandana'], precio: 24499 },
  { id: 'combo-aventura', nombre: 'Combo Aventura', incluye: ['arnes', 'correa', 'portabolsa'], precio: 34999 },
  { id: 'combo-paseo', nombre: 'Combo Paseo', incluye: ['correa', 'collar', 'portabolsa'], precio: 26999 },
  { id: 'combo-identidad', nombre: 'Combo Identidad', incluye: ['collar', 'chapita'], precio: 14499 },
  { id: 'combo-manada', nombre: 'Combo Manada (3 chapitas)', incluye: ['chapita', 'chapita', 'chapita'], precio: 16000 },
]

// Precio de cada pieza suelta en la web: solo sirve para repartir el precio del combo entre sus piezas
// (igual que hace la web con los pedidos). Si el Hub tiene precio cargado para la pieza, usa ese.
const PRECIO_SUELTA = { arnes: 18999, correa: 12499, collar: 10499, mono: 9499, bandana: 10499, portabolsa: 10499, gorra: 11999, piluso: 11999, chapita: 8000 }

export const PREFIJO_COMBO = 'combo:'
export const comboDe = (valor) => (String(valor || '').startsWith(PREFIJO_COMBO) ? COMBOS.find((c) => PREFIJO_COMBO + c.id === valor) || null : null)

/** Piezas del combo agrupadas: [{ productId, porCombo }] (el Manada son 3 chapitas = 1 línea de 3). */
export function piezasCombo(combo) {
  const m = new Map()
  for (const id of combo.incluye) m.set(id, (m.get(id) || 0) + 1)
  return [...m].map(([productId, porCombo]) => ({ productId, porCombo }))
}

/**
 * Las ventas (una por pieza) de `cant` combos a `precio` cada uno. El precio se reparte según el precio
 * suelto de cada pieza y la suma da justo el total.
 */
export function lineasCombo(combo, { cant, precio, products, compraId, base }) {
  const piezas = piezasCombo(combo)
  const peso = (id) => Number(products.find((p) => p.id === id)?.priceARS) || PRECIO_SUELTA[id] || 1
  const pesoTotal = piezas.reduce((a, x) => a + peso(x.productId) * x.porCombo, 0)
  let resto = Math.round(precio * 100)
  return piezas.map((x, i) => {
    const qty = x.porCombo * cant
    // Centavos por unidad de esta pieza; la última línea se lleva lo que sobra del redondeo.
    const parte = i === piezas.length - 1 ? resto : Math.round((precio * 100 * peso(x.productId) * x.porCombo) / pesoTotal)
    resto -= parte
    return {
      ...base,
      productId: x.productId,
      qty,
      unitPrice: Math.round(parte / x.porCombo) / 100,
      // El envío va una sola vez, en la primera pieza.
      shipping: i === 0 ? base.shipping : 0,
      combo: combo.nombre,
      comboCant: cant,
      compraId,
    }
  })
}
