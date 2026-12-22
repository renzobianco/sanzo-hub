import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { IconCheck, IconUpload, IconX, IconEye } from './ui/Icons.jsx'
import { fmtDate, todayISO, fmtARS } from '../utils/format.js'
import { useArrastrarTildar } from '../lib/arrastrarTildar.js'
import { listarRotulos, subirRotulo, bajarRotulo, borrarRotulos, unirPdfs, leerSeguimiento, otraSucursal, PENDIENTES } from '../lib/rotulos.js'
import { VistaChapita, formaDeItem, leerChapita } from './ItemPedido.jsx'

// El PDF para imprimir es siempre el rótulo tal cual viene de Fácil Uno (solo se le saca la hoja de resumen).
// La versión "térmica" (recortada, con "Qué lleva" abajo) salía más larga y la app de la impresora la achicaba
// para que entre: los códigos de barras quedaban finitos y el Correo los rechazaba. Renzo, 2026-12-09.

const DIAS_PARA_ATRAS = 14 // despachados sin PDF más viejos que esto no aparecen

/** El seguimiento de Fácil Uno dice que el paquete ya salió (cualquier estado que no sea "preparando"). */
export const seMovio = (estado) => !!estado && !/prepar|pendiente|generad|cread/i.test(estado)

/**
 * Qué pedidos van en «3 Rótulos → Rótulos de envío» (Ventas usa lo mismo para el número del paso):
 * con rótulo, hasta que el paquete se mueve en el Correo o se saca con la X, aunque ya esté impreso;
 * sin rótulo, los despachados desde `desde` y los que se pidieron por adelantado.
 */
export const rotuloEnLista = (g, desde) =>
  !g.destino?.retira && !g.destino?.ml && !g.rotuloOculto && (g.rotulo ? !g.rotuloMovido && !g.entregada : g.despachada ? (g.despachadaEl || '') >= desde : !!g.rotuloPedido)

const haceDias = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')

// En 3 Rótulos alcanza con el resumen: producto y cantidad, sin el detalle de cada pieza (Santino, 2026-12-13).
export const queLleva = (g) => {
  const n = new Map()
  for (const it of g.items) n.set(it.nombre, (n.get(it.nombre) || 0) + (Number(it.cant) || 1))
  return [...n].map(([nombre, cant]) => `${cant > 1 ? `${cant}× ` : ''}${nombre}`).join(' · ')
}
// Lo que pagó de envío (pedido web: "$ 4.500 (Zona · a sucursal)" → "$ 4.500"; venta a mano: lo cargado).
export const envioDe = (g) => {
  const p = g.pedido
  if (p) {
    if (p.envioACotizar) return 'a cotizar'
    const t = String(p.envio || '').split(' (')[0].trim()
    return /gratis/i.test(t) ? 'gratis' : t
  }
  const envio = (g.lineas || []).reduce((a, s) => a + (Number(s.shipping) || 0), 0)
  return envio > 0 ? fmtARS(envio) : ''
}

/**
 * Sube el PDF del rótulo de un pedido y lo deja anotado en la venta, con su código de seguimiento y su link
 * de Fácil Uno. Devuelve true si quedó cargado. `confirmado`: la persona ya revisó que el PDF es de este
 * pedido (al subir varios juntos), así que no se marca como "de otra persona" aunque el nombre no coincida.
 * El código se guarda SIEMPRE que se pueda leer: si no, el pedido llega a Avisar sin link ni mail.
 */
export async function cargarRotulo(g, file, onCambio, notify, { confirmado = false } = {}) {
  try {
    const etiqueta = [quien(g), g.pedido?.numero].filter(Boolean).join(' ')
    const [path, { codigo, facil, coincide }, vaA] = await Promise.all([subirRotulo(file, etiqueta), leerSeguimiento(file, g.nombre, { confiar: true }), otraSucursal(file, g.cliente)])
    if (g.rotulo) borrarRotulos([g.rotulo]).catch(() => {})
    const deOtro = !coincide && !confirmado
    // El código de seguimiento sale del rótulo: queda cargado en el pedido para avisarle al cliente.
    const nuevoCodigo = codigo && codigo !== g.seguimiento
    onCambio(g, {
      rotulo: path,
      rotuloImpreso: '',
      rotuloOculto: false,
      rotuloPedido: g.rotuloPedido || todayISO(),
      rotuloDeOtro: deOtro,
      rotuloConfirmado: confirmado,
      rotuloOtraSucursal: vaA,
      ...(nuevoCodigo ? { seguimiento: codigo, avisadoSeguimiento: '', avisadoMail: '', avisadoWa: '' } : {}),
      ...(facil ? { seguimientoFacil: facil } : {}),
    })
    if (deOtro) notify(`Ojo: ese PDF no parece ser el rótulo de ${quien(g)} (no aparece su nombre). Fijate si subiste el de otra persona; en Avisar podés confirmar que es de ${quien(g)}.`, 'error')
    else if (vaA) notify(`Ojo: el rótulo de ${quien(g)} va a ${vaA}, pero eligió ${g.cliente.sucursalNombre} (${g.cliente.sucursalDireccion}). Corregilo en Fácil Uno antes de despacharlo.`, 'error')
    else if (!codigo) notify(`Rótulo de ${quien(g)} cargado, pero no pude leer su código de seguimiento: cargalo a mano en 4 Avisar.`, 'error')
    else notify(`Rótulo de ${quien(g)} cargado, con su seguimiento ${codigo}`)
    return { ok: true, codigo }
  } catch (e) {
    notify('No se pudo subir el rótulo: ' + e.message, 'error')
    return { ok: false }
  }
}

