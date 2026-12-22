// Pedido que hay que rehacer (se perdió, volvió dañado…): qué plata se perdió en la primera vuelta.
// La venta original queda igual y cubre la segunda vuelta (material + envío nuevos). Lo de la primera se anota
// como gasto «Pedidos rehechos», así baja de la ganancia una sola vez. Santino, 2026-12-16.
import { ENVIO } from '../data/tienda.js'

export const CATEGORIA_REHECHOS = 'Pedidos rehechos'

const num = (v) => Number(v) || 0
const limpio = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
const TARIFAS = new Map(Object.entries(ENVIO).map(([k, v]) => [limpio(k), v]))

/** Tarifa del Correo según provincia y si va a sucursal o domicilio. 0 si no se sabe. */
export function tarifa(cliente) {
  const p = limpio(cliente?.provincia)
  // Gran Buenos Aires por código postal (1600 a 1899), igual que la web (sanzo-web/data/envios.ts → esGBA).
  const cp = Number(String(cliente?.codigoPostal || '').match(/\d{4}/)?.[0])
  const t = /capital|autonoma/.test(p) || (p === 'buenos aires' && cp >= 1600 && cp < 1900) ? ENVIO.CABA : TARIFAS.get(p)
  return t ? t[cliente.entrega === 'sucursal' ? 'sucursal' : 'domicilio'] : 0
}

/** Lo que salió el envío de una compra: lo que pagó el cliente; si fue gratis o no está el número, la tarifa del Correo. */
export function costoEnvio(g) {
  if (g.destino?.retira || g.destino?.ml) return 0
  // "$ 4.500 (Zona · a sucursal)" → 4500
  const pagado = g.pedido ? num(String(g.pedido.envio || '').split(' (')[0].replace(/,\d+$/, '').replace(/\D/g, '')) : g.lineas.reduce((a, s) => a + num(s.shipping), 0)
  return pagado || (g.pedido ? tarifa(g.pedido.cliente) : 0)
}

/** Lo perdido en la primera vuelta. `neto` es el desglose de la compra (desgloseCompra). */
export const perdidaDe = (g, neto) => ({ envio: Math.round(costoEnvio(g)), material: Math.round(neto?.costo || 0), packaging: Math.round(neto?.packaging || 0) })

/** Veces que se rehízo esta compra, con lo perdido en cada una. */
export const ultimoRehecho = (g) => g.rehechos?.at(-1) || null

/** Señales de que el paquete ya había salido una vez: se avisó el seguimiento, el Correo lo movió o figura entregado. */
export const yaSalio = (g) => !!(g.avisadoSeguimiento || g.avisadoMail || g.avisadoWa || g.rotuloMovido || g.entregadoEl)

/** Datos del envío de la primera vuelta, en blanco: el pedido rehecho necesita rótulo y seguimiento nuevos. */
export const SIN_ENVIO = {
  rotulo: '',
  rotuloImpreso: '',
  rotuloMovido: '',
  rotuloPedido: '',
  rotuloOtraSucursal: '',
  rotuloOculto: false,
  rotuloDeOtro: false,
  rotuloConfirmado: false,
  seguimiento: '',
  seguimientoFacil: '',
  seguimientoOculto: false,
  avisadoSeguimiento: '',
  avisadoMail: '',
  avisadoWa: '',
  entregadoAt: '',
  problemaVisto: '',
}

/** Compras (webOrderId) rehechas que siguen con el rótulo viejo: sin despachar y con el mismo aviso que tenían al rehacerlas. */
export const conEnvioViejo = (sales) =>
  new Set(sales.filter((s) => s.webOrderId && !['Enviado', 'Entregado'].includes(s.status) && s.avisadoSeguimiento && s.rehechos?.at(-1)?.aviso === s.avisadoSeguimiento).map((s) => s.webOrderId))

/** Para rehacer: con el botón, o vuelto a Pendientes a mano después de haber salido. */
export const esARehacer = (g) => !g.despachada && (!!g.rehechoEl || yaSalio(g))

/** Está para rehacer pero todavía no se descontó lo perdido (se volvió a mano, o se rehízo antes de que existiera esto). */
export function faltaAnotarPerdida(g) {
  if (!esARehacer(g)) return false
  const u = ultimoRehecho(g)
  return !u || (!!g.avisadoSeguimiento && g.avisadoSeguimiento !== u.aviso)
}

/** Unidades de más que gastó una venta por rehacerse después de `desde` (para el stock). */
export const unidadesRehechas = (s, desde) => (s.rehechos || []).filter((r) => r.conMaterial && String(r.at || '') > desde).length * num(s.qty)
