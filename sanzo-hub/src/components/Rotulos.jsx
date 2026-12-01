import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { IconCheck, IconChevronDown, IconUpload, IconX } from './ui/Icons.jsx'
import { fmtDate } from '../utils/format.js'
import { listarRotulos, subirRotulo, bajarRotulo, marcarImpreso, borrarRotulos, unirPdfs, PENDIENTES, IMPRESOS, aImpresos } from '../lib/rotulos.js'

const DIAS_GUARDADOS = 30
const DIAS_PARA_ATRAS = 14 // despachados más viejos que esto no se piden (son de antes de usar esto)

const haceDias = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')
const queLleva = (g) => g.items.map((it) => `${it.cant > 1 ? `${it.cant}× ` : ''}${it.nombre}${it.opcion ? ` ${it.opcion}` : ''}`).join(' · ')

/**
 * Despachados que salen por correo: a cada uno se le sube el PDF del rótulo de Fácil Uno
 * y después se imprimen todos juntos en un solo PDF.
 * `compras`: todas las compras (armarCompras). `onCambio(g, patch)`: guarda en la venta.
 */
export default function Rotulos({ compras, onCambio }) {
  const { notify } = useApp()
  const [estado, setEstado] = useState('cargando') // cargando | listo | sin-bucket
  const [ocupado, setOcupado] = useState('') // '' | 'imprimiendo' | key del pedido que se está subiendo
  const [verImpresos, setVerImpresos] = useState(false)
  const inputs = useRef({})

  // Chequea que exista el bucket y borra los impresos viejos (tienen datos de clientes y ya no sirven).
  useEffect(() => {
    listarRotulos(IMPRESOS)
      .then((i) => {
        const limite = Date.now() - DIAS_GUARDADOS * 86400000
        const viejos = i.filter((r) => r.subido && new Date(r.subido).getTime() < limite)
        if (viejos.length) borrarRotulos(viejos.map((r) => r.path)).catch(() => {})
        setEstado('listo')
      })
      .catch(() => setEstado('sin-bucket'))
  }, [])

  const porCorreo = compras.filter((g) => g.despachada && !g.destino?.retira)
  const sinImprimir = porCorreo.filter((g) => !g.rotuloImpreso && (g.rotulo || (g.despachadaEl || '') >= haceDias(DIAS_PARA_ATRAS)))
  const listos = sinImprimir.filter((g) => g.rotulo)
  const faltan = sinImprimir.length - listos.length
  const impresos = porCorreo.filter((g) => g.rotuloImpreso && g.rotuloImpreso >= haceDias(DIAS_GUARDADOS))

  const subir = async (g, file) => {
    if (!file) return
    setOcupado(g.key)
    try {
      const etiqueta = [quien(g), g.pedido?.numero].filter(Boolean).join(' ')
      const path = await subirRotulo(file, etiqueta)
      if (g.rotulo) borrarRotulos([g.rotulo]).catch(() => {})
      onCambio(g, { rotulo: path, rotuloImpreso: '' })
      notify(`Rótulo de ${quien(g)} cargado`)
    } catch (e) {
      notify('No se pudo subir el rótulo: ' + e.message, 'error')
    }
    setOcupado('')
  }

  const sacar = (g) => {
    borrarRotulos([g.rotulo]).catch(() => {})
    onCambio(g, { rotulo: '', rotuloImpreso: '' })
  }

  const abrir = async (lista, { marcar }) => {
    // La pestaña se abre antes de esperar la descarga, si no el navegador la bloquea.
    const ventana = window.open('', '_blank')
    if (marcar) setOcupado('imprimiendo')
    try {
      const blobs = await Promise.all(lista.map((g) => bajarRotulo(g.rotulo)))
      const pdf = await unirPdfs(blobs) // también con uno solo: le saca la hoja de resumen de Fácil Uno
      const url = URL.createObjectURL(pdf)
      if (ventana) ventana.location.href = url
      else window.location.href = url
      if (marcar) {
        const hoy = new Date().toISOString().slice(0, 10)
        for (const g of lista) {
          // Si se está reimprimiendo, ya está en impresos/.
          if (g.rotulo.startsWith(`${PENDIENTES}/`)) await marcarImpreso(g.rotulo)
          onCambio(g, { rotulo: aImpresos(g.rotulo), rotuloImpreso: hoy })
        }
        notify(lista.length === 1 ? 'Rótulo listo para imprimir' : `${lista.length} rótulos en un solo PDF, listos para imprimir`)
      }
    } catch (e) {
      ventana?.close()
      notify('No se pudieron abrir los rótulos: ' + e.message, 'error')
    }
    setOcupado('')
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

  if (!sinImprimir.length && !impresos.length) return null

  return (
    <div className="rotulos">
      <div className="rotulos-cabeza">
        <div style={{ flex: 1 }}>
          <b>Rótulos</b>{' '}
          <span className="muted small">
            {!sinImprimir.length
              ? 'Todos impresos.'
              : faltan
                ? `Subí el PDF de Fácil Uno de cada pedido. ${listos.length ? `${listos.length} listo${listos.length === 1 ? '' : 's'}, ` : ''}faltan ${faltan}.`
                : `Los ${listos.length} tienen su PDF.`}
          </span>
        </div>
        {listos.length > 0 && (
          <button className="btn btn-primary btn-sm" disabled={!!ocupado} onClick={() => abrir(listos, { marcar: true })}>
            {ocupado === 'imprimiendo' ? 'Armando PDF…' : `Imprimir ${listos.length === 1 ? 'el rótulo' : `los ${listos.length}`}`}
          </button>
        )}
      </div>

      {sinImprimir.length > 0 && (
        <div className="rotulos-lista">
          {sinImprimir.map((g) => (
            <div key={g.key} className={`rotulo ${g.rotulo ? 'cargado' : ''}`}>
              <div className="rotulo-quien">
                <b>{quien(g)}</b>
                {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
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
                  <button className="rotulo-pdf" onClick={() => abrir([g], { marcar: false })} title="Ver el PDF">
                    <IconCheck /> PDF cargado
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={!!ocupado} onClick={() => inputs.current[g.key]?.click()} title="Subir otro PDF en lugar de este">
                    Cambiar
                  </button>
                  <button className="btn btn-icon" onClick={() => sacar(g)} aria-label="Sacar el PDF" title="Sacar el PDF">
                    <IconX />
                  </button>
                </>
              ) : (
                <button className="btn btn-sm" disabled={!!ocupado} onClick={() => inputs.current[g.key]?.click()}>
                  <IconUpload /> {ocupado === g.key ? 'Subiendo…' : 'Subir PDF'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {impresos.length > 0 && (
        <>
          <button className="rotulos-impresos-toggle" onClick={() => setVerImpresos((v) => !v)}>
            <IconCheck /> {impresos.length} ya {impresos.length === 1 ? 'impreso' : 'impresos'} (se guardan {DIAS_GUARDADOS} días)
            <IconChevronDown style={{ transform: verImpresos ? 'rotate(180deg)' : 'none' }} />
          </button>
          {verImpresos && (
            <div className="rotulos-lista">
              {impresos.map((g) => (
                <div key={g.key} className="rotulo impreso">
                  <div className="rotulo-quien">
                    <b>{quien(g)}</b>
                    {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
                    <div className="muted small">Impreso el {fmtDate(g.rotuloImpreso)}</div>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => abrir([g], { marcar: false })}>
                    Volver a abrir
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={() => onCambio(g, { rotuloImpreso: '', rotulo: g.rotulo })} title="Volver a ponerlo en la lista para imprimir">
                    Reimprimir
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
