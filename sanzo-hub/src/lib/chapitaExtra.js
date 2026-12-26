import { TEL_MODERNA } from './letrasLaser.js'

// La venta de una chapita agregada a mano a un pedido web. Va atada al pedido (webOrderId) y en el mismo paso que el
// resto: si no, el pedido se partiría entre Pendientes y Despachado. `extraItem` es lo que se dibuja (ver compras.js).
const COPIAR = ['date', 'webOrderId', 'status', 'channel', 'payment', 'clientName', 'clientHandle', 'clientPhone', 'terminadoAt', 'despachadoAt', 'entregadoAt', 'retiradoEl']

export function chapitaExtra(g, { forma, nombre, tel, letra, atras, precio }) {
  const s0 = g.lineas[0]
  const opcion = [forma, nombre, tel && `Tel. ${tel}`, atras && `Atrás: ${atras}`, `Letra ${letra}${tel && letra !== 'Moderna' ? TEL_MODERNA : ''}`].filter(Boolean).join(' · ')
  const item = { nombre: 'Chapita personalizada', opcion }
  return {
    ...Object.fromEntries(COPIAR.filter((k) => s0[k] !== undefined).map((k) => [k, s0[k]])),
    productId: 'chapita',
    qty: 1,
    unitPrice: Number(precio) || 0,
    shipping: 0,
    notes: `Pedido web ${g.pedido?.numero || ''} · ${item.nombre} · ${opcion}`,
    extraItem: item,
  }
}