/** Abre en una pestaña los rótulos de esos pedidos, todos en un solo PDF. Con `marcar`, quedan como impresos. */
export async function abrirRotulos(cuales, { marcar, onCambio, notify }) {
  // La pestaña se abre antes de esperar la descarga, si no el navegador la bloquea.
  const ventana = window.open('', '_blank')
  try {
    const blobs = await Promise.all(cuales.map((g) => bajarRotulo(g.rotulo)))
    // Después de cada rótulo, una etiqueta aparte con qué lleva (para armar el paquete). Santino, 2026-12-12, opción A.
    const { pdfEtiquetasRetiro } = await import('../lib/etiquetaRetiro.js')
    const queLleva = await pdfEtiquetasRetiro(cuales, { envio: true }).catch(() => null)
    // Le saca la hoja de resumen de Fácil Uno (también con uno solo).
    const pdf = await unirPdfs(blobs, queLleva ? [queLleva] : [])
    const url = URL.createObjectURL(pdf)
    if (ventana) ventana.location.href = url
    else window.location.href = url
    if (marcar) {
      const hoy = todayISO()
      for (const g of cuales) onCambio(g, { rotuloImpreso: hoy })
      notify(cuales.length === 1 ? 'Rótulo listo para imprimir (quedó marcado como impreso; se puede deshacer)' : `${cuales.length} rótulos en un solo PDF, marcados como impresos (se puede deshacer)`)
    }
    return true
  } catch (e) {
    ventana?.close()
    notify('No se pudo abrir el PDF: ' + e.message, 'error')
    return false
  }
}

/** Qué pidió, con la chapita dibujada como en la web (foto + grabado): para reconocer de un vistazo cuál
 * paquete es cada uno, sin tener que abrir el pedido. Renzo, 2026-12-18. */
function QueLlevaFoto({ items }) {
  return (
    <div className="rotulo-fotos">
      {items.map((it, i) => {
        const forma = formaDeItem(it)
        if (!forma) {
          return (
            <span key={i} className="rotulo-foto-texto">
              {it.cant > 1 ? <span className="item-cant">{it.cant}× </span> : null}
              {it.nombre}
            </span>
          )
        }
        const partes = String(it.opcion || '').split(' · ').map((x) => x.trim()).filter(Boolean)
        const c = leerChapita(partes)
        return (
          <div key={i} className="rotulo-foto-item">
            <VistaChapita forma={c.forma} nombre={c.nombre} tel={c.tel} letra={c.letra} tam={c.tam} alto={64} maxAncho={64} />
            {it.cant > 1 && <span className="item-cant">{it.cant}×</span>}
          </div>
        )
      })}
    </div>
  )
}

/**
 * Despachados que salen por correo: a cada uno se le sube el PDF del rótulo de Fácil Uno,
 * se eligen los que se quieren imprimir y salen todos juntos en un solo PDF.
 * Imprimir no los saca de la lista: quedan marcados "Impreso" y se pueden volver a imprimir.
 * La X saca un pedido de la lista (por ejemplo, uno viejo que ya se entregó).
 * `compras`: todas las compras (armarCompras). `onCambio(g, patch)`: guarda en la venta.
 */
