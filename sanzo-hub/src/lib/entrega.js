// A dónde va un pedido y si ya salió. Lo usan Ventas y Pedidos web.

// Retiro en persona (sanzo-web/data/envios.ts → retiro.puntos): el pedido trae el id del lugar.
/** Apagado el 2026-12-17 (igual que sanzo-web/data/envios.ts → retiro.activo): el agente no ofrece retirar. */
export const RETIRO_ACTIVO = false
export const PUNTOS_RETIRO = { scalabrini: 'Av. Scalabrini Ortiz 2083', moldes: 'Moldes 1375' }
// Horario de retiro (los dos puntos), el mismo que muestra la web (sanzo-web/data/envios.ts → retiro.horarios). Santino, 2026-12-03.
export const HORARIOS_RETIRO = 'los miércoles, jueves y viernes de 11 a 16 h y los sábados de 12 a 15 h'

/** Dirección del pedido web en dos renglones: { linea, lugar, retira }. */
export function destinoPedido(o) {
  const c = o?.cliente || {}
  if (c.entrega === 'mercadolibre' || o?.canal === 'mercadolibre') return { linea: 'Envío por Mercado Libre (la etiqueta se imprime en ML)', lugar: '', retira: false, ml: true }
  const lugar = [c.localidad, c.provincia, c.codigoPostal && `CP ${String(c.codigoPostal).toUpperCase()}`].filter(Boolean).join(' · ')
  if (c.entrega === 'retiro') return { linea: `Retira en persona · ${PUNTOS_RETIRO[c.puntoRetiro] || 'a coordinar'}`, lugar: '', retira: true }
  if (c.entrega === 'sucursal') {
    const casa = `${c.calle || ''} ${c.altura || ''}`.trim()
    return {
      // Desde dic 2026 el cliente la elige en un mapa (sucursalNombre/sucursalDireccion); antes la escribía a mano (referencia).
      linea: c.sucursalNombre
        ? `Sucursal ${c.sucursalNombre} · ${c.sucursalDireccion || ''}`.trim()
        : `Sucursal de Correo Argentino${c.referencia ? ` · prefiere: ${c.referencia}` : ''}`,
      lugar: [casa && `Su casa: ${casa}`, lugar].filter(Boolean).join(' · '),
      retira: false,
    }
  }
  return { linea: [`${c.calle || ''} ${c.altura || ''}`.trim(), c.pisoDepto].filter(Boolean).join(', '), lugar, retira: false }
}

// Una venta "ya salió" cuando está Enviada o Entregada (mismo campo Estado que ya tenían las ventas).
export const DESPACHADO = ['Enviado', 'Entregado']
export const estaDespachada = (s) => DESPACHADO.includes(s.status)
