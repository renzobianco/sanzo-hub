import { RecorridoLinea } from '../components/RecorridoCliente.jsx'
import { recorridoDe } from '../lib/recorrido.js'
import { armarCompras, etapaDe } from '../lib/compras.js'
import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader, Modal, ConfirmDialog, EmptyState, Field, MoneyInput, Segmented } from '../components/ui/Primitives.jsx'
import { IconPlus, IconEdit, IconTrash, IconSearch, IconAlert, IconX, IconCheck, IconShip, IconChevronDown, IconPin, IconPrinter } from '../components/ui/Icons.jsx'
import { CHANNELS, PAYMENT_METHODS, SALE_STATUSES } from '../data/defaults.js'
import { fmtARS, fmtDate, fmtNum, todayISO, addDays, toISO, parseISO } from '../utils/format.js'
import { saleTotal, inRange, countPurchases, packagingPerLine } from '../utils/calc.js'
import { desgloseCompra } from '../lib/rentabilidad.js'
import { usePublicidadPorCompra } from '../lib/publicidadVenta.js'
import { rubrosDe, useRubro } from '../lib/rubro.js'
import MarcaMixta from '../components/MarcaMixta.jsx'
import { BUSCAR_VENTAS_KEY, coincide } from '../components/Buscador.jsx'
import ItemPedido, { piezaDeItem, formaDeItem, FORMAS } from '../components/ItemPedido.jsx'
import GrabadoListo from '../components/GrabadoListo.jsx'
import Rotulos, { queLleva, envioDe as envioRotulo, cargarRotulo, abrirRotulos, rotuloEnLista } from '../components/Rotulos.jsx'
import SubirRotulos from '../components/SubirRotulos.jsx'
import { CambiarPago, ChipCobro, cobroDe } from '../lib/cobro.jsx'
import Retiros from '../components/Retiros.jsx'
import EnvioManual from '../components/EnvioManual.jsx'
import { ENVIO_VACIO } from '../lib/envioManual.js'
import { destinoPedido } from '../lib/entrega.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { ORIGENES, origenDe } from '../lib/rinde.js'
import { useAvisosAutomaticos } from '../lib/avisosAuto.js'
import AvisarEnvios, { cuantosSinAvisar } from '../components/AvisarEnvios.jsx'
import AgregarChapita from '../components/AgregarChapita.jsx'
import RehacerPedido from '../components/RehacerPedido.jsx'
import { perdidaDe, esARehacer as aRehacer, faltaAnotarPerdida, ultimoRehecho } from '../lib/rehacer.js'
import Llegaron from '../components/Llegaron.jsx'
import { useEstadosEnvio, enViaje } from '../lib/estadosEnvio.js'
import { problemaDe } from '../lib/problemasEnvio.js'
import { COMBOS, PREFIJO_COMBO, comboDe, piezasCombo, lineasCombo } from '../data/combos.js'
import { nombreProducto } from '../lib/nombreProducto.js'

const emptyForm = (products) => ({
  date: todayISO(),
  productId: products.find((p) => p.isKit)?.id || products[0]?.id || '',
  qty: 1,
  unitPrice: '',
  channel: 'Instagram',
  payment: 'Transferencia',
  clientName: '',
  clientHandle: '',
  clientPhone: '',
  shipping: '',
  status: 'Pagado',
  destino: '',
  notes: '',
  envioDatos: null,
})

/** Buscando, cuántos pedidos de otros pasos se muestran enteros. */
const MAX_ENCONTRADAS = 30
const FILTROS_VACIOS = { q: '', payment: '', entrega: '', entregaTipo: '', rotuloEstado: '', from: '', to: '' }

// Rango de fechas de cada atajo (desde, hasta) en formato AAAA-MM-DD.
function rangoPeriodo(periodo) {
  const hoy = todayISO()
  const mes = hoy.slice(0, 7)
  if (periodo === '7d') return [addDays(hoy, -6), hoy]
  if (periodo === 'mes') return [`${mes}-01`, hoy]
  if (periodo === 'mesAnt') {
    const d = parseISO(`${mes}-01`)
    d.setDate(0) // último día del mes anterior
    const fin = toISO(d)
    return [`${fin.slice(0, 7)}-01`, fin]
  }
  return [null, null]
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

// "Hoy", "Ayer", "Lunes 28 de noviembre" (con el año si no es este).
function tituloDia(iso) {
  const hoy = todayISO()
  if (iso === hoy) return 'Hoy'
  if (iso === addDays(hoy, -1)) return 'Ayer'
  const d = parseISO(iso)
  if (!d) return 'Sin fecha'
  const t = `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}${iso.slice(0, 4) !== hoy.slice(0, 4) ? ` de ${iso.slice(0, 4)}` : ''}`
  return t.charAt(0).toUpperCase() + t.slice(1)
}

const diasDesde = (iso) => {
  const d = parseISO(iso)
  return d ? Math.round((parseISO(todayISO()) - d) / 86400000) : 0
}

function haceDias(iso) {
  const d = parseISO(iso)
  if (!d) return ''
  const n = Math.round((parseISO(todayISO()) - d) / 86400000)
  if (n <= 1) return ''
  return `hace ${n} días`
}

const horaDe = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false }) + ' h' : '')

// Junta las líneas cargadas en "compras": un pedido web es una compra; si no, la misma persona el mismo día
// (misma regla que el conteo de ventas: un combo = 1, 1 por persona por día).
const haceDiasFacil = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)

// Tabla para pegar en Fácil Uno (Tu tienda → Importar → pegar → «Leer pegado»): una fila por pedido, separada por tabs.
const COLUMNAS_FACIL = ['Nombre', 'Teléfono', 'Email', 'DNI', 'Calle', 'Número', 'Piso/Depto', 'Código postal', 'Localidad', 'Provincia', 'Entrega', 'Producto', 'Cantidad', 'Precio', 'Pedido', 'Sucursal', 'Dirección sucursal']
function filaFacil(g) {
  const c = g.cliente || {}
  const limpio = (v) => String(v ?? '').replace(/[\t\n\r]+/g, ' ').trim()
  const productos = g.items.map((it) => `${it.cant > 1 ? `${it.cant}x ` : ''}${it.nombre}${it.opcion ? ` (${it.opcion})` : ''}`).join(' + ')
  return [
    c.nombre || g.nombre,
    c.celular,
    c.email,
    c.dni,
    c.calle,
    c.altura,
    c.entrega === 'sucursal' ? '' : c.pisoDepto,
    c.codigoPostal && String(c.codigoPostal).toUpperCase(),
    c.localidad,
    c.provincia,
    c.entrega === 'sucursal' ? 'Sucursal' : 'Domicilio',
    productos,
    // Fácil Uno calcula el total como precio × cantidad: va 1 con el total del pedido (el detalle está en Producto).
    1,
    Math.round(g.total),
    g.pedido?.numero || '',
    // La que eligió en el mapa de la web. Sin esto Fácil Uno ponía la más cercana a su CP, que podía ser otra (2026-12-15).
    c.entrega === 'sucursal' ? c.sucursalNombre : '',
    c.entrega === 'sucursal' ? c.sucursalDireccion : '',
  ].map(limpio)
}
const URL_FACIL = 'https://www.facil.uno/dashboard/tienda'
function abrirFacil() {
  window.open(URL_FACIL, '_blank', 'noopener')
}
// Copia al toque (sin esperar): si se abre Fácil Uno antes de que termine el copiado asíncrono, la pestaña
// nueva le saca el foco, el copiado falla y queda en el portapapeles lo de antes (p. ej. «Copiar todo»,
// un dato por renglón, que Fácil Uno leía como 8 ventas). Santino, 2026-12-13.
function copiarYa(texto) {
  const area = document.createElement('textarea')
  area.value = texto
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  area.remove()
  return ok
}
function PasosFacil() {
  return (
    <div className="pasos-facil">
      Ya está copiado. En Fácil Uno: <b>Tu tienda → Importar</b> → pegá con <b>Ctrl+V</b> → <b>Leer pegado</b> → <b>Confirmar importación</b> → <b>Despachar</b>.
    </div>
  )
}
function tablaFacil(compras) {
  return [COLUMNAS_FACIL, ...compras.map(filaFacil)].map((f) => f.join('\t')).join('\n')
}