export default function Rotulos({ compras, onCambio }) {
  const { notify } = useApp()
  const [estado, setEstado] = useState('cargando') // cargando | listo | sin-bucket
  const [ocupado, setOcupado] = useState('') // '' | 'imprimiendo' | key del pedido que se está subiendo
  const [elegidos, setElegidos] = useState(null) // null → los que tienen PDF y todavía no se imprimieron
  // Minimizar el bloque (se recuerda en esta compu), igual que Etiquetas de retiro. Renzo, 2026-12-13.
  const [chico, setChico] = useState(() => localStorage.getItem('sanzo_rotulos_envio_min') === '1')
  const alternarChico = () => {
    setChico((v) => {
      localStorage.setItem('sanzo_rotulos_envio_min', v ? '0' : '1')
      return !v
    })
  }
  // Qué tanto mostrar de "qué pidió" cada uno (se recuerda en esta compu): el resumen de texto de siempre,
  // ocultarlo (para no distraerse mirando el detalle mientras se despacha), o con la chapita dibujada para
  // reconocer el pedido de un vistazo. Renzo, 2026-12-18.
  const [queVer, setQueVer] = useState(() => localStorage.getItem('sanzo_rotulos_que_ver') || 'texto')
  const cambiarQueVer = (v) => {
    setQueVer(v)
    localStorage.setItem('sanzo_rotulos_que_ver', v)
  }
  const inputs = useRef({})

  // Solo para saber si el almacenamiento responde.
  useEffect(() => {
    listarRotulos(PENDIENTES)
      .then(() => setEstado('listo'))
      .catch(() => setEstado('sin-bucket'))
  }, [])

  const lista = compras.filter(
    (g) =>
      !g.destino?.retira &&
      !g.destino?.ml &&
      !g.rotuloOculto &&
      // Todo rótulo cargado sigue acá (impreso o no) hasta que el seguimiento de Fácil Uno muestra que el
      // paquete se movió: imprimir no lo saca (Santino: a veces se imprime para ver algo y el que lo despacha es
      // otro). Más los despachados recientes a los que les falta el PDF y los pedidos por adelantado.
      rotuloEnLista(g, haceDias(DIAS_PARA_ATRAS)),
  )

  // Seguimiento de Fácil Uno de los que ya tienen código: si el paquete ya se movió, sale solo de la lista.
  const conCodigo = lista.filter((g) => g.rotulo && g.seguimientoFacil).map((g) => g.seguimientoFacil).sort().join(',')
  useEffect(() => {
    if (!conCodigo) return
    fetch(`/api/seguimiento?codigos=${encodeURIComponent(conCodigo)}`)
      .then((r) => r.json())
      .then(({ estados }) => {
        const movidos = lista.filter((g) => g.rotulo && seMovio(estados?.[g.seguimientoFacil]?.estado))
        for (const g of movidos) onCambio(g, { rotuloMovido: todayISO() })
        if (movidos.length) notify(movidos.length === 1 ? `El paquete de ${quien(movidos[0])} ya se movió en el Correo: salió de Rótulos` : `${movidos.length} paquetes ya se movieron en el Correo: salieron de Rótulos`)
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conCodigo])
  const conPdf = lista.filter((g) => g.rotulo)
  const faltan = lista.length - conPdf.length
  const marcados = elegidos ?? new Set(conPdf.filter((g) => !g.rotuloImpreso).map((g) => g.key))
  const aImprimir = conPdf.filter((g) => marcados.has(g.key))

  // Tildar varios arrastrando el mouse por las filas.
  const { fila, casilla } = useArrastrarTildar(
    (key) => marcados.has(key),
    (key, si) =>
      setElegidos((prev) => {
        const s = new Set(prev ?? marcados)
        if (si) s.add(key)
        else s.delete(key)
        return s
      }),
  )
  const todos = aImprimir.length === conPdf.length && conPdf.length > 0
  const alternarTodos = () => setElegidos(new Set(todos ? [] : conPdf.map((g) => g.key)))

  const subir = async (g, file) => {
    if (!file) return
    setOcupado(g.key)
    const { ok } = await cargarRotulo(g, file, onCambio, notify)
    if (ok && elegidos) setElegidos(new Set([...elegidos, g.key]))
    setOcupado('')
  }

  const abrir = async (cuales, { marcar }) => {
    if (marcar) setOcupado('imprimiendo')
    const ok = await abrirRotulos(cuales, { marcar, onCambio, notify })
    if (ok && marcar) setElegidos(new Set())
    setOcupado('')
  }

  const deshacerImpreso = (g) => {
    onCambio(g, { rotuloImpreso: '' })
    notify(`El rótulo de ${quien(g)} vuelve a estar sin imprimir`)
  }

  const sacar = (g) => {
    onCambio(g, { rotuloOculto: true })
    notify(`${quien(g)} salió de la lista de rótulos`)
  }

  if (estado === 'sin-bucket') {
    return (
      <div className="rotulos rotulos-envio">
        <div className="rotulos-cabeza">
          <b>📦 Rótulos de envío · Correo (Fácil Uno)</b>
          <span className="muted small">No se pudo conectar con el almacenamiento de archivos. Recargá la página; si sigue, avisá.</span>
        </div>
      </div>
    )
  }

  if (!lista.length) return null

  return (
    <div className="rotulos rotulos-envio">
      <div className="rotulos-cabeza">
        {conPdf.length > 0 && (
          <input type="checkbox" className="rotulo-check" checked={todos} onChange={alternarTodos} title={todos ? 'No elegir ninguno' : 'Elegir todos'} />
        )}
        <div style={{ flex: 1 }}>
          <b>📦 Rótulos de envío · Correo (Fácil Uno)</b>{' '}
          <span className="muted small">
            Todos los rótulos cargados, de cualquier día. Vienen tildados los que falta imprimir: tocá Imprimir y salen en un solo PDF. Imprimir no los saca de acá (si fue sin querer, tocá «deshacer»): cada uno sale solo cuando el seguimiento muestra que el paquete ya se movió en el Correo.
            {faltan ? ` A ${faltan === 1 ? '1 pedido le falta' : `${faltan} pedidos les falta`} subir el PDF.` : ''} La X lo saca a mano.
          </span>
        </div>
        {!chico && (
          <select className="select rotulos-formato" value={queVer} onChange={(e) => cambiarQueVer(e.target.value)} title="Qué mostrar de lo que pidió cada uno">
            <option value="texto">Qué pidió: resumen</option>
            <option value="oculto">Qué pidió: oculto</option>
            <option value="foto">Qué pidió: con foto</option>
          </select>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={alternarChico} title={chico ? 'Mostrar la lista' : 'Minimizar'}>
          {chico ? `Mostrar (${lista.length})` : 'Minimizar'}
        </button>
        <button className="btn btn-primary btn-sm" disabled={!!ocupado || !aImprimir.length} onClick={() => abrir(aImprimir, { marcar: true })}>
          {ocupado === 'imprimiendo' ? 'Armando PDF…' : aImprimir.length ? `Imprimir ${aImprimir.length === 1 ? '1 rótulo' : `${aImprimir.length} rótulos`}` : 'Elegí cuáles imprimir'}
        </button>
      </div>

      {!chico && (
      <div className="rotulos-lista">
        {lista.map((g) => (
          <div key={g.key} className={`rotulo ${g.rotuloImpreso ? 'impreso' : ''}`} {...fila(g.key, { deshabilitada: !g.rotulo })}>
            <input
              type="checkbox"
              className="rotulo-check"
              checked={marcados.has(g.key) && !!g.rotulo}
              disabled={!g.rotulo}
              {...casilla(g.key)}
              title={g.rotulo ? 'Imprimir este' : 'Primero subí su PDF'}
            />
            <div className="rotulo-quien">
              <b>{quien(g)}</b>
              {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
              {!g.despachada && <span className="muted small"> · todavía sin despachar</span>}
              {g.rotuloDeOtro && <span className="rotulo-de-otro">Este PDF parece de otra persona</span>}
              {g.rotuloOtraSucursal && <span className="rotulo-de-otro">⚠ Va a otra sucursal: {g.rotuloOtraSucursal}. Eligió {g.cliente?.sucursalNombre}</span>}
              {g.rotuloImpreso && (
                <span className="rotulo-impreso">
                  <IconCheck /> Impreso {fmtDate(g.rotuloImpreso).slice(0, 5)}{' '}
                  <button type="button" className="venta-rotulo-link" onClick={() => deshacerImpreso(g)} title="Si no se llegó a imprimir, vuelve a quedar para imprimir">
                    deshacer
                  </button>
                </span>
              )}
              {queVer === 'texto' && <div className="muted small">{queLleva(g)}</div>}
              {queVer === 'foto' && <QueLlevaFoto items={g.items} />}
              {/* Envío y total en su renglón: con un resumen largo no se cortan. */}
              <div className="muted small">
                {[envioDe(g) && `Envío ${envioDe(g)}`, g.total && `Total ${fmtARS(g.total)}`].filter(Boolean).join(' · ')}
              </div>
            </div>
            <input
              ref={(el) => (inputs.current[g.key] = el)}
              type="file"
              accept="application/pdf,.pdf"
              hidden
              onChange={(e) => {
                subir(g, e.target.files[0])
                e.target.value = ''
              }}
            />
            <div className="rotulo-botones">
            {g.rotulo ? (
              <>
                <button className="btn btn-ghost btn-sm" onClick={() => abrir([g], { marcar: false })} title="Abrir el PDF de este pedido">
                  <IconEye /> Ver PDF
                </button>
                <button className="btn btn-ghost btn-sm" disabled={!!ocupado} onClick={() => inputs.current[g.key]?.click()} title="Subir otro PDF en lugar de este">
                  Cambiar
                </button>
              </>
            ) : (
              <button className="btn btn-sm" disabled={!!ocupado} onClick={() => inputs.current[g.key]?.click()}>
                <IconUpload /> {ocupado === g.key ? 'Subiendo…' : 'Subir PDF'}
              </button>
            )}
            <button className="btn btn-icon" onClick={() => sacar(g)} aria-label="Sacar de la lista" title="Sacar de la lista (ya no hace falta imprimirlo)">
              <IconX />
            </button>
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  )
}
