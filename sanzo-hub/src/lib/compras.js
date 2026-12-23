// Junta las ventas cargadas en "compras" (una por pedido web, o por persona y día). Sin nada de pantalla: la usan el hub
// y el servidor (api/whatsapp.js).
import { sumSales, normalizeHandle, purchaseKey } from '../utils/calc.js'
import { fmtARS } from '../utils/format.js'
import { destinoPedido, estaDespachada } from './entrega.js'
import { faltanDatos, esPorCorreo } from './envioManual.js'

// Lo que llevó una venta cargada a mano: cada producto en su línea, y un combo como una sola ("1× Combo Sol").
function itemsCargados(lineas, productName) {
  const items = []
  const combos = new Set()
  for (const s of lineas) {
    if (s.combo && s.compraId) {
      if (combos.has(s.compraId)) continue
      combos.add(s.compraId)
      const piezas = lineas.filter((x) => x.compraId === s.compraId).map((x) => `${Number(x.qty) / (Number(s.comboCant) || 1) > 1 ? `${Number(x.qty) / (Number(s.comboCant) || 1)} ` : ''}${productName(x.productId)}`)
      items.push({ cant: Number(s.comboCant) || 1, nombre: s.combo, opcion: piezas.join(' + '), personalizacion: '' })
    } else items.push({ cant: Number(s.qty) || 1, nombre: productName(s.productId), opcion: '', personalizacion: '' })
  }
  return items
}

/** En qué anda una compra, en una palabra (para el buscador). */
export function etapaDe(g) {
  if (!g.despachada) return g.terminadoEl ? 'En proceso' : 'Pendiente'
  if (g.destino?.retira) return g.retiradoEl || (g.despachadaEl || '') < '2026-12-02' ? 'Retirado' : 'Listo para retirar'
  return g.entregada ? 'Entregado' : 'Enviado'
}

