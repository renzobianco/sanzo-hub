// ¿Algún envío necesita que hagamos algo? (Santino, 2026-12-13: "si no lo pudieron entregar o lo rechazaron, que lo veamos").
// El estado general de Fácil Uno tapa los problemas: un envío que fue y encontró la casa cerrada sigue diciendo
// "En camino". Por eso se mira el recorrido completo (movimientos, el más nuevo primero).
// Ojo: "INTENTO DE ENTREGA" aparece en el lugar también cuando se entregó bien, así que no sirve como señal.

const plano = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** "11/12/26 · 13:40 · INTENTO DE ENTREGA · CDD VICENTE LOPEZ" → { iso: '2026-12-11', lugar: 'CDD VICENTE LOPEZ' } */
export function leerFecha(fecha) {
  const p = String(fecha || '').split(' · ')
  const m = p[0]?.match(/^(\d{2})\/(\d{2})\/(\d{2})$/)
  const lugar = p.slice(2).filter((x) => !/^intento de entrega$/i.test(x)).join(' · ')
  return { iso: m ? `20${m[3]}-${m[2]}-${m[1]}` : '', lugar }
}

const DEVUELTO = /devol|devuel|remitente|retorno|plazo vencido|no retirad|caduc/
const RECHAZADO = /rechaz|rehus/
const PERDIDO = /extrav|siniestr|robo|robad|perdid|averia|danad|dano/
const DIRECCION = /direccion|domicilio (insuf|inexist|incorr|incomp|desc|err)|desconocid|se mudo|faltan? datos/
const VISITA = /cerrado|ausente|visita|no entregad|no responde|no se pudo|sin entregar|fallid/
const OK = { test: (t) => /^entregad|^entrega en sucursal/.test(t) && !DEVUELTO.test(t) }
const ESTADOS_CONOCIDOS = /entregad|retirar|sucursal|camino|transito|viaj|prepar/

/** ¿Llegó de verdad? "No entregado" también contiene "entregado": no alcanza con buscar esa palabra. */
export function llegoBien(info) {
  if (!/^entregad/.test(plano(info?.estado))) return false
  return !DEVUELTO.test(plano(info.evento))
}

const DIAS_QUIETO = 5
const DIAS_SIN_INGRESAR = 3
const DIAS_EN_SUCURSAL = 3
const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000)
const dias = (n) => `${n} ${n === 1 ? 'día' : 'días'}`

/**
 * null si viene bien. Si no: { tipo, urgente, titulo, hacer, evento, iso, lugar, clave, mensaje(nombre, numero) }.
 * `clave` cambia cuando pasa algo nuevo: lo marcado como resuelto vuelve a aparecer si hay otra novedad.
 */