export default function Ventas() {
  const { state, addSale, updateSale, removeSale, rehacerPedido, descontarPerdida, notify } = useApp()
  const { products, webOrders } = state
  const rubro = useRubro()
  const [modal, setModal] = useState(null) // null | 'new' | sale
  const [toDelete, setToDelete] = useState(null)
  const [restoreStock, setRestoreStock] = useState(true)
  const [sumandoChapita, setSumandoChapita] = useState(null) // pedido web al que se le agrega una chapita
  const [anotandoPerdida, setAnotandoPerdida] = useState(null) // venta (grupo) para rehacer a la que falta descontarle lo perdido
  const [cancelando, setCancelando] = useState(null) // venta (grupo) a cancelar entera
  // Si se llegó desde el buscador global (Ctrl+K), arranca filtrando por eso y en todo el historial.
  const [buscado] = useState(() => {
    const b = sessionStorage.getItem(BUSCAR_VENTAS_KEY) || ''
    sessionStorage.removeItem(BUSCAR_VENTAS_KEY)
    return b
  })
  const [periodo, setPeriodo] = useState(buscado ? 'todo' : '7d')
  // Lo mismo que muestra la lista de Rótulos: despachadas por correo que no se sacaron con la X (las impresas siguen hasta que las saques).
  // «3 Rótulos» junta TODOS los rótulos cargados sin imprimir (de cualquier día, despachados o no), para
  // poder imprimirlos juntos en un solo PDF cuando quieras, más los que falta subir.
  const enListaFacil = (g) => rotuloEnLista(g, haceDiasFacil(14))
  // Los que se tildaron para sacarles el rótulo.
  const [paraRotulo, setParaRotulo] = useState(() => new Set())
  const [despacho, setDespacho] = useState('') // '' | 'pendiente' | 'terminadas' | 'retiros' | 'listo' | 'seguimiento'
  const [filters, setFilters] = useState(() => (buscado ? { ...FILTROS_VACIOS, q: buscado } : FILTROS_VACIOS))
  const [masFiltros, setMasFiltros] = useState(false)
  const [abiertas, setAbiertas] = useState(() => new Set())
  const [marcarTodas, setMarcarTodas] = useState(false)
  const [forma, setForma] = useState('') // en 1 y 2: ver solo las chapitas de una forma

  const productName = (id) => nombreProducto(products, id, '—')
  // Cuánto nos queda de cada compra (idea de Escalafy): cobrado − material − packaging − comisión MP/ML.
  const ctxNeto = useMemo(() => ({ products, rate: state.settings.exchangeRate, pack: packagingPerLine(state.settings), settings: state.settings }), [products, state.settings])

  // Fechas a mano (Más filtros) pisan el atajo.
  const [desde, hasta] = filters.from || filters.to ? [filters.from || null, filters.to || null] : rangoPeriodo(periodo)

  // Los filtros de arriba (producto, canal, pago, búsqueda) para una línea de venta, sin mirar la fecha.
  const textoPedido = useMemo(() => new Map((webOrders || []).map((o) => [o.id, `${o.numero || ''} ${o.cliente?.nombre || ''} ${o.cliente?.celular || ''} ${o.cliente?.email || ''} ${o.cliente?.dni || ''} ${(o.items || []).map((it) => `${it.nombre || ''} ${it.opcion || ''}`).join(' ')}`])), [webOrders])
  const pasaFiltros = (s) => {
    const q = filters.q.trim()
    if (filters.payment && s.payment !== filters.payment) return false
    if (q) {
      const hay = `${s.clientName || ''} ${s.clientHandle || ''} ${s.clientPhone || ''} ${s.notes || ''} ${s.nota || ''} ${s.destino || ''} ${productName(s.productId)} ${s.payment || ''} ${textoPedido.get(s.webOrderId) || ''}`
      if (!coincide(hay, q)) return false
    }
    return true
  }
  const hayFiltros = !!(filters.q.trim() || filters.payment || filters.entrega || filters.entregaTipo || filters.rotuloEstado)

  // Todas las compras, de las dos marcas: para lo que corre solo (avisos, seguimiento) y para repartir los rótulos de un PDF.
  const deLasDos = useMemo(() => armarCompras(state.sales, webOrders || [], productName), [state.sales, webOrders, products])
  // Las de la marca elegida arriba del menú. Un pedido con cosas de las dos se ve entero en las dos: es un solo paquete.
  const todasCompras = useMemo(() => deLasDos.filter((g) => rubrosDe(g.lineas)[rubro]), [deLasDos, rubro])
  const sales = useMemo(() => todasCompras.flatMap((g) => g.lineas), [todasCompras])
  const delPeriodo = useMemo(() => sales.filter((s) => pasaFiltros(s) && inRange(s.date, desde, hasta)), [sales, filters, products, desde, hasta])

  const comprasPeriodo = useMemo(() => armarCompras(delPeriodo, webOrders || [], productName), [delPeriodo, webOrders, products])
  // Qué número de compra es para ese cliente (por celular, mail, @ o nombre): la 2ª en adelante se marca 🔁.
  const nroCompra = useMemo(() => {
    const quien = (g) => {
      const tel = String(g.celular || '').replace(/\D/g, '').slice(-8)
      if (tel.length === 8) return `t:${tel}`
      if (g.email) return `e:${g.email.toLowerCase()}`
      if (g.handle) return `h:${g.handle}`
      return g.nombre ? `n:${g.nombre.trim().toLowerCase()}` : ''
    }
    const vistas = new Map()
    const out = new Map()
    const orden = [...deLasDos].sort((a, b) => (a.date + (a.createdAt || '')).localeCompare(b.date + (b.createdAt || '')))
    for (const g of orden) {
      const k = quien(g)
      if (!k) continue
      const n = (vistas.get(k) || 0) + 1
      vistas.set(k, n)
      out.set(g.key, n)
    }
    return out
  }, [deLasDos])
  // Lo que nos queda de cada compra, también sin la publicidad promedio si vino por un anuncio.
  const publicidad = usePublicidadPorCompra(deLasDos, state.settings)
  const netoDe = (g) => {
    const n = desgloseCompra(g.lineas, g.pedido, ctxNeto)
    const ads = publicidad?.get(g.key) || 0
    const neto = n.neto - ads
    return { ...n, publicidad: ads, sinPublicidad: !publicidad, neto, margen: n.cobrado > 0 ? (neto / n.cobrado) * 100 : 0 }
  }
  const sinAvisar = cuantosSinAvisar(todasCompras)
  useAvisosAutomaticos(deLasDos, (g, patch) => updateSale(g.lineas[0].id, patch), notify)
  // Seguimiento del Correo: marca solas las que llegaron y junta los envíos con problemas (de cualquier fecha).
  const estadosEnvio = useEstadosEnvio(deLasDos, (llegaron) => {
    for (const { g, fecha } of llegaron) for (const s of g.lineas) updateSale(s.id, { status: 'Entregado', entregadoAt: fecha || todayISO() })
    const { g } = llegaron[0]
    notify(llegaron.length === 1 ? `El envío de ${g.nombre || 'un cliente'} ya llegó: quedó como Entregado` : `${llegaron.length} envíos ya llegaron: quedaron como Entregado`)
  })
  const viajando = todasCompras.filter(enViaje)
  const conProblema = viajando
    .map((g) => ({ g, p: problemaDe(estadosEnvio[g.seguimientoFacil], todayISO()) }))
    .filter(({ p }) => p)
    .sort((a, b) => Number(b.p.urgente) - Number(a.p.urgente) || (a.p.iso || '').localeCompare(b.p.iso || ''))
  const problemas = conProblema.filter(({ g, p }) => g.problemaVisto !== p.clave)
  const resueltos = conProblema.filter(({ g, p }) => g.problemaVisto === p.clave)
  // El circuito: 1 Pendientes (hacerlas) → 2 En proceso (hechas: juntar varias y cargarlas en Fácil Uno) → 3 Rótulos
  // → 4 Avisar al cliente → Llegaron. Las que retiran hacen 1 → 2 igual que las demás, y de ahí a Listo p/ retirar (4 Avisar → Retiros): no llevan Fácil Uno.
  const enProceso = (g) => !g.despachada && !g.terminadoEl
  const terminada = (g) => !g.despachada && !!g.terminadoEl
  // Ya llegaron: marcadas Entregado (o retiradas en persona). En camino: despachadas que todavía no.
  const llegó = (g) => g.lineas.every((s) => s.status === 'Entregado') && (!g.destino?.retira || g.retiradoEl || (g.despachadaEl || '') < '2026-12-02')
  // Retiros: los que retiran en persona y todavía no lo retiraron (de cualquier fecha), para imprimir sus etiquetas juntas.
  const enRetiro = (g) => !!g.destino?.retira && !llegó(g)
  const retiros = todasCompras.filter(enRetiro)
  // Estado de entrega (Más filtros): dónde está cada una en el camino a llegar al cliente.
  // Para rehacer (aRehacer, en lib/rehacer.js): sale de acá cuando se despacha de nuevo. Renzo, 2026-12-16.
  const coincideEntrega = (g) => {
    if (filters.entrega) {
      if (filters.entrega === 'porHacer' && g.despachada) return false
      if (filters.entrega === 'retirar' && !enRetiro(g)) return false
      if (filters.entrega === 'camino' && !(g.despachada && !g.destino?.retira && !llegó(g))) return false
      if (filters.entrega === 'llegado' && !(g.despachada && llegó(g))) return false
      if (filters.entrega === 'entregado' && !(g.despachada && llegó(g) && !g.destino?.retira)) return false
      if (filters.entrega === 'retirado' && !(g.despachada && llegó(g) && g.destino?.retira)) return false
      if (filters.entrega === 'rehacer' && !aRehacer(g)) return false
    }
    // Filtros de 3 Rótulos (Más filtros, solo en ese paso): a domicilio o a sucursal, y si ya tiene el PDF del rótulo o todavía falta. Renzo, 2026-12-13.
    if (filters.entregaTipo && g.entrega !== filters.entregaTipo) return false
    if (filters.rotuloEstado === 'cargado' && !g.rotulo) return false
    if (filters.rotuloEstado === 'falta' && g.rotulo) return false
    return true
  }
  // Retiros, 3 Rótulos y 4 Avisar miran todas las compras (no el período), pero sí respetan los filtros de arriba: pago, búsqueda y entrega.
  const todasFiltradas = hayFiltros ? todasCompras.filter((g) => g.lineas.some(pasaFiltros) && coincideEntrega(g)) : todasCompras
  // Pedidos rehechos (5 Llegaron → Rehacer pedido) que son de antes del período elegido: igual tienen que verse en 1 y 2.
  const enPeriodo = new Set(comprasPeriodo.map((g) => g.key))
  const rehechasFuera = todasFiltradas.filter((g) => g.rehechoEl && !g.despachada && !enPeriodo.has(g.key))
  const porHacer = rehechasFuera.length ? [...rehechasFuera, ...comprasPeriodo] : comprasPeriodo
  const compras = (
    despacho === 'retiros'
      ? retiros
      : filters.entrega === 'rehacer'
        // Los pedidos a rehacer suelen ser viejos: se buscan en todas las compras, no solo las del período.
        ? todasFiltradas.filter((g) => (despacho === 'pendiente' ? enProceso(g) : despacho === 'terminadas' ? terminada(g) : true))
      : despacho === 'pendiente' || despacho === 'terminadas'
        ? porHacer.filter(despacho === 'pendiente' ? enProceso : terminada)
        : comprasPeriodo.filter((g) => (despacho === 'listo' ? enListaFacil(g) : true))
  ).filter(coincideEntrega)
  const pendientes = porHacer.filter(enProceso)
  const terminadas = porHacer.filter(terminada)
  const llegaron = comprasPeriodo.filter((g) => g.despachada && llegó(g))
  const enCamino = comprasPeriodo.filter((g) => g.despachada && !g.destino?.retira && !llegó(g))
  // "Copiar en Fácil Uno": despachadas por correo que todavía están en la lista de rótulos (no se sacaron ni se imprimieron).
  const porCopiar = todasCompras.filter(enListaFacil)
  // Paso 3 cuenta las dos cosas para imprimir: rótulos de envío y etiquetas de retiro que faltan.
  const etiquetasFaltan = retiros.filter((g) => !g.etiquetaRetiro && !g.etiquetaOculta)
  const paraPaso3 = porCopiar.length + etiquetasFaltan.length
  // Los que se mandan por correo (pedidos web, sin los que retiran en persona).
  const paraFacil = compras.filter((g) => !g.despachada && g.cliente && !g.destino?.retira && !g.destino?.ml)
  const [copiadoFacil, setCopiadoFacil] = useState(false)
  const copiarFacil = async (lista = paraFacil) => {
    const texto = tablaFacil(lista)
    if (copiarYa(texto)) {
      setCopiadoFacil(true)
      setTimeout(() => setCopiadoFacil(false), 20000)
      return
    }
    try {
      await navigator.clipboard.writeText(texto)
      setCopiadoFacil(true)
      setTimeout(() => setCopiadoFacil(false), 20000)
    } catch {
      window.prompt('Copialo de acá:', texto)
    }
  }

  // Rótulos desde la lista, estén hechas o no las chapitas: no cambia en qué paso está cada pedido.
  const eligiendo = despacho === 'pendiente' || despacho === 'terminadas'
  const elegidas = paraFacil.filter((g) => paraRotulo.has(g.key))
  const listosSinImprimir = paraFacil.filter((g) => g.rotulo && !g.rotuloImpreso)
  // Sin nada tildado, el botón de imprimir toma todos los que ya están listos y no se imprimieron.
  const aImprimir = elegidas.length ? elegidas.filter((g) => g.rotulo) : listosSinImprimir
  // Los ya impresos nunca entran solos: solo si los tildás a mano, y el botón avisa que se reimprimen.
  const reimpresos = aImprimir.filter((g) => g.rotuloImpreso).length
  const sinRotulo = elegidas.filter((g) => !g.rotulo)
  const guardarEnPedido = (g, patch) => updateSale(g.lineas[0].id, patch)
  // Nota del pedido: queda en la primera línea de la compra (se ve en todos los pasos).
  const guardarNotaPedido = (g, texto) => {
    g.lineas.forEach((s, i) => updateSale(s.id, { nota: i === 0 ? texto : '' }))
    notify(texto ? 'Nota guardada' : 'Nota borrada')
  }
  const alternarRotulo = (key) =>
    setParaRotulo((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  const imprimirElegidos = async () => {
    if (await abrirRotulos(aImprimir, { marcar: true, onCambio: guardarEnPedido, notify })) setParaRotulo(new Set())
  }
  // Pedidos a los que se les puede poner un rótulo: los que van por correo y todavía no llegaron.
  const paraAsignar = deLasDos.filter((g) => g.cliente && !g.destino?.retira && !g.destino?.ml && (!g.despachada || enListaFacil(g)))
  // En «En proceso», si hay pedidos tildados, «Ya salieron» marca solo esos.
  // Las que retiran no "salen": en ese paso se marcan listas de a una.
  const aDespachar = despacho !== 'terminadas' ? compras : elegidas.length ? elegidas : compras.filter((g) => !g.destino?.retira)
  const paraRetirar = despacho === 'terminadas' ? compras.filter((g) => g.destino?.retira).length : 0
  // Copia la tabla, abre Fácil Uno y deja esos pedidos en «3 Rótulos» esperando su PDF.
  const cargarEnFacil = (lista) => {
    copiarFacil(lista)
    abrirFacil()
    const hoy = todayISO()
    for (const g of lista) guardarEnPedido(g, { rotuloPedido: g.rotuloPedido || hoy, rotuloOculto: false })
    notify(`${lista.length === 1 ? 'Copiado 1 pedido' : `Copiados ${lista.length} pedidos`}. Pegalo en Fácil Uno, bajá el PDF y arrastralo acá.`)
  }
  const hacerRotulos = () => {
    cargarEnFacil(sinRotulo)
    setParaRotulo(new Set())
  }
  // 3 Rótulos, abajo: todos los pedidos web por correo que todavía no salieron, para cargarlos en Fácil Uno de a uno.
  const pedidosEnvio = paraAsignar
    .filter((g) => !g.despachada && !g.entregada && todasFiltradas.includes(g))
    .sort((a, b) => (a.date + (a.createdAt || '')).localeCompare(b.date + (b.createdAt || '')))
  // Los envíos por correo que todavía no tienen rótulo (hechos o no), para cargarlos desde 3 Rótulos.
  const sinRotuloEnvio = paraAsignar.filter((g) => !g.rotulo && !g.despachada && todasFiltradas.includes(g))

  // Agrupadas por día, para ver de un vistazo de cuándo es cada una.
  // Filtro por forma (1 Pendientes y 2 En proceso): las chapitas se graban por tanda de la misma forma.
  // Solo cambia lo que se ve: los botones de arriba (marcar, Fácil Uno, rótulos) siguen tomando todo el paso.
  const porForma = despacho === 'pendiente' || despacho === 'terminadas'
  const chapitasPorForma = {}
  if (porForma) {
    for (const g of compras) {
      for (const it of g.items) {
        const f = formaDeItem(it)
        if (f) chapitasPorForma[f] = (chapitasPorForma[f] || 0) + (Number(it.cant) || 1)
      }
    }
  }
  const formaActiva = chapitasPorForma[forma] ? forma : ''
  const porDia = useMemo(() => {
    const dias = []
    for (const g of formaActiva ? compras.filter((c) => c.items.some((it) => formaDeItem(it) === formaActiva)) : compras) {
      const last = dias[dias.length - 1]
      if (last && last.date === g.date) last.compras.push(g)
      else dias.push({ date: g.date, compras: [g] })
    }
    return dias
  }, [compras, formaActiva])

  const nCompras = countPurchases(delPeriodo)
  const hayFiltrosExtra = Object.values(filters).some(Boolean)
  const nombrePeriodo = filters.from || filters.to ? 'en esas fechas' : { '7d': 'en los últimos 7 días', mes: 'este mes', mesAnt: 'el mes anterior', todo: 'en total' }[periodo]

  // Etiquetas para la bolsa de los que retiran en persona (térmica de 48 mm): nombre, pedido, fecha, qué lleva y si falta cobrar.
  const retirosSinEtiqueta = pendientes.filter((g) => g.destino?.retira && !g.etiquetaRetiro && !g.etiquetaOculta)
  const [armandoEtiquetas, setArmandoEtiquetas] = useState(false)
  const imprimirEtiquetas = async (cuales) => {
    // La pestaña se abre antes de esperar el PDF, si no el navegador la bloquea.
    const ventana = window.open('', '_blank')
    setArmandoEtiquetas(true)
    try {
      const { pdfEtiquetasRetiro } = await import('../lib/etiquetaRetiro.js')
      const url = URL.createObjectURL(new Blob([await pdfEtiquetasRetiro(cuales)], { type: 'application/pdf' }))
      if (ventana) ventana.location.href = url
      else window.location.href = url
      const hoy = todayISO()
      for (const g of cuales) if (!g.etiquetaRetiro) updateSale(g.lineas[0].id, { etiquetaRetiro: hoy })
      notify(cuales.length === 1 ? `Etiqueta de ${cuales[0].nombre || 'retiro'} lista para imprimir` : `${cuales.length} etiquetas de retiro en un solo PDF`)
    } catch (e) {
      ventana?.close()
      notify('No se pudo armar la etiqueta: ' + e.message, 'error')
    }
    setArmandoEtiquetas(false)
  }

  // Son tres pasos: Pendiente → En proceso (el laburo está hecho, guarda terminadoAt) → Despachado (cuando sale de verdad)
  // o, si lo pasan a buscar, Listo para retirar.
  const setTerminada = (g, si) => {
    for (const s of g.lineas) updateSale(s.id, { terminadoAt: si ? todayISO() : '' })
    if (si) notify(g.destino?.retira ? 'Hecha: pasó a 2 En proceso. Cuando esté embolsada, tocá «Listo p/ retirar».' : 'Hecha: pasó a 2 En proceso. Cuando haya varias, las cargás en Fácil Uno.')
  }

  const setDespachada = (g, si) => {
    const hoy = todayISO()
    const status = si ? (g.destino?.retira ? 'Entregado' : 'Enviado') : 'Pagado'
    // Si salió con el rótulo ya cargado, ese rótulo se da por impreso. Va en el mismo guardado:
    // dos updateSale seguidos a la misma venta se pisan.
    const impreso = si && g.rotulo && !g.rotuloImpreso
    g.lineas.forEach((s, i) => updateSale(s.id, { status, despachadoAt: si ? hoy : '', ...(si ? {} : { retiradoEl: '', terminadoAt: '' }), ...(impreso && i === 0 ? { rotuloImpreso: hoy } : {}) }))
    if (si && g.destino?.retira) notify('Listo para retirar: pasó a 4 Avisar → Retiros para avisarle.')
    else if (si && g.pedido) notify(g.rotulo ? 'Enviado: pasó directo a 4 Avisar.' : 'Despachado: pasó a 3 Rótulos y a 4 Avisar.')
  }

  const onSave = (data, id) => {
    if (Array.isArray(data)) {
      // Un combo: una venta por pieza, todas de la misma compra (cuenta como 1 venta).
      for (const linea of data) addSale(linea)
      notify(`${data[0].combo} registrado como 1 venta. Stock descontado de cada pieza.`)
    } else if (id) {
      updateSale(id, data)
      // Los datos del envío son de toda la compra: se copian a sus otras líneas (un combo, o varias del mismo día).
      const compra = todasCompras.find((g) => g.lineas.some((s) => s.id === id))
      if (compra && !compra.pedido) for (const s of compra.lineas) if (s.id !== id) updateSale(s.id, { envioDatos: data.envioDatos, ...(data.envioDatos ? { destino: data.destino } : {}) })
      notify('Venta actualizada')
    } else {
      addSale(data)
      notify('Venta registrada. Stock descontado.')
    }
    setModal(null)
  }

  const toggleAbierta = (key) =>
    setAbiertas((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const tarjeta = (g) => (
    <Compra
      key={g.key}
      g={nroCompra.get(g.key) > 1 ? { ...g, compraN: nroCompra.get(g.key) } : g}
      abierta={abiertas.has(g.key)}
      onToggle={() => toggleAbierta(g.key)}
      onDespachar={(si) => setDespachada(g, si)}
      onTerminar={(si) => setTerminada(g, si)}
      onSeguimiento={(patch) => updateSale(g.lineas[0].id, patch)}
      onOrigen={(v) => {
        g.lineas.forEach((s) => updateSale(s.id, { origen: v }))
        notify('Guardado cómo nos conoció')
      }}
      onNota={(texto) => guardarNotaPedido(g, texto)}
      onEdit={(s) => setModal(s)}
      onDelete={(s) => {
        setRestoreStock(true)
        setToDelete(s)
      }}
      onCancelarTodo={() => setCancelando(g)}
      onPerdida={() => setAnotandoPerdida(g)}
      onSumarChapita={g.pedido?.items?.length ? () => setSumandoChapita(g) : null}
      productName={productName}
      neto={netoDe(g)}
      verEnvio={despacho === 'pendiente' || despacho === 'terminadas'}
      forma={formaActiva}
      onEtiqueta={g.destino?.retira ? () => imprimirEtiquetas([g]) : null}
      rotulo={
        eligiendo && paraFacil.some((x) => x.key === g.key)
          ? {
              elegido: paraRotulo.has(g.key),
              alternar: () => alternarRotulo(g.key),
              subir: (file) => cargarRotulo(g, file, guardarEnPedido, notify),
              ver: () => abrirRotulos([g], { marcar: false, notify }),
            }
          : null
      }
    />
  )

  // Buscando a alguien, el pedido aparece entero (qué pidió) esté en el paso que esté: también enviado, entregado o de otra fecha. Santino, 2026-12-23.
  const conDetalle = !['listo', 'seguimiento', 'llegaron'].includes(despacho)
  const yaSeVen = new Set(conDetalle ? compras.map((g) => g.key) : [])
  const encontradas = filters.q.trim().length > 1 ? todasFiltradas.filter((g) => !yaSeVen.has(g.key)) : []
  const verEncontradas = encontradas.length > 0 && (
    <div className="ventas-dias ventas-encontradas">
      <div className="ventas-dia">
        <span className="ventas-dia-titulo">{conDetalle && compras.length ? 'También en otros pasos o fechas' : 'Qué pidió'}</span>
        <span className="muted small">{encontradas.length > MAX_ENCONTRADAS ? `las ${MAX_ENCONTRADAS} más nuevas de ${fmtNum(encontradas.length)}` : `${fmtNum(encontradas.length)} ${encontradas.length === 1 ? 'pedido' : 'pedidos'}`} con “{filters.q.trim()}”</span>
      </div>
      {encontradas.slice(0, MAX_ENCONTRADAS).map((g) => (
        <div key={g.key}>
          <div className="ventas-encontrada-dia">
            <b>{etapaDe(g)}</b> · comprado el {fmtDate(g.date)}
          </div>
          {tarjeta(g)}
        </div>
      ))}
    </div>
  )

  return (
    <div>
      <PageHeader
        eyebrow={rubro === 'grabados' ? 'Sanzo Grabados' : 'Ventas'}
        title="Ventas"
        subtitle={rubro === 'grabados' ? 'Los pedidos de Grabados que ya están pagos: qué grabar, a dónde va y si ya salió.' : 'Cada compra con su fecha, qué pidió, a dónde va y si ya salió. Las ventas que cargás descuentan el stock solas.'}
      >
        {/* Las piezas de Grabados no están en la lista de productos: por ahora entran solo por la web. */}
        {rubro === 'pets' && (
          <button className="btn btn-primary" onClick={() => setModal('new')}>
            <IconPlus /> Nueva venta
          </button>
        )}
      </PageHeader>

      <div className="ventas-periodo mb-16">
        <Segmented
          value={filters.from || filters.to ? '' : periodo}
          onChange={(v) => {
            setPeriodo(v)
            setFilters((f) => ({ ...f, from: '', to: '' }))
          }}
          options={[
            { value: '7d', label: 'Últimos 7 días' },
            { value: 'mes', label: 'Este mes' },
            { value: 'mesAnt', label: 'Mes anterior' },
            { value: 'todo', label: 'Todo' },
          ]}
        />
        <span className="muted small">{desde || hasta ? `${desde ? fmtDate(desde) : '…'} al ${hasta ? fmtDate(hasta) : 'hoy'}` : 'Desde la primera venta'}</span>
      </div>

      {/* En qué anda cada venta del período: cuántas hay, por despachar, en camino, para avisar y ya entregadas. */}
      <div className="grid grid-6 mb-16 ventas-stats">
        <Stat label="Ventas" value={fmtNum(nCompras)} sub={nombrePeriodo} onClick={() => setDespacho('')} />
        <Stat paso={1} label="Pendientes" value={fmtNum(pendientes.length)} sub={pendientes.length ? 'Por hacer' : 'Todo hecho'} tone={pendientes.length ? 'warn' : 'pos'} onClick={() => setDespacho('pendiente')} />
        <Stat paso={2} label="En proceso" value={fmtNum(terminadas.length)} sub={terminadas.length ? 'Hechas, por salir' : 'Ninguna esperando'} tone={terminadas.length ? 'warn' : ''} onClick={() => setDespacho('terminadas')} />
        <Stat paso={3} label="Rótulos" value={fmtNum(paraPaso3)} sub={paraPaso3 ? [porCopiar.length && `${porCopiar.length} de envío`, etiquetasFaltan.length && `${etiquetasFaltan.length} de retiro`].filter(Boolean).join(' · ') : 'Nada pendiente'} tone={paraPaso3 ? 'warn' : ''} onClick={() => setDespacho('listo')} />
        <Stat paso={4} label="Avisar" value={fmtNum(sinAvisar)} sub={sinAvisar ? 'Sin avisar al cliente' : 'Todos avisados'} tone={sinAvisar ? 'warn' : 'pos'} onClick={() => setDespacho('seguimiento')} />
        <Stat paso={5} label="Llegaron bien" value={fmtNum(llegaron.length)} sub={problemas.length ? <b className="stat-ojo">⚠ {problemas.length} con problemas</b> : 'Entregadas o retiradas'} tone={llegaron.length ? 'pos' : ''} onClick={() => setDespacho('llegaron')} />
      </div>

      <div className="card">
        <div className="toolbar">
          <Segmented
            value={despacho}
            onChange={setDespacho}
            options={[
              { value: 'pendiente', label: <Paso n={1}>Pendientes{pendientes.length ? ` (${pendientes.length})` : ''}</Paso> },
              { value: 'terminadas', label: <Paso n={2}>En proceso{terminadas.length ? ` (${terminadas.length})` : ''}</Paso> },
              { value: 'listo', label: <Paso n={3}>Rótulos{paraPaso3 ? ` (${paraPaso3})` : ''}</Paso> },
              { value: 'seguimiento', label: <Paso n={4}>Avisar{sinAvisar ? ` (${sinAvisar})` : ''}</Paso> },
              { value: 'llegaron', label: <Paso n={5}>Llegaron{problemas.length ? ` (⚠ ${problemas.length})` : ''}</Paso> },
              { value: '', label: 'Todas' },
            ]}
          />
          <div className="search">
            <IconSearch />
            <input className="input" placeholder="Buscar cliente, @usuario, dirección…" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
          </div>
          <button className={`btn btn-ghost btn-sm ${masFiltros ? 'active' : ''}`} onClick={() => setMasFiltros((x) => !x)}>
            Más filtros <IconChevronDown style={{ transform: masFiltros ? 'rotate(180deg)' : 'none' }} />
          </button>
          {hayFiltrosExtra && (
            <button className="btn btn-ghost btn-sm" onClick={() => setFilters(FILTROS_VACIOS)}>
              <IconX /> Limpiar
            </button>
          )}
        </div>
        {masFiltros && despacho === 'listo' && (
          <div className="toolbar">
            {/* 3 Rótulos tiene sus propios filtros, útiles para ese paso (Renzo, 2026-12-13). */}
            <select className="select" value={filters.entregaTipo} onChange={(e) => setFilters({ ...filters, entregaTipo: e.target.value })}>
              <option value="">A domicilio y a sucursal</option>
              <option value="domicilio">A domicilio</option>
              <option value="sucursal">A sucursal</option>
            </select>
            <select className="select" value={filters.rotuloEstado} onChange={(e) => setFilters({ ...filters, rotuloEstado: e.target.value })}>
              <option value="">Rótulo: todos</option>
              <option value="cargado">Rótulo ya cargado</option>
              <option value="falta">Rótulo: falta cargar</option>
            </select>
          </div>
        )}
        {masFiltros && despacho !== 'listo' && (
          <div className="toolbar">
            {/* Solo pago y entrega: producto y canal se sacaron para que sea más simple (Santino, 2026-12-12). */}
            <select className="select" value={filters.payment} onChange={(e) => setFilters({ ...filters, payment: e.target.value })}>
              <option value="">Todos los medios de pago</option>
              {PAYMENT_METHODS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select className="select" value={filters.entrega} onChange={(e) => setFilters({ ...filters, entrega: e.target.value })}>
              <option value="">Cualquier estado</option>
              <option value="porHacer">Pendientes o en proceso</option>
              <option value="retirar">Falta retirar</option>
              <option value="camino">En camino (envío)</option>
              <option value="entregado">Entregado (envío)</option>
              <option value="retirado">Retirado en persona</option>
              <option value="rehacer">🔁 Rehacer</option>
            </select>
          </div>
        )}

        {despacho === 'pendiente' && compras.length > 0 && (
          <div className="banner ventas-banner">
            <IconShip />
            <span style={{ flex: 1 }}>
              {fmtNum(compras.length)} {compras.length === 1 ? 'venta' : 'ventas'} por hacer {nombrePeriodo}. Cuando termines una, tocá <b>Pendiente</b> y pasa a <b>2 En proceso</b>. Si son viejas y ya salieron, marcalas todas como despachadas.
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => setMarcarTodas(true)}>
              <IconCheck /> Marcar todas como despachadas
            </button>
            {retirosSinEtiqueta.length > 0 && (
              <button className="btn btn-sm" disabled={armandoEtiquetas} onClick={() => imprimirEtiquetas(retirosSinEtiqueta)} title="Una etiqueta por bolsa, para la térmica: nombre, pedido, fecha de compra, qué lleva y si falta cobrar">
                <IconPrinter /> {armandoEtiquetas ? 'Armando…' : `Etiquetas de retiro (${retirosSinEtiqueta.length})`}
              </button>
            )}
          </div>
        )}

        {despacho === 'terminadas' && compras.length > 0 && (
          <div className="banner ventas-banner">
            <IconShip />
            <span style={{ flex: 1 }}>
              {fmtNum(compras.length)} {compras.length === 1 ? 'hecha esperando' : 'hechas esperando'} salir. {aDespachar.length > 0 && <><b>①</b> Copialas y cargalas en Fácil Uno. <b>②</b> Cuando ya las despachaste, marcalas todas juntas y pasan a Avisar.</>}
              {paraRetirar > 0 && <> <b>🤝 {paraRetirar === 1 ? '1 la pasan' : `${paraRetirar} las pasan`} a buscar:</b> tocá «Listo p/ retirar» en cada una para avisarle al cliente.</>}
            </span>
            {paraFacil.some((g) => !g.rotulo) && (
              <button className="btn btn-sm" onClick={() => { copiarFacil(paraFacil.filter((g) => !g.rotulo)); abrirFacil() }}>
                {copiadoFacil ? <><IconCheck /> Copiado: pegalo en Fácil Uno</> : `Copiar ${paraFacil.filter((g) => !g.rotulo).length} y abrir Fácil Uno`}
              </button>
            )}
            {aDespachar.length > 0 && (
              <button className="btn btn-primary btn-sm" onClick={() => setMarcarTodas(true)}>
                <IconCheck /> Ya salieron: marcar {elegidas.length ? `${elegidas.length === 1 ? 'la tildada' : `las ${elegidas.length} tildadas`}` : `${fmtNum(aDespachar.length)} ${aDespachar.length === 1 ? 'despachada' : 'despachadas'}`}
              </button>
            )}
          </div>
        )}

        {eligiendo && paraFacil.length > 0 && (
          <div className="banner ventas-banner">
            <IconPrinter />
            <span style={{ flex: 1 }}>
              <b>📦 Rótulos de envío:</b> {fmtNum(paraFacil.filter((g) => g.rotulo).length)} de {fmtNum(paraFacil.length)} ya están hechos. Subí los PDF de Fácil Uno, todos juntos, y te muestro de quién es cada uno.
              {(porCopiar.some((g) => g.rotulo) || etiquetasFaltan.length > 0) && (
                <>
                  {' '}
                  Para imprimir juntos los rótulos que fuiste cargando (y, aparte, las etiquetas de retiro), andá a{' '}
                  <button type="button" className="venta-rotulo-link" onClick={() => setDespacho('listo')}>
                    3 Rótulos
                  </button>
                  .
                </>
              )}
            </span>
            <SubirRotulos compras={paraAsignar} onCambio={guardarEnPedido} onListo={(keys) => setParaRotulo(new Set(keys))} />
            {sinRotulo.length > 0 && (
              <button className="btn btn-sm" onClick={hacerRotulos}>
                Cargar {sinRotulo.length} en Fácil Uno
              </button>
            )}
            {aImprimir.length > 0 && (
              <button className="btn btn-primary btn-sm" onClick={imprimirElegidos}>
                <IconPrinter /> Imprimir {aImprimir.length === 1 ? '1 rótulo' : `${aImprimir.length} rótulos`}
                {reimpresos > 0 && ` (${reimpresos === 1 ? '1 ya impreso, se reimprime' : `${reimpresos} ya impresos, se reimprimen`})`}
              </button>
            )}
          </div>
        )}

        {copiadoFacil && <PasosFacil />}

        {Object.keys(chapitasPorForma).length > 0 && (
          <div className="filtro-forma">
            <span className="muted small">Forma de chapita</span>
            {['', ...FORMAS].filter((f) => !f || chapitasPorForma[f]).map((f) => (
              <button key={f || 'todas'} type="button" className={`filtro-forma-chip ${formaActiva === f ? 'on' : ''}`} onClick={() => setForma(f)}>
                {f || 'Todas'}
                <b>{f ? chapitasPorForma[f] : Object.values(chapitasPorForma).reduce((a, n) => a + n, 0)}</b>
              </button>
            ))}
          </div>
        )}

        {!conDetalle && verEncontradas}
        {despacho === 'retiros' && <Retiros lista={todasFiltradas.filter(enRetiro)} onImprimir={imprimirEtiquetas} armando={armandoEtiquetas} onCambio={guardarEnPedido} />}
        {despacho === 'listo' && (
          // Todo desde 3 Rótulos (Santino, 2026-12-13): el cartel de rótulos de envío del paso 1, con copiar los que
          // faltan a Fácil Uno, subir todos los PDF de una (asigna cada nombre) e imprimir. Los retiros no van acá.
          <div className="banner ventas-banner">
            <IconPrinter />
            <span style={{ flex: 1 }}>
              <b>📦 Rótulos de envío:</b> {fmtNum(pedidosEnvio.filter((g) => g.rotulo).length)} de {fmtNum(pedidosEnvio.length)} ya están hechos.
              {sinRotuloEnvio.length > 0 ? ' Copiá los que faltan a Fácil Uno, bajá los PDF y subilos todos de una: se asigna solo cada nombre.' : ' Subí los PDF de Fácil Uno, todos juntos, y te muestro de quién es cada uno.'}
            </span>
            {sinRotuloEnvio.length > 0 && (
              <button className="btn btn-sm" onClick={() => cargarEnFacil(sinRotuloEnvio)}>
                {copiadoFacil ? <><IconCheck /> Copiado: pegalo en Fácil Uno</> : `Copiar ${sinRotuloEnvio.length} ${sinRotuloEnvio.length === 1 ? 'pendiente' : 'pendientes'} a Fácil Uno`}
              </button>
            )}
            <SubirRotulos compras={paraAsignar} onCambio={guardarEnPedido} />
          </div>
        )}
        {despacho === 'listo' && <Rotulos compras={todasFiltradas} onCambio={(g, patch) => updateSale(g.lineas[0].id, patch)} />}
        {/* Arriba lo que se imprime (rótulos y, aparte y en otro PDF, las etiquetas de retiro, que se pueden minimizar); abajo los pedidos para Fácil Uno. Santino, 2026-12-13. */}
        {despacho === 'listo' && <Retiros lista={todasFiltradas.filter(enRetiro)} onImprimir={imprimirEtiquetas} armando={armandoEtiquetas} onCambio={guardarEnPedido} />}
        {despacho === 'listo' && <PedidosFacil lista={pedidosEnvio} onCopiarFaltan={cargarEnFacil} />}
        {despacho === 'seguimiento' && (
          <AvisarEnvios
            compras={todasFiltradas}
            estados={estadosEnvio}
            onCambio={(g, patch) => updateSale(g.lineas[0].id, patch)}
            onNota={guardarNotaPedido}
          />
        )}

        {despacho === 'llegaron' && (
          <Llegaron
            problemas={problemas.filter(({ g }) => todasFiltradas.includes(g))}
            resueltos={resueltos.filter(({ g }) => todasFiltradas.includes(g))}
            llegaron={llegaron}
            sinRespuesta={viajando.filter((g) => estadosEnvio[g.seguimientoFacil]?.error).length}
            nombrePeriodo={nombrePeriodo}
            onCambio={guardarEnPedido}
            onRehacer={rehacerPedido}
            perdidaDe={(g) => perdidaDe(g, desgloseCompra(g.lineas, g.pedido, ctxNeto))}
          />
        )}

        {/* En 3 Rótulos alcanza con la lista de rótulos (nombre, qué pidió, envío y total): sin el detalle de cada venta. Santino, 2026-12-13. */}
        {despacho === 'seguimiento' || despacho === 'listo' || despacho === 'llegaron' ? null : sales.length === 0 && rubro === 'grabados' ? (
          <EmptyState title="Todavía no hay ventas de Grabados" text="Cuando alguien compre un termo, un mate o una tabla en la web y pague, aparece acá solo." />
        ) : sales.length === 0 ? (
          <EmptyState title="Todavía no hay ventas" text="Cuando llegue el lote y hagas la primera venta, cargala acá. El stock se descuenta solo." action={() => setModal('new')} actionLabel="Cargar la primera venta" />
        ) : compras.length === 0 && encontradas.length ? null : compras.length === 0 ? (
          <EmptyState
            compact
            title={despacho === 'pendiente' ? 'Nada por hacer' : despacho === 'terminadas' ? 'Nada en proceso' : despacho === 'retiros' ? 'Nadie por retirar' : 'No hay ventas acá'}
            text={despacho === 'pendiente' ? `Todo lo vendido ${nombrePeriodo} ya está hecho.` : despacho === 'terminadas' ? 'En 1 Pendientes, tocá el botón de cada venta cuando la termines.' : despacho === 'retiros' ? 'No hay pedidos para retirar en persona.' : 'Probá con otro período o limpiá los filtros.'}
          />
        ) : (
          <div className="ventas-dias">
            {porDia.map((d) => (
              <section key={d.date}>
                <div className="ventas-dia">
                  <span className="ventas-dia-titulo">{tituloDia(d.date)}</span>
                  <span className="muted small">
                    {fmtDate(d.date)}
                    {haceDias(d.date) && ` · ${haceDias(d.date)}`} · {fmtNum(d.compras.length)} {d.compras.length === 1 ? 'venta' : 'ventas'} · {fmtARS(d.compras.reduce((a, g) => a + g.total, 0))}
                  </span>
                </div>
                {d.compras.map(tarjeta)}
              </section>
            ))}
          </div>
        )}
        {conDetalle && verEncontradas}
      </div>

      {modal && <SaleForm key={modal === 'new' ? 'new' : modal.id} sale={modal === 'new' ? null : modal} products={products} onClose={() => setModal(null)} onSave={onSave} />}

      <ConfirmDialog
        open={marcarTodas}
        onClose={() => setMarcarTodas(false)}
        onConfirm={() => {
          for (const g of aDespachar) setDespachada(g, true)
          setParaRotulo(new Set())
          notify(`${fmtNum(aDespachar.length)} ${aDespachar.length === 1 ? 'venta marcada como despachada' : 'ventas marcadas como despachadas'}`)
        }}
        title={`¿Marcar ${fmtNum(aDespachar.length)} ${aDespachar.length === 1 ? 'venta como despachada' : 'ventas como despachadas'}?`}
        message="Quedan como Enviado (o Entregado si retiraban en persona). Si alguna no salió, después la desmarcás de a una."
        confirmLabel="Sí, ya salieron"
        danger={false}
      />

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => {
          removeSale(toDelete.id, { restoreStock })
          notify('Venta borrada')
        }}
        title="¿Borrar esta venta?"
        message={toDelete ? `${fmtNum(toDelete.qty)} × ${productName(toDelete.productId)} del ${fmtDate(toDelete.date)} por ${fmtARS(saleTotal(toDelete))}.` : ''}
      >
        <label className="checkbox" style={{ marginBottom: 6 }}>
          <input type="checkbox" checked={restoreStock} onChange={(e) => setRestoreStock(e.target.checked)} />
          Devolver las unidades al stock
        </label>
      </ConfirmDialog>

      {sumandoChapita && (
        <AgregarChapita
          g={sumandoChapita}
          onClose={() => setSumandoChapita(null)}
          onGuardar={(venta) => {
            addSale(venta)
            notify('Chapita agregada al pedido. Se descontó del stock.')
          }}
        />
      )}

      {anotandoPerdida && (
        <RehacerPedido
          soloPerdida
          g={anotandoPerdida}
          sugerida={perdidaDe(anotandoPerdida, desgloseCompra(anotandoPerdida.lineas, anotandoPerdida.pedido, ctxNeto))}
          onClose={() => setAnotandoPerdida(null)}
          onConfirm={(perdida) => descontarPerdida(anotandoPerdida, perdida)}
        />
      )}

      <ConfirmDialog
        open={!!cancelando}
        onClose={() => setCancelando(null)}
        onConfirm={() => {
          for (const s of cancelando.lineas) removeSale(s.id, { restoreStock: true })
          notify(
            `Pedido cancelado: se borraron sus ${cancelando.lineas.length} ventas y volvió el stock.${
              cancelando.pedido ? ' La plata no se devuelve sola: hacelo en Mercado Pago o por transferencia.' : ''
            }`,
          )
        }}
        title={`¿Cancelar todo el pedido de ${cancelando?.nombre || 'este cliente'}?`}
        message={cancelando ? `Se borran sus ${fmtNum(cancelando.lineas.length)} ventas (${fmtARS(cancelando.total)}) y vuelve el stock de cada una. Para cancelar solo una parte, usá el tacho de esa línea en vez de esto.` : ''}
      />
    </div>
  )
}

/** Una compra: quién, qué pidió, a dónde va, cuánto y si ya salió. Abajo, las líneas cargadas para editar o borrar. */
// A domicilio / a sucursal / retira / Mercado Libre, para pintarlo de un color distinto.
const ENTREGAS = {
  domicilio: '🏠 Domicilio',
  sucursal: '📮 Sucursal',
  retiro: '🤝 Retira',
  ml: '🟡 Mercado Libre',
}
function Compra({ g, abierta, onToggle, onDespachar, onTerminar, onOrigen, onNota, onSeguimiento, onEdit, onDelete, onCancelarTodo, onPerdida, onSumarChapita, productName, neto, verEnvio, onEtiqueta, rotulo, forma = '' }) {
  const [editandoNota, setEditandoNota] = useState(false)
  const [textoNota, setTextoNota] = useState('')
  const recorrido = g.pedido ? recorridoDe(g.pedido) : null
  const abrirNota = () => {
    setTextoNota(g.nota)
    setEditandoNota(true)
  }
  const guardarNota = () => {
    const t = textoNota.trim()
    if (t !== g.nota) onNota(t)
    setEditandoNota(false)
  }
  const wa = linkWhatsapp(g.celular)
  const contacto = [g.handle && `@${g.handle}`, g.celular].filter(Boolean).join(' · ')
  // Una etiqueta por pieza (numerada si hay dos iguales) para poner el cartel de "subir imagen lista para
  // grabar" debajo de cada chapita del pedido, no todas juntas al final.
  const piezasBase = g.items.map(piezaDeItem)
  const piezas = piezasBase.map((p, i) => (piezasBase.indexOf(p) === i ? p : `${p} (${i + 1})`))
  // Imágenes que quedaron sin pieza asignada (subidas antes de este cambio, o de un pedido cargado a mano
  // sin ítems propios): se muestran aparte, al final, para no perderlas.
  const huerfanos = g.grabados.filter((x) => !piezas.includes(x.pieza))
  return (
    <div className={`venta ${g.despachada ? 'listo' : ''}`}>
      {/* Lo que el cliente escribió en la web, siempre a la vista (Santino, 2026-12-13: no lo vio). */}
      {g.pedido?.cliente?.notas && (
        <div className="pedido-comentario">
          <b>💬 Comentario del cliente:</b>
          {g.pedido.cliente.notas}
        </div>
      )}
      <div className="venta-quien">
        <div className="cell-title">
          {g.nombre || (g.handle ? `@${g.handle}` : <span className="muted">Sin nombre</span>)}
          {g.compraN > 1 && (
            <span className="recompra" title={`Ya nos había comprado antes (${g.compraN - 1} ${g.compraN === 2 ? 'vez' : 'veces'})`}>
              🔁 {g.compraN}ª compra
            </span>
          )}
        </div>
        {g.nombre && contacto && <div className="cell-sub">{contacto}</div>}
        <div className="cell-sub">
          {g.canal}
          {g.pedido?.numero ? ` · ${g.pedido.numero}` : ''}
          {g.pedido && g.createdAt ? ` · ${horaDe(g.createdAt)}` : ''}
        </div>
        <select
          className={`origen-select ${g.origen ? 'on' : ''}`}
          style={g.origen && origenDe(g.origen) ? { '--origen': origenDe(g.origen).color } : undefined}
          value={g.origen}
          onChange={(e) => onOrigen(e.target.value)}
          title="Cómo nos conoció (lo eligió en la web o lo cargaste vos). Lo usa el semáforo de Ads para saber qué ventas trajeron los anuncios."
        >
          <option value="">Nos conoció por…</option>
          {ORIGENES.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.emoji} {o.texto}
            </option>
          ))}
        </select>
      </div>

      <div className="venta-que">
        <MarcaMixta rubros={rubrosDe(g.lineas)} />
        {g.items.map((it, i) => (forma && formaDeItem(it) !== forma ? null : (
          <ItemPedido
            key={i}
            {...it}
            pieza={piezas[i]}
            grabados={g.grabados.filter((x) => x.pieza === piezas[i])}
            quien={g.nombre}
            pedido={g.pedido?.numero}
            onCambioGrabados={(nuevos) => onSeguimiento({ grabados: [...g.grabados.filter((x) => x.pieza !== piezas[i]), ...nuevos] })}
          />
        )))}
        {/* Con el filtro de forma puesto se esconde el resto: se avisa, para no dar el pedido por hecho antes de tiempo. */}
        {forma && g.items.some((it) => formaDeItem(it) !== forma) && (
          <div className="filtro-forma-resto">
            ⚠ Este pedido además lleva: {g.items.filter((it) => formaDeItem(it) !== forma).map((it) => `${it.cant > 1 ? `${it.cant}× ` : ''}${formaDeItem(it) ? `chapita ${formaDeItem(it).toLowerCase()}` : it.nombre}`).join(', ')}
          </div>
        )}
        {huerfanos.length > 0 && (
          <GrabadoListo
            grabados={huerfanos}
            quien={g.nombre}
            pedido={g.pedido?.numero}
            onCambio={(grabados) => onSeguimiento({ grabados: [...g.grabados.filter((x) => piezas.includes(x.pieza)), ...grabados] })}
          />
        )}
        {g.notas.filter((n) => n !== g.pedido?.cliente?.notas).map((n, i) => (
          <div key={`n${i}`} className="cell-sub">
            “{n}”
          </div>
        ))}
      </div>

      {/* Precio y botones arriba; a dónde va, abajo de ese bloque (Santino, 2026-12-13). */}
      <div className="venta-lado">
      <div className="venta-total">
        <div className="strong">{fmtARS(g.total)}</div>
        {g.destino?.retira ? (
          // En 1 y 2 alcanza con el medio de pago, chico; el cartel de si tiene que pagar va en 4 Avisar (Santino, 2026-12-13).
          verEnvio ? (
            <div className="cell-sub"><CambiarPago g={g}><span>{cobroDe(g).falta ? (/Señó/.test(cobroDe(g).texto) ? 'Señado' : 'Efectivo al retirar') : cobroDe(g).medio || 'Sin medio de pago'}</span></CambiarPago></div>
          ) : (
            <div style={{ marginTop: 3 }}>
              <ChipCobro g={g} />
            </div>
          )
        ) : (
          <div className="cell-sub">{g.pago}</div>
        )}
        {(() => {
          // Alertas de la venta (idea de Escalafy): cosas que hacen que el número no sea real o que falte algo.
          const alertas = []
          if (neto?.sinCosto) alertas.push(['Producto sin costo cargado', 'La ganancia sale inflada: cargá el costo en Productos'])
          if (neto && neto.cobrado > 0 && neto.neto + neto.perdida + neto.publicidad < 0) alertas.push(['Vendida a pérdida', 'Lo cobrado no cubre material, packaging y comisión'])
          if (neto && neto.cobrado === 0) alertas.push(['Sin cobro', 'Total $0: ¿regalo o falta el precio?'])
          if (!g.destino && !g.despachada) alertas.push(['Sin dirección', 'No se sabe a dónde mandarla'])
          return alertas.map(([t, tip]) => (
            <div key={t} className="venta-alerta" title={tip}>⚠ {t}</div>
          ))
        })()}
        {abierta && neto && neto.cobrado > 0 && (
          <button type="button" className={`venta-neto ${neto.neto >= 0 ? 'pos' : 'neg'}`} onClick={onToggle} title="Lo que nos queda: cobrado − material − packaging − comisión − lo perdido si se rehízo − publicidad promedio si vino por anuncio. Tocá para ver el detalle.">
            Nos queda {fmtARS(neto.neto)} · {Math.round(neto.margen)}%
          </button>
        )}
        {faltaAnotarPerdida(g) ? (
          <button type="button" className="btn btn-sm" style={{ marginTop: 6 }} onClick={onPerdida} title="Hay que rehacerlo y todavía no se descontó de la ganancia lo que se perdió la primera vez">
            🔁 Descontar lo perdido
          </button>
        ) : (
          ultimoRehecho(g) && (
            <div className="venta-alerta" title="Envío, material y packaging de la primera vez. Está en Gastos, en Pedidos rehechos.">
              🔁 Perdido {fmtARS(g.rehechos.reduce((a, r) => a + (Number(r.perdida) || 0), 0))}
            </div>
          )
        )}
        {g.envio && (
          <div className={`venta-envio ${g.envio === 'Envío gratis' ? 'gratis' : ''}`} title="Lo que pagó por el envío">
            🚚 {g.envio}
          </div>
        )}
      </div>

      <div className="venta-acciones">
        {!g.despachada && g.terminadoEl ? (
          <div className="despacho-par">
            <button className="despacho terminado" onClick={() => onDespachar(true)} title={`Hecha el ${fmtDate(g.terminadoEl)}. ${g.destino?.retira ? 'Tocá cuando esté lista para que la pasen a buscar.' : 'Tocá cuando ya salió.'}`}>
              <IconShip /> {g.destino?.retira ? 'Listo p/ retirar' : g.rotulo ? 'Ya lo envié' : 'Despachar'}
            </button>
            {g.rotulo && <span className="listo-enviar">✓ Listo para enviar</span>}
            <button type="button" className="despacho-volver" onClick={() => onTerminar(false)} title="Si la marcaste sin querer">
              ↩ volver a Pendientes
            </button>
          </div>
        ) : (
        <button
          className={`despacho ${g.despachada ? 'si' : 'no'}`}
          onClick={() => (g.despachada ? onDespachar(false) : onTerminar(true))}
          title={g.despachada ? 'Tocá para volver a Pendientes' : 'Tocá cuando el trabajo está terminado: pasa a 2 En proceso'}
        >
          {g.despachada ? (
            <>
              <IconCheck /> {g.destino?.retira ? (g.retiradoEl || (g.despachadaEl || '') < '2026-12-02' ? 'Entregado' : 'Listo p/ retirar') : 'Despachado'}
              {g.despachadaEl && <span className="despacho-fecha">{fmtDate(g.despachadaEl).slice(0, 5)}</span>}
            </>
          ) : (
            <>
              <IconShip /> Pendiente
            </>
          )}
        </button>
        )}
        {/* Sin despachar hace más de 2 días: en rojo para que no se olvide. */}
        {!g.despachada && diasDesde(g.date) > 2 && (
          <div className="atrasada" title="Hace más de 2 días que entró y todavía no salió">
            ⏰ Hace {diasDesde(g.date)} días
          </div>
        )}
        <div className="venta-iconos">
        {wa && (
          <a className="btn btn-icon wa-venta" href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp" title={`Escribirle por WhatsApp (${g.celular})`}>
            <IconWhatsapp />
          </a>
        )}
        {onEtiqueta && (
          <button
            className={`btn btn-icon ${g.etiquetaRetiro ? 'etiqueta-hecha' : ''}`}
            onClick={onEtiqueta}
            aria-label="Etiqueta de retiro"
            title={g.etiquetaRetiro ? `Etiqueta de retiro impresa el ${fmtDate(g.etiquetaRetiro).slice(0, 5)} (tocá para imprimirla de nuevo)` : 'Imprimir la etiqueta para la bolsa (térmica): nombre, pedido, fecha, qué lleva y si falta cobrar'}
          >
            <IconPrinter />
          </button>
        )}
        <button className={`btn btn-icon ${g.nota ? 'con-nota' : ''}`} onClick={abrirNota} aria-label="Nota" title={g.nota ? 'Editar la nota' : 'Agregar una nota (un error, algo a revisar…)'}>
          <IconNota />
        </button>
        {g.lineas.length > 1 && (
          <button className="btn btn-icon danger" onClick={onCancelarTodo} aria-label="Cancelar todo el pedido" title={`Cancelar las ${g.lineas.length} líneas de este pedido juntas (para cancelar solo una, usá el tacho de esa línea)`}>
            <IconX />
          </button>
        )}
        <button className="btn btn-icon" onClick={onToggle} aria-label="Ver lo cargado" title="Ver lo cargado (editar o borrar)">
          <IconChevronDown style={{ transform: abierta ? 'rotate(180deg)' : 'none' }} />
        </button>
        </div>
      </div>

      <div className="venta-donde">
        {g.destino ? (
          <>
            <IconPin className="venta-pin" />
            <div>
              {g.entrega && <span className={`entrega-tag ${g.entrega}`}>{ENTREGAS[g.entrega]}</span>}
              <div>{g.destino.linea || '—'}</div>
              {g.destino.lugar && <div className="cell-sub">{g.destino.lugar}</div>}
            </div>
          </>
        ) : (
          <span className="muted small">Sin dirección cargada</span>
        )}
      </div>
      {(onEtiqueta || rotulo) && (
        <div className="venta-papeles">
          {/* Los que retiran no llevan rótulo del Correo: llevan nuestra etiqueta de retiro (otra cosa, otro PDF). */}
          {onEtiqueta && (
            <div className="venta-rotulo-fila">
              <button type="button" className={`venta-rotulo etiqueta ${g.etiquetaRetiro ? 'impreso' : ''}`} onClick={onEtiqueta} title={g.etiquetaRetiro ? 'Ya se imprimió. Tocá para imprimirla de nuevo.' : 'Imprimir la etiqueta para la bolsa'}>
                {g.etiquetaRetiro ? `🛍 Etiqueta de retiro impresa el ${fmtDate(g.etiquetaRetiro).slice(0, 5)}` : '🛍 Etiqueta de retiro: sin imprimir'}
              </button>
            </div>
          )}
          {rotulo && (
            <div className="venta-rotulo-fila">
              {/* Ya impreso: cartel verde bien visible, para no volver a imprimirlo por error. */}
              <label className={`venta-rotulo ${g.rotulo ? 'hecho' : ''} ${g.rotulo && g.rotuloImpreso ? 'impreso' : ''} ${rotulo.elegido ? 'on' : ''}`} title={g.rotuloImpreso ? 'Ya se imprimió. Si lo tildás, se vuelve a imprimir.' : undefined}>
                <input type="checkbox" className="rotulo-check" checked={rotulo.elegido} onChange={rotulo.alternar} />
                {g.rotulo ? (g.rotuloImpreso ? `🖨 Rótulo de envío impreso el ${fmtDate(g.rotuloImpreso).slice(0, 5)} · envío hecho` : '📦 Rótulo de envío listo ✓') : g.rotuloPedido ? '📦 Rótulo de envío: falta subir el PDF' : '📦 Sin rótulo de envío'}
              </label>
              {g.rotulo ? (
                <button type="button" className="venta-rotulo-link" onClick={rotulo.ver}>
                  Ver
                </button>
              ) : (
                <label className="venta-rotulo-link">
                  Subir PDF
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    hidden
                    onChange={(e) => {
                      if (e.target.files[0]) rotulo.subir(e.target.files[0])
                      e.target.value = ''
                    }}
                  />
                </label>
              )}
              {g.rotuloDeOtro && <span className="rotulo-de-otro">Parece de otra persona</span>}
            </div>
          )}
        </div>
      )}
      </div>

      {editandoNota ? (
        <div className="venta-nota editando">
          <textarea
            className="textarea"
            autoFocus
            rows={2}
            placeholder="Ej: le mandamos mal el color, hay que reenviar…"
            value={textoNota}
            onChange={(e) => setTextoNota(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                guardarNota()
              }
              if (e.key === 'Escape') setEditandoNota(false)
            }}
          />
          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-primary btn-sm" onClick={guardarNota}>Guardar nota</button>
            <button className="btn btn-sm" onClick={() => setEditandoNota(false)}>Cancelar</button>
            {g.nota && (
              <button className="btn btn-sm danger" onClick={() => { onNota(''); setEditandoNota(false) }}>Borrar</button>
            )}
          </div>
        </div>
      ) : (
        g.nota && (
          <button className="venta-nota" onClick={abrirNota} title="Tocá para editar">
            <IconNota /> <span>{g.nota}</span>
          </button>
        )
      )}

      {g.destino?.ml && (verEnvio || abierta) && !g.despachada && g.pedido?.ml?.link && (
        <a className="small" href={g.pedido.ml.link} target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>
          Ver la venta e imprimir la etiqueta en Mercado Libre
        </a>
      )}
      {/* Datos para el envío, cuánto nos queda, recorrido y líneas: solo al desplegar (Santino, 2026-12-13). */}
      {g.cliente && !g.destino?.retira && !g.destino?.ml && abierta && !g.despachada && <DatosEnvio g={g} />}
      {g.faltanEnvio.length > 0 && !g.despachada && <div className="small muted">📦 Para el envío falta: {g.faltanEnvio.join(', ')}. Desplegá y editá la venta para completarlo.</div>}

      {g.despachada && !g.destino?.retira && <Seguimiento g={g} onCambio={onSeguimiento} />}

      {abierta && neto && neto.cobrado > 0 && (
        <div className="venta-desglose">
          <div className="venta-desglose-titulo">Cuánto nos queda de esta venta</div>
          <div className="stat-line"><span className="muted">Cobrado (sin envío)</span><span className="v">{fmtARS(neto.cobrado)}</span></div>
          <div className="stat-line"><span className="muted">Material{neto.sinCosto ? ' (hay productos sin costo cargado)' : ''}</span><span className="v neg">− {fmtARS(neto.costo)}</span></div>
          <div className="stat-line"><span className="muted">Packaging</span><span className="v neg">{neto.packaging ? `− ${fmtARS(neto.packaging)}` : '—'}</span></div>
          <div className="stat-line"><span className="muted">{g.destino?.ml ? 'Comisión de Mercado Libre' : 'Comisión de Mercado Pago'}</span><span className="v neg">{neto.comision ? `− ${fmtARS(neto.comision)}` : g.pedido ? '— (transferencia)' : '— (venta a mano)'}</span></div>
          {neto.perdida > 0 && <div className="stat-line"><span className="muted">Perdido la primera vez (se rehízo)</span><span className="v neg">− {fmtARS(neto.perdida)}</span></div>}
          {neto.publicidad > 0 && <div className="stat-line" title="Lo gastado en anuncios en los 7 días hasta esta venta, dividido por las ventas de anuncio de esos días"><span className="muted">Publicidad (promedio por venta)</span><span className="v neg">− {fmtARS(neto.publicidad)}</span></div>}
          {neto.sinPublicidad && <div className="stat-line"><span className="muted">Publicidad</span><span className="v">sin datos de Meta por ahora</span></div>}
          <div className="stat-line venta-desglose-total"><span>Neto · margen {Math.round(neto.margen)}%</span><span className={`v ${neto.neto >= 0 ? 'pos' : 'neg'}`}>{fmtARS(neto.neto)}</span></div>
          {recorrido && (
            <div className="venta-recorrido">
              <div className="venta-desglose-titulo">Recorrido · {recorrido.n} {recorrido.n === 1 ? 'visita' : 'visitas'}{recorrido.dias ? ` en ${recorrido.dias} ${recorrido.dias === 1 ? 'día' : 'días'}` : ''}</div>
              <RecorridoLinea r={recorrido} />
            </div>
          )}
        </div>
      )}

      {abierta && (
        <div className="venta-lineas">
          {onSumarChapita && (
            <button type="button" className="btn btn-sm" style={{ justifySelf: 'start', alignSelf: 'flex-start' }} onClick={onSumarChapita} title="Una chapita que se arregló por chat o quedó afuera del pedido (ej. la 3ª del 3x2)">
              <IconPlus /> Agregar chapita
            </button>
          )}
          {g.lineas.map((s) => (
            <div key={s.id} className="venta-linea">
              <span>
                {fmtNum(s.qty)} × {productName(s.productId)} <span className="muted">· {fmtARS(s.unitPrice)} c/u{Number(s.shipping) > 0 ? ` + envío ${fmtARS(s.shipping)}` : ''} · {s.status}</span>
              </span>
              <span className="row" style={{ gap: 2 }}>
                <button className="btn btn-icon" onClick={() => onEdit(s)} aria-label="Editar">
                  <IconEdit />
                </button>
                <button className="btn btn-icon danger" onClick={() => onDelete(s)} aria-label="Borrar">
                  <IconTrash />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/** Despachado por correo: el código de seguimiento de Fácil Uno y el aviso al cliente por WhatsApp o mail. */
function Seguimiento({ g, onCambio }) {
  const [editando, setEditando] = useState(!g.seguimiento)
  const [codigo, setCodigo] = useState(g.seguimiento)
  const guardar = () => {
    const c = codigo.replace(/\s+/g, '').toUpperCase()
    if (c !== g.seguimiento) onCambio({ seguimiento: c, avisadoSeguimiento: '', avisadoMail: '', avisadoWa: '' })
    setEditando(false)
  }
  if (editando) {
    return (
      <div className="venta-seguimiento">
        <IconShip />
        <input
          className="input"
          placeholder="Código de seguimiento (lo da Fácil Uno al despachar)"
          value={codigo}
          onChange={(e) => setCodigo(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && guardar()}
        />
        <button className="btn btn-sm btn-primary" disabled={!codigo.trim()} onClick={guardar}>Guardar</button>
        {g.seguimiento && <button className="btn btn-sm" onClick={() => setEditando(false)}>Cancelar</button>}
      </div>
    )
  }
  return (
    <div className="venta-seguimiento">
      <IconShip />
      <span>
        Seguimiento <button className="venta-seguimiento-codigo" onClick={() => { setCodigo(g.seguimiento); setEditando(true) }} title="Cambiar el código">{g.seguimiento}</button>
      </span>
      <span className="muted small" style={{ flex: 1 }}>
        {g.avisadoSeguimiento ? <><IconCheck /> Avisado el {fmtDate(g.avisadoSeguimiento).slice(0, 5)}</> : 'Se avisa desde la pestaña Seguimiento'}
      </span>
    </div>
  )
}

function IconWhatsapp(props) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z" />
      <path d="M9 8.5c0 3.3 2.9 6.5 6.5 6.5l.9-1.6-2-1-.9.9c-1-.4-2.4-1.8-2.8-2.8l.9-.9-1-2L9 8.5z" />
    </svg>
  )
}

function IconNota(props) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4 4h16v11l-5 5H4z" />
      <path d="M15 20v-5h5" />
      <path d="M8 9h8M8 13h5" />
    </svg>
  )
}

/**
 * 3 Rótulos, abajo (Santino, 2026-12-13): los pedidos por correo que todavía no salieron, en tarjetas chicas para
 * cargarlos en Fácil Uno de a uno con las dos pantallas: quién, qué pidió (resumen), envío, total, si ya tiene
 * rótulo y los datos para copiar. Sin fotos de las chapitas ni cuánto nos queda.
 */
function PedidosFacil({ lista, onCopiarFaltan }) {
  if (!lista.length) return null
  return (
    <div className="pedidos-facil">
      <div className="pedidos-facil-titulo">
        <b>🚚 Pedidos para cargar en Fácil Uno</b>{' '}
        <span className="muted small">
          {lista.length === 1 ? '1 envío por Correo' : `${lista.length} envíos por Correo`} que todavía no salieron (sin retiros ni Mercado Libre). Copiá cada uno, revisalo en Fácil Uno y despachalo.
        </span>
        {lista.some((g) => !g.rotulo) && (
          <button className="btn btn-sm" style={{ marginLeft: 8 }} onClick={() => onCopiarFaltan(lista.filter((g) => !g.rotulo))}>
            Copiar los {lista.filter((g) => !g.rotulo).length} sin rótulo a Fácil Uno
          </button>
        )}
      </div>
      {lista.map((g) => {
        const c = g.cliente || {}
        const sucursal = g.entrega === 'sucursal'
        return (
          <div key={g.key} className={`pedido-facil ${g.entrega || ''} ${g.rotulo ? 'con-rotulo' : ''}`}>
            <div className="pedido-facil-cabeza">
              <div className="pedido-facil-quien">
                <div>
                  <b>{(g.nombre || '').trim() || 'Sin nombre'}</b>
                  {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
                  <span className={`pedido-facil-estado ${g.rotulo ? 'ok' : ''}`}>{g.rotulo ? '✓ Rótulo cargado' : 'Sin rótulo'}</span>
                </div>
                {g.rotulo && g.rotuloOtraSucursal && <span className="rotulo-de-otro">⚠ El rótulo va a otra sucursal: {g.rotuloOtraSucursal}</span>}
                <div className="muted small">{queLleva(g)}</div>
              </div>
              {/* Sucursal o domicilio, con su color; abajo, lo que hay que mirar para Fácil Uno. Santino, 2026-12-13. */}
              <div className="pedido-facil-donde">
                {g.entrega && <span className={`entrega-tag ${g.entrega}`}>{ENTREGAS[g.entrega]}</span>}
                {sucursal ? (
                  c.sucursalNombre ? (
                    // La eligió en el mapa: es esta. Lo que escribió aparte es una nota (suele ser la referencia de su casa).
                    <>
                      <div className="pedido-facil-clave">Eligió: <b>{c.sucursalNombre}</b></div>
                      <div className="small">{c.sucursalDireccion} · <b>fijate que Fácil Uno tenga esta</b></div>
                      {c.referencia && <div className="muted small">Nota del cliente: {c.referencia}</div>}
                    </>
                  ) : (
                    <div className="pedido-facil-clave">{c.referencia ? <>Prefiere: <b>{c.referencia}</b></> : 'No eligió sucursal: la más cercana a su casa'}</div>
                  )
                ) : (
                  <div className="pedido-facil-clave">{[c.calle, c.altura && !String(c.calle || '').includes(String(c.altura)) && c.altura, c.pisoDepto].filter(Boolean).join(' ') || g.destino?.linea || '—'}</div>
                )}
                <div className="small">
                  CP <b className="pedido-facil-cp">{c.codigoPostal ? String(c.codigoPostal).toUpperCase() : '—'}</b>
                  {[c.localidad, c.provincia].filter(Boolean).length > 0 && ` · ${[c.localidad, c.provincia].filter(Boolean).join(', ')}`}
                  {sucursal && c.calle && <span className="muted"> · su casa: {[c.calle, c.altura].filter(Boolean).join(' ')}</span>}
                </div>
              </div>
              <div className="pedido-facil-plata">
                <div><span className="muted small">Envío</span> <b>{envioRotulo(g) || '—'}</b></div>
                <div><span className="muted small">Total</span> <b>{fmtARS(g.total)}</b></div>
              </div>
            </div>
            <DatosEnvio g={g} />
          </div>
        )
      })}
    </div>
  )
}

/** Datos del destinatario listos para pasar a Fácil Uno (o a cualquier correo): cada uno se copia con un toque. */
function DatosEnvio({ g }) {
  const c = g.cliente
  const [copiado, setCopiado] = useState('')
  const sucursal = c.entrega === 'sucursal'
  const campos = [
    ['Nombre', c.nombre],
    ['DNI', c.dni],
    ['Celular', c.celular],
    ['Email', c.email],
    ['Entrega', sucursal ? 'Sucursal de Correo Argentino' : 'A domicilio'],
    ['Sucursal', sucursal && c.sucursalNombre],
    ['Dirección sucursal', sucursal && c.sucursalDireccion],
    ['Calle', !sucursal && c.calle],
    ['Altura', !sucursal && c.altura],
    ['Piso/Depto', !sucursal && c.pisoDepto],
    ['Código postal', c.codigoPostal && String(c.codigoPostal).toUpperCase()],
    ['Localidad', c.localidad],
    ['Provincia', c.provincia],
    [sucursal && c.sucursalNombre ? 'Nota del cliente' : 'Referencia', c.referencia],
  ].filter(([, v]) => v)
  const copiar = async (clave, texto) => {
    try {
      if (!copiarYa(String(texto))) await navigator.clipboard.writeText(String(texto))
      setCopiado(clave)
      setTimeout(() => setCopiado((x) => (x === clave ? '' : x)), clave === 'facil' ? 20000 : 1500)
    } catch {
      window.prompt('Copialo de acá:', String(texto))
    }
  }
  return (
    <div className="envio-datos">
      <div className="envio-datos-top">
        <span className="strong small">
          <IconShip /> Datos para el envío{g.pedido?.numero ? ` · ${g.pedido.numero}` : ''}
        </span>
        <span className="row" style={{ gap: 6 }}>
          {/* «Copiar todo» copia la tabla de Fácil Uno (Importar → pegar): Santino la usa así. 2026-12-13. */}
          <button className="btn btn-ghost btn-sm" onClick={() => copiar('todo', tablaFacil([g]))} title="Copia los datos en el formato de Fácil Uno (Importar → pegar tabla)">
            {copiado === 'todo' ? <><IconCheck /> Copiado</> : 'Copiar todo'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => { copiar('facil', tablaFacil([g])); abrirFacil() }}>
            {copiado === 'facil' ? <><IconCheck /> Copiado: pegalo en Fácil Uno</> : 'Copiar y abrir Fácil Uno'}
          </button>
        </span>
      </div>
      {copiado === 'facil' && <PasosFacil />}
      <div className="envio-campos">
        {campos.map(([k, v]) => (
          <button key={k} className={`envio-campo ${copiado === k ? 'ok' : ''}`} onClick={() => copiar(k, v)} title="Tocá para copiar">
            <span className="envio-campo-k">{copiado === k ? 'Copiado ✓' : k}</span>
            <span className="envio-campo-v">{v}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

// Los pasos del circuito, con un color que va de "falta" (naranja) a "listo" (verde).
const PASOS = { 1: '#e2763a', 2: '#e3a235', 3: '#bfae2f', 4: '#7fae45', 5: '#3d8f52' }
function Paso({ n, children }) {
  return (
    <span className="paso-tab">
      <span className="paso-num" style={{ background: PASOS[n] }}>{n}</span>
      {children}
    </span>
  )
}

function Stat({ label, value, sub, tone = '', onClick, paso }) {
  return (
    <div className={`card ${onClick ? 'hoverable' : ''} ${paso ? 'stat-paso' : ''}`} style={{ padding: '16px 18px', cursor: onClick ? 'pointer' : undefined, ...(paso ? { '--paso': PASOS[paso] } : {}) }} onClick={onClick}>
      <div className="kpi-label">{paso ? <Paso n={paso}>{label}</Paso> : label}</div>
      <div className={`kpi-value sm ${tone}`} style={{ marginTop: 6 }}>
        {value}
      </div>
      {sub && <div className="kpi-foot">{sub}</div>}
    </div>
  )
}

// El renglón «A dónde va» que corresponde a lo elegido (lo usa la búsqueda y la lista).
function textoDestino(e) {
  const d = destinoPedido({ cliente: e })
  return [d.linea, d.lugar].filter(Boolean).join(' · ')
}

function SaleForm({ sale, products, onClose, onSave }) {
  const [f, setF] = useState(() => (sale ? { ...emptyForm(products), ...sale } : { ...emptyForm(products), unitPrice: products.find((p) => p.isKit)?.priceARS || '' }))
  const [err, setErr] = useState('')
  const [envio, setEnvio] = useState(() => ({ ...ENVIO_VACIO, ...sale?.envioDatos }))
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const product = products.find((p) => p.id === f.productId)
  const combo = comboDe(f.productId)

  const onProduct = (id) => {
    const p = products.find((x) => x.id === id)
    const c = comboDe(id)
    setF((x) => ({ ...x, productId: id, unitPrice: !sale && (c?.precio || p?.priceARS) ? c?.precio || p.priceARS : x.unitPrice }))
  }

  // Un combo alcanza para tantos como permita la pieza que menos queda.
  const stockDe = (id) => Number(products.find((p) => p.id === id)?.stock) || 0
  const stockCombo = (c) => Math.min(...piezasCombo(c).map((x) => Math.floor(stockDe(x.productId) / x.porCombo)))
  const availableStock = combo ? stockCombo(combo) : (Number(product?.stock) || 0) + (sale && sale.productId === f.productId ? Number(sale.qty) || 0 : 0)
  const overStock = Number(f.qty) > availableStock
  const total = (Number(f.qty) || 0) * (Number(f.unitPrice) || 0) + (Number(f.shipping) || 0)

  const submit = (e) => {
    e.preventDefault()
    if (!f.productId) return setErr('Elegí un producto.')
    if (!f.date) return setErr('Cargá la fecha.')
    if (!(Number(f.qty) > 0)) return setErr('La cantidad tiene que ser mayor a cero.')
    if (Number(f.unitPrice) < 0 || f.unitPrice === '') return setErr('Cargá el precio unitario.')
    const data = {
      date: f.date,
      productId: f.productId,
      qty: Math.round(Number(f.qty)),
      unitPrice: Number(f.unitPrice),
      channel: f.channel,
      payment: f.payment,
      clientName: f.clientName.trim(),
      clientHandle: f.clientHandle.trim().replace(/^@/, ''),
      clientPhone: String(f.clientPhone || '').trim(),
      shipping: Number(f.shipping) || 0,
      status: f.status,
      // Si eligió cómo lo recibe, la dirección se arma sola; si no, queda lo escrito en «A dónde va».
      destino: envio.entrega ? textoDestino(envio) : String(f.destino || '').trim(),
      envioDatos: envio.entrega ? Object.fromEntries(Object.entries(envio).map(([k, v]) => [k, String(v || '').trim()])) : null,
      origen: f.origen || '',
      notes: f.notes.trim(),
    }
    if (combo) {
      const compraId = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
      const { productId: _p, qty: _q, unitPrice: _u, ...base } = data
      return onSave(lineasCombo(combo, { cant: data.qty, precio: data.unitPrice, products, compraId, base }))
    }
    onSave(data, sale?.id)
  }

  return (
    <Modal open onClose={onClose} title={sale ? 'Editar venta' : 'Nueva venta'} subtitle={sale ? 'Si cambiás cantidad o producto, el stock se reajusta solo.' : 'Se descuenta del stock al guardar.'}>
      <form onSubmit={submit}>
        <div className="form-grid">
          <Field label="Fecha">
            <input className="input" type="date" value={f.date} onChange={(e) => set('date', e.target.value)} required />
          </Field>
          <Field label="Producto">
            <select className="select" value={f.productId} onChange={(e) => onProduct(e.target.value)}>
              <optgroup label="Productos">
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · stock {fmtNum(p.stock)}
                  </option>
                ))}
              </optgroup>
              {/* Combos solo al cargar una venta nueva: después cada pieza se edita por separado. */}
              {!sale && (
                <optgroup label="Combos (cuentan como 1 venta)">
                  {COMBOS.map((c) => (
                    <option key={c.id} value={PREFIJO_COMBO + c.id}>
                      {c.nombre} · alcanza para {fmtNum(Math.max(0, stockCombo(c)))}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </Field>
          <Field label="Cantidad" hint={product || combo ? `Disponible: ${fmtNum(Math.max(0, availableStock))}` : ''}>
            <input className={`input ${overStock ? 'error' : ''}`} type="number" min="1" step="1" value={f.qty} onChange={(e) => set('qty', e.target.value)} />
          </Field>
          <Field label={combo ? 'Precio del combo (ARS)' : 'Precio unitario (ARS)'} hint={combo ? `Se reparte entre ${combo.incluye.length === 2 ? 'las 2 piezas' : `las ${combo.incluye.length} piezas`}` : ''}>
            <MoneyInput value={f.unitPrice} onChange={(e) => set('unitPrice', e.target.value)} placeholder="0,00" />
          </Field>
          <Field label="Canal de venta">
            <select className="select" value={f.channel} onChange={(e) => set('channel', e.target.value)}>
              {CHANNELS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Método de pago">
            <select className="select" value={f.payment} onChange={(e) => set('payment', e.target.value)}>
              {PAYMENT_METHODS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="Cliente (opcional)">
            <input className="input" placeholder="Nombre" value={f.clientName} onChange={(e) => set('clientName', e.target.value)} />
          </Field>
          <Field label="@usuario de la red (opcional)">
            <input className="input" placeholder="@usuario" value={f.clientHandle} onChange={(e) => set('clientHandle', e.target.value)} />
          </Field>
          <Field label="Celular / WhatsApp (opcional)">
            <input className="input" inputMode="tel" placeholder="11 2345 6789" value={f.clientPhone || ''} onChange={(e) => set('clientPhone', e.target.value)} />
          </Field>
          <Field label="Costo de envío (ARS)" hint="Lo que se le cobra al cliente por el envío">
            <MoneyInput value={f.shipping} onChange={(e) => set('shipping', e.target.value)} placeholder="0,00" />
          </Field>
          <Field label="Estado">
            <select className="select" value={f.status} onChange={(e) => set('status', e.target.value)}>
              {SALE_STATUSES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
          <Field label="¿Cómo nos conoció?" hint="Para saber qué ventas trajeron los anuncios">
            <select className="select" value={f.origen || ''} onChange={(e) => set('origen', e.target.value)}>
              <option value="">No sé</option>
              {ORIGENES.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.texto}
                </option>
              ))}
            </select>
          </Field>
          {!sale?.webOrderId && <EnvioManual datos={envio} nombre={f.clientName} celular={f.clientPhone} envio={f.shipping} onChange={setEnvio} onEnvio={(v) => set('shipping', v)} />}
          {!envio.entrega && (
            <Field label="A dónde va" full hint="Dirección y localidad, o “Retira en persona”">
              <input className="input" placeholder="Ej.: Av. Corrientes 1234, CABA" value={f.destino} onChange={(e) => set('destino', e.target.value)} />
            </Field>
          )}
          <Field label="Notas" full>
            <textarea className="textarea" placeholder="Color, talle, lo que sea útil…" value={f.notes} onChange={(e) => set('notes', e.target.value)} />
          </Field>
        </div>

        {overStock && (
          <div className="banner warn" style={{ marginTop: 16, marginBottom: 0 }}>
            <IconAlert /> Estás vendiendo más unidades de las que hay en stock ({fmtNum(availableStock)}). Podés guardar igual (por ejemplo, mientras llega el reestock): el stock queda en negativo y se descuenta solo cuando cargues la mercadería nueva.
          </div>
        )}
        {err && <div className="form-error" style={{ marginTop: 14 }}>{err}</div>}

        <div className="form-actions" style={{ alignItems: 'center' }}>
          <span className="muted small" style={{ marginRight: 'auto' }}>
            Total: <strong className="strong" style={{ color: 'var(--ink)' }}>{fmtARS(total)}</strong>
          </span>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary">
            {sale ? 'Guardar cambios' : 'Registrar venta'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
