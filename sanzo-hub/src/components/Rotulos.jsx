import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { IconCheck, IconUpload, IconX, IconEye } from './ui/Icons.jsx'
import { fmtDate, todayISO } from '../utils/format.js'
import { listarRotulos, subirRotulo, bajarRotulo, borrarRotulos, unirPdfs, leerSeguimiento, PENDIENTES } from '../lib/rotulos.js'

// Formato del PDF para imprimir: la impresora térmica de bolsillo (48 mm) o el rótulo tal cual viene de Fácil Uno.
const CLAVE_FORMATO = 'sanzo-rotulos-formato'
const leerFormato = () => {
  try {
    return localStorage.getItem(CLAVE_FORMATO) || 'termica'
  } catch {
    return 'termica'
  }
}

const DIAS_PARA_ATRAS = 14 // despachados más viejos que esto no aparecen (salvo que tengan un PDF sin imprimir)

const haceDias = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')

/**
 * Qué lleva el paquete, para imprimirlo en el rótulo de la térmica: una línea por producto, tal cual lo pidió
 * en la web ("1 × Kit Completo · Talle M", "1 × Chapita personalizada · Huesito · ZEUS · Letra Clásica").
 * El teléfono que va grabado en la chapita no hace falta acá.
 */
function textoPedido(g) {
  return (g.items || []).map((it) => {
    const detalle = [it.opcion, it.personalizacion && `Personalizado: ${it.personalizacion}`]
      .flatMap((x) => String(x || '').split(' · '))
      .map((x) => x.trim())
      .filter((x) => x && !/^tel\.?\s/i.test(x))
    return [`${it.cant || 1} × ${it.nombre}`, ...detalle].join(' · ')
  })
}
const queLleva = (g) => g.items.map((it) => `${it.cant > 1 ? `${it.cant}× ` : ''}${it.nombre}${it.opcion ? ` ${it.opcion}` : ''}`).join(' · ')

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
  const [formato, setFormato] = useState(leerFormato)
  const inputs = useRef({})

  const cambiarFormato = (f) => {
    setFormato(f)
    try {
      localStorage.setItem(CLAVE_FORMATO, f)
    } catch {
      // sin almacenamiento: queda elegido hasta recargar
    }
  }

  // Solo para saber si el almacenamiento responde.
  useEffect(() => {
    listarRotulos(PENDIENTES)
      .then(() => setEstado('listo'))
      .catch(() => setEstado('sin-bucket'))
  }, [])

  const lista = compras.filter(
    (g) =>
      g.despachada &&
      !g.destino?.retira &&
      !g.destino?.ml &&
      !g.rotuloOculto &&
      ((g.despachadaEl || '') >= haceDias(DIAS_PARA_ATRAS) || (g.rotulo && !g.rotuloImpreso)),
  )
  const conPdf = lista.filter((g) => g.rotulo)
  const faltan = lista.length - conPdf.length
  const marcados = elegidos ?? new Set(conPdf.filter((g) => !g.rotuloImpreso).map((g) => g.key))
  const aImprimir = conPdf.filter((g) => marcados.has(g.key))

  const alternar = (g) => {
    const s = new Set(marcados)
    if (s.has(g.key)) s.delete(g.key)
    else s.add(g.key)
    setElegidos(s)
  }
  const todos = aImprimir.length === conPdf.length && conPdf.length > 0
  const alternarTodos = () => setElegidos(new Set(todos ? [] : conPdf.map((g) => g.key)))

  const subir = async (g, file) => {
    if (!file) return
    setOcupado(g.key)
    try {
      const etiqueta = [quien(g), g.pedido?.numero].filter(Boolean).join(' ')
      const [path, { codigo, facil, coincide }] = await Promise.all([subirRotulo(file, etiqueta), leerSeguimiento(file, g.nombre)])
      if (g.rotulo) borrarRotulos([g.rotulo]).catch(() => {})
      // El código de seguimiento sale del rótulo: queda cargado en el pedido para avisarle al cliente.
      const nuevoCodigo = codigo && codigo !== g.seguimiento
      onCambio(g, { rotulo: path, rotuloImpreso: '', rotuloDeOtro: !coincide, ...(nuevoCodigo ? { seguimiento: codigo, avisadoSeguimiento: '', avisadoMail: '', avisadoWa: '' } : {}), ...(facil ? { seguimientoFacil: facil } : {}) })
      if (elegidos) setElegidos(new Set([...elegidos, g.key]))
      if (!coincide) notify(`Ojo: ese PDF no parece ser el rótulo de ${quien(g)} (no aparece su nombre). Fijate si subiste el de otra persona.`, 'error')
      else notify(codigo ? `Rótulo de ${quien(g)} cargado, con su seguimiento ${codigo}` : `Rótulo de ${quien(g)} cargado`)
    } catch (e) {
      notify('No se pudo subir el rótulo: ' + e.message, 'error')
    }
    setOcupado('')
  }

  const abrir = async (cuales, { marcar }) => {
    // La pestaña se abre antes de esperar la descarga, si no el navegador la bloquea.
    const ventana = window.open('', '_blank')
    if (marcar) setOcupado('imprimiendo')
    try {
      const blobs = await Promise.all(cuales.map((g) => bajarRotulo(g.rotulo)))
      // Los dos formatos le sacan la hoja de resumen de Fácil Uno (también con uno solo).
      const pdf =
        formato.startsWith('termica')
          ? new Blob([await (await import('../lib/termica.js')).pdfTermica(blobs.map((pdf, i) => ({ pdf, pedido: textoPedido(cuales[i]) })), Number(formato.slice(7)) || 48)], { type: 'application/pdf' })
          : await unirPdfs(blobs)
      const url = URL.createObjectURL(pdf)
      if (ventana) ventana.location.href = url
      else window.location.href = url
      if (marcar) {
        const hoy = todayISO()
        for (const g of cuales) onCambio(g, { rotuloImpreso: hoy })
        setElegidos(new Set())
        notify(cuales.length === 1 ? 'Rótulo listo para imprimir' : `${cuales.length} rótulos en un solo PDF, listos para imprimir`)
      }
    } catch (e) {
      ventana?.close()
      notify('No se pudo abrir el PDF: ' + e.message, 'error')
    }
    setOcupado('')
  }

  const sacar = (g) => {
    onCambio(g, { rotuloOculto: true })
    notify(`${quien(g)} salió de la lista de rótulos`)
  }

  if (estado === 'sin-bucket') {
    return (
      <div className="rotulos">
        <div className="rotulos-cabeza">
          <b>Rótulos</b>
          <span className="muted small">No se pudo conectar con el almacenamiento de archivos. Recargá la página; si sigue, avisá.</span>
        </div>
      </div>
    )
  }

  if (!lista.length) return null

  return (
    <div className="rotulos">
      <div className="rotulos-cabeza">
        {conPdf.length > 0 && (
          <input type="checkbox" className="rotulo-check" checked={todos} onChange={alternarTodos} title={todos ? 'No elegir ninguno' : 'Elegir todos'} />
        )}
        <div style={{ flex: 1 }}>
          <b>Rótulos</b>{' '}
          <span className="muted small">
            {faltan ? `Subí el PDF de Fácil Uno de cada pedido (faltan ${faltan}). ` : ''}
            Elegí cuáles imprimir; la X saca un pedido de la lista.
          </span>
        </div>
        <select className="select rotulos-formato" value={formato} onChange={(e) => cambiarFormato(e.target.value)} title="Tamaño del PDF para imprimir">
          <option value="termica">Térmica 48 mm</option>
          <option value="termica58">Térmica 58 mm (papel ancho)</option>
          <option value="termica72">Térmica 72 mm (papel de 80 mm)</option>
          <option value="original">Tamaño original</option>
        </select>
        <button className="btn btn-primary btn-sm" disabled={!!ocupado || !aImprimir.length} onClick={() => abrir(aImprimir, { marcar: true })}>
          {ocupado === 'imprimiendo' ? 'Armando PDF…' : aImprimir.length ? `Imprimir ${aImprimir.length === 1 ? '1 rótulo' : `${aImprimir.length} rótulos`}` : 'Elegí cuáles imprimir'}
        </button>
      </div>

      <div className="rotulos-lista">
        {lista.map((g) => (
          <div key={g.key} className={`rotulo ${g.rotuloImpreso ? 'impreso' : ''}`}>
            <input
              type="checkbox"
              className="rotulo-check"
              checked={marcados.has(g.key) && !!g.rotulo}
              disabled={!g.rotulo}
              onChange={() => alternar(g)}
              title={g.rotulo ? 'Imprimir este' : 'Primero subí su PDF'}
            />
            <div className="rotulo-quien">
              <b>{quien(g)}</b>
              {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
              {g.rotuloDeOtro && <span className="rotulo-de-otro">Este PDF parece de otra persona</span>}
              {g.rotuloImpreso && (
                <span className="rotulo-impreso">
                  <IconCheck /> Impreso {fmtDate(g.rotuloImpreso).slice(0, 5)}
                </span>
              )}
              <div className="muted small">
                {queLleva(g)}
                {g.destino?.linea ? ` · ${g.destino.linea}` : ''}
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
        ))}
      </div>
    </div>
  )
}