export function armarCompras(sales, webOrders, productName) {
  const pedidos = new Map(webOrders.map((o) => [o.id, o]))
  const map = new Map()
  for (const s of sales) {
    const key = s.webOrderId ? `o:${s.webOrderId}` : purchaseKey(s)
    if (!map.has(key)) map.set(key, { key, lineas: [] })
    map.get(key).lineas.push(s)
  }
  return [...map.values()]
    .map((g) => {
      const lineas = g.lineas.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '') || String(a.id).localeCompare(String(b.id), undefined, { numeric: true }))
      const s0 = lineas[0]
      const pedido = s0.webOrderId ? pedidos.get(s0.webOrderId) : null
      // Venta a mano con los datos del envío cargados: hace de «cliente», como en un pedido web.
      const manual = pedido ? null : lineas.map((s) => s.envioDatos).find(Boolean) || null
      const datosManual = manual && {
        ...manual,
        nombre: lineas.map((s) => s.clientName).find(Boolean) || '',
        celular: lineas.map((s) => s.clientPhone).find(Boolean) || '',
      }
      const faltanEnvio = datosManual ? faltanDatos(datosManual) : []
      const c = pedido?.cliente || datosManual || {}
      // Qué pidió: del pedido web tal cual lo eligió (un kit es una línea, no seis piezas); si no, las ventas cargadas.
      const items = pedido?.items?.length
        ? pedido.items.map((it) => ({ cant: Number(it.cantidad) || 1, nombre: it.nombre, opcion: it.opcion || '', personalizacion: it.personalizacion || '', vista: it.vista || '', ubicacion: it.ubicacion || [], imagenes: it.imagenes || (it.imagen ? [{ pieza: '', url: it.imagen }] : []) }))
        : itemsCargados(lineas, productName)
      // Chapitas agregadas a mano al pedido web (ver chapitaExtra.js): van al final, como una más.
      if (pedido?.items?.length) for (const s of lineas) if (s.extraItem) items.push({ cant: Number(s.qty) || 1, personalizacion: '', vista: '', ubicacion: [], imagenes: [], ...s.extraItem, extra: true })
      let destino = null
      if (pedido) destino = destinoPedido(pedido)
      else if (datosManual?.entrega) destino = destinoPedido({ cliente: datosManual })
      else {
        const txt = lineas.map((s) => s.destino).find(Boolean)
        if (txt) destino = { linea: txt, lugar: '', retira: /retir/i.test(txt) }
        else if (lineas.some((s) => s.channel === 'En persona')) destino = { linea: 'Entrega en persona', lugar: '', retira: true }
      }
      const notas = [...new Set(lineas.map((s) => s.notes).filter((n) => n && !/^Pedido web /.test(n)))]
      const despachada = lineas.every(estaDespachada)
      const handle = lineas.map((s) => s.clientHandle).find(Boolean)
      return {
        key: g.key,
        lineas,
        pedido,
        // Datos del destinatario: del pedido web, o de la venta a mano cuando ya están completos.
        cliente: pedido ? pedido.cliente || {} : datosManual && esPorCorreo(datosManual) && !faltanEnvio.length ? datosManual : null,
        faltanEnvio,
        date: s0.date,
        createdAt: s0.createdAt,
        nombre: c.nombre || lineas.map((s) => s.clientName).find(Boolean) || '',
        handle: handle ? normalizeHandle(handle) : '',
        celular: c.celular || lineas.map((s) => s.clientPhone).find(Boolean) || '',
        canal: s0.channel,
        pago: s0.payment,
        items,
        destino,
        notas,
        // Todas las notas, no solo la primera: pueden estar en líneas distintas y una tapaba a la otra (2026-12-16, la 3ª chapita de un pedido).
        nota: [...new Set(lineas.map((s) => (s.nota || '').trim()).filter(Boolean))].join('\n'),
        // Cómo nos conoció: lo cargado a mano en la venta manda; si no, lo que respondió en el checkout de la web.
        origen: lineas.map((s) => s.origen).find(Boolean) || pedido?.cliente?.comoNosConociste || '',
        rotulo: lineas.map((s) => s.rotulo).find(Boolean) || '',
        rotuloImpreso: lineas.map((s) => s.rotuloImpreso).find(Boolean) || '',
        // El seguimiento mostró que el paquete ya se movió: sale de «3 Rótulos».
        rotuloMovido: lineas.map((s) => s.rotuloMovido).find(Boolean) || '',
        rotuloOculto: lineas.some((s) => s.rotuloOculto),
        // Rótulo adelantado: se pidió antes de despachar (mientras la chapita todavía se está haciendo).
        rotuloPedido: lineas.map((s) => s.rotuloPedido).find(Boolean) || '',
        // Imágenes ya preparadas para el láser (las sube Santino, las baja Renzo). Van en la primera línea.
        grabados: lineas.flatMap((s) => s.grabados || []),
        rotuloDeOtro: lineas.some((s) => s.rotuloDeOtro),
        // Se confirmó a mano («Sí, es de …») que el rótulo es de este cliente aunque no aparezca su nombre.
        rotuloConfirmado: lineas.some((s) => s.rotuloConfirmado),
        // A dónde va el rótulo, si no es la sucursal que eligió el cliente.
        rotuloOtraSucursal: lineas.map((s) => s.rotuloOtraSucursal).find(Boolean) || '',
        seguimientoOculto: lineas.some((s) => s.seguimientoOculto),
        seguimiento: lineas.map((s) => s.seguimiento).find(Boolean) || '',
        seguimientoFacil: lineas.map((s) => s.seguimientoFacil).find(Boolean) || '',
        avisadoSeguimiento: lineas.map((s) => s.avisadoSeguimiento).find(Boolean) || '',
        avisadoMail: lineas.map((s) => s.avisadoMail).find(Boolean) || '',
        avisadoWa: lineas.map((s) => s.avisadoWa).find(Boolean) || '',
        avisadoRetiro: lineas.map((s) => s.avisadoRetiro).find(Boolean) || '',
        retiradoEl: lineas.map((s) => s.retiradoEl).find(Boolean) || '',
        // Día y hora en que pasa a retirar (lo arreglan por chat y se pone en el Calendario).
        retiroFecha: lineas.map((s) => s.retiroFecha).find(Boolean) || '',
        retiroHora: lineas.map((s) => s.retiroHora).find(Boolean) || '',
        recordadoRetiro: lineas.map((s) => s.recordadoRetiro).find(Boolean) || '',
        etiquetaRetiro: lineas.map((s) => s.etiquetaRetiro).find(Boolean) || '',
        etiquetaOculta: lineas.some((s) => s.etiquetaOculta),
        pedidoFotoAt: lineas.map((s) => s.pedidoFotoAt).find(Boolean) || '',
        fotoRecibidaAt: lineas.map((s) => s.fotoRecibidaAt).find(Boolean) || '',
        entregada: lineas.every((s) => s.status === 'Entregado'),
        entregadoEl: lineas.map((s) => s.entregadoAt).find(Boolean) || '',
        // Problema del envío del que ya se ocuparon (5 Llegaron): vuelve a aparecer si pasa algo nuevo.
        problemaVisto: lineas.map((s) => s.problemaVisto).find(Boolean) || '',
        // Se rehízo (5 Llegaron → Rehacer pedido): tiene que verse en 1 Pendientes aunque sea de otro período.
        rehechos: lineas.map((s) => s.rehechos).find((r) => r?.length) || [],
        rehechoEl: lineas.map((s) => s.rehechoAt).find(Boolean) || '',
        email: c.email || '',
        total: sumSales(lineas),
        envio: envioDe(pedido, lineas),
        entrega: tipoEntrega(pedido ? pedido.cliente : datosManual, destino),
        despachada,
        // Trabajo terminado (grabado y armado) pero todavía no salió: paso intermedio antes de Despachado.
        terminadoEl: lineas.map((s) => s.terminadoAt).find(Boolean) || '',
        despachadaEl: despachada ? lineas.map((s) => s.despachadoAt).filter(Boolean).sort().pop() : '',
      }
    })
    .sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')))
}

// Lo que pagó por el envío: del pedido web ("$ 4.500 (Zona · a sucursal)" → "$ 4.500"); si no, lo cargado en la venta.
function envioDe(pedido, lineas) {
  if (pedido) {
    if (pedido.canal === 'mercadolibre' || pedido.cliente?.entrega === 'mercadolibre') return 'Envío por ML'
    if (pedido.cliente?.entrega === 'retiro') return ''
    if (pedido.envioACotizar) return 'Envío a cotizar'
    const t = String(pedido.envio || '').split(' (')[0].trim()
    if (!t) return ''
    return /gratis/i.test(t) ? 'Envío gratis' : `Envío ${t}`
  }
  const envio = lineas.reduce((a, s) => a + (Number(s.shipping) || 0), 0)
  return envio > 0 ? `Envío ${fmtARS(envio)}` : ''
}

function tipoEntrega(cliente, destino) {
  if (destino?.ml) return 'ml'
  if (destino?.retira) return 'retiro'
  if (!cliente?.entrega) return ''
  return cliente.entrega === 'sucursal' ? 'sucursal' : 'domicilio'
}