export function problemaDe(info, hoy) {
  if (!info?.estado || llegoBien(info)) return null
  const movs = (info.movimientos?.length ? info.movimientos : [{ evento: info.evento, fecha: info.fecha }]).map((m) => ({ ...m, t: plano(m.evento), ...leerFecha(m.fecha) }))
  const ultimo = movs[0]
  const armar = (tipo, m, extra) => ({ tipo, urgente: true, evento: m.evento, iso: m.iso, lugar: m.lugar, clave: `${tipo}|${m.iso}`, ...extra })
  const buscar = (re) => movs.find((m) => re.test(m.t) && !OK.test(m.t))

  const dev = buscar(DEVUELTO)
  if (dev) return armar('devuelto', dev, { titulo: 'Vuelve a nosotros', hacer: 'Arreglá con el cliente cómo se lo volvés a mandar.', texto: 'el correo nos está devolviendo tu pedido porque no se pudo entregar. ¿Nos confirmás tu dirección y cómo preferís recibirlo?' })
  const rech = buscar(RECHAZADO)
  if (rech) return armar('rechazado', rech, { titulo: 'Lo rechazaron', hacer: 'Escribile para saber qué pasó.', texto: 'el correo nos avisó que tu pedido figura como rechazado. ¿Pasó algo? Contanos y lo resolvemos.' })
  const perd = buscar(PERDIDO)
  if (perd) return armar('perdido', perd, { titulo: 'Se perdió o se dañó', hacer: 'Reclamale al Correo con el código y avisale al cliente.', texto: 'el correo nos informó un problema con tu paquete. Ya lo estamos viendo y te contamos cómo seguimos.' })

  const enSucursal = /sucursal/.test(ultimo.t) || /retirar/.test(plano(info.estado))
  const dir = buscar(DIRECCION)
  const visita = buscar(VISITA)
  const quieto = ultimo.iso ? diasEntre(ultimo.iso, hoy) : 0

  if (enSucursal) {
    const aDomicilio = /domicilio/.test(plano(info.tipo))
    if (aDomicilio || quieto >= DIAS_EN_SUCURSAL)
      return armar('sucursal', ultimo, {
        urgente: aDomicilio || quieto >= DIAS_EN_SUCURSAL * 2,
        clave: `sucursal|${ultimo.iso}|${Math.floor(quieto / DIAS_EN_SUCURSAL)}`,
        titulo: aDomicilio ? 'Era a domicilio y quedó en la sucursal' : `Hace ${dias(quieto)} que espera en la sucursal`,
        hacer: 'Avisale que lo pase a buscar: si no lo retira a tiempo, vuelve.',
        texto: `tu pedido te está esperando en la sucursal del correo${ultimo.lugar ? ` (${ultimo.lugar})` : ''}. Pasalo a buscar con tu DNI, porque si no lo retirás a tiempo el correo nos lo devuelve.`,
      })
    return null
  }
  if (dir) return armar('direccion', dir, { titulo: 'Problema con la dirección', hacer: 'Pedile la dirección completa y pasásela al Correo.', texto: 'el correo tuvo un problema con la dirección de tu pedido. ¿Nos la pasás completa (calle, número, piso/depto y entre qué calles)?' })
  if (visita) {
    return armar('visita', visita, { titulo: 'Fueron y no lo pudieron entregar', hacer: 'Avisale para que esté atento o coordine con el correo.', texto: 'el correo pasó a entregarte el pedido y no encontró a nadie. ¿Vas a estar estos días para recibirlo?' })
  }
  if (/preimposicion/.test(ultimo.t)) {
    if (quieto < DIAS_SIN_INGRESAR) return null
    return armar('sin-ingresar', ultimo, { urgente: false, clave: `sin-ingresar|${ultimo.iso}|${Math.floor(quieto / DIAS_SIN_INGRESAR)}`, titulo: 'El Correo todavía no lo recibió', hacer: `El rótulo se hizo hace ${dias(quieto)}. Fijate si lo llevaron.`, texto: '' })
  }
  if (quieto >= DIAS_QUIETO)
    return armar('quieto', ultimo, { urgente: quieto >= DIAS_QUIETO + 2, clave: `quieto|${ultimo.iso}|${Math.floor(quieto / DIAS_QUIETO)}`, titulo: `Hace ${dias(quieto)} que no se mueve`, hacer: `Reclamale al Correo con el código${ultimo.lugar ? `: quedó en ${ultimo.lugar}` : ''}.`, texto: 'tu pedido está demorado en el correo. Ya lo estamos averiguando y te avisamos apenas tengamos novedades.' })
  if (!ESTADOS_CONOCIDOS.test(plano(info.estado))) return armar('otro', ultimo, { titulo: info.estado, hacer: 'Es un estado que no conocemos: abrí el seguimiento para ver qué pasó.', texto: '' })
  return null
}

export function mensajeProblema(g, p) {
  if (!p.texto) return ''
  const nombre = (g.nombre || '').trim().split(/\s+/)[0]
  return `¡Hola${nombre ? ` ${nombre}` : ''}! Te escribimos de Sanzo 🐾 Te queríamos avisar que ${p.texto}`
}
