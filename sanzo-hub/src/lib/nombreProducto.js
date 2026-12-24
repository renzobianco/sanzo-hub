// Nombre de un producto por su id. Las piezas de Sanzo Grabados (termo, mate, tabla…) se venden en la web pero no
// están en la lista de productos del búnker: su id es "grabado-termo" y el nombre sale de ahí.
export function nombreProducto(products, id, siNo = 'Producto') {
  const p = products.find((x) => x.id === id)
  if (p?.name) return p.name
  if (!String(id || '').startsWith('grabado-')) return siNo
  const pieza = id.slice(8).replace('mate-bombilla', 'mate y bombilla').replace(/-/g, ' ')
  return `${pieza.charAt(0).toUpperCase()}${pieza.slice(1)} con grabado`
}
