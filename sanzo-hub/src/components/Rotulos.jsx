import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { IconCheck, IconTrash, IconChevronDown } from './ui/Icons.jsx'
import { fmtDate } from '../utils/format.js'
import { listarRotulos, subirRotulo, bajarRotulo, marcarImpreso, borrarRotulos, unirPdfs, EVENTO_ROTULOS } from '../lib/rotulos.js'

const DIAS_GUARDADOS = 30

/** Rótulos que se bajan de Fácil Uno: se suben acá y se imprimen todos juntos. */
export default function Rotulos() {
  const { notify } = useApp()
  const [pendientes, setPendientes] = useState([])
  const [impresos, setImpresos] = useState([])
  const [verImpresos, setVerImpresos] = useState(false)
  const [estado, setEstado] = useState('cargando') // cargando | listo | sin-bucket
  const [ocupado, setOcupado] = useState('')
  const [arrastrando, setArrastrando] = useState(false)
  const input = useRef(null)

  const cargar = useCallback(async () => {
    try {
      const [p, i] = await Promise.all([listarRotulos('pendientes'), listarRotulos('impresos')])
      // Los impresos viejos se borran solos: tienen datos de clientes y ya no sirven.
      const limite = Date.now() - DIAS_GUARDADOS * 86400000
      const viejos = i.filter((r) => r.subido && new Date(r.subido).getTime() < limite)
      if (viejos.length) borrarRotulos(viejos.map((r) => r.path)).catch(() => {})
      setPendientes(p)
      setImpresos(i.filter((r) => !viejos.includes(r)))
      setEstado('listo')
    } catch {
      setEstado('sin-bucket')
    }
  }, [])

  useEffect(() => {
    cargar()
    window.addEventListener(EVENTO_ROTULOS, cargar)
    return () => window.removeEventListener(EVENTO_ROTULOS, cargar)
  }, [cargar])

  const subir = async (files) => {
    const pdfs = [...files]
    if (!pdfs.length) return
    setOcupado('subiendo')
    let ok = 0
    for (const f of pdfs) {
      try {
        await subirRotulo(f)
        ok++
      } catch (e) {
        notify(`No se pudo subir ${f.name}: ${e.message}`, 'error')
      }
    }
    setOcupado('')
    if (ok) notify(ok === 1 ? 'Rótulo guardado' : `${ok} rótulos guardados`)
    cargar()
  }

  const abrir = async (lista, { marcar }) => {
    // La pestaña se abre antes de esperar la descarga, si no el navegador la bloquea.
    const ventana = window.open('', '_blank')
    setOcupado(marcar ? 'imprimiendo' : 'abriendo')
    try {
      const blobs = await Promise.all(lista.map((r) => bajarRotulo(r.path)))
      const pdf = blobs.length === 1 ? blobs[0] : await unirPdfs(blobs)
      const url = URL.createObjectURL(pdf)
      if (ventana) ventana.location.href = url
      else window.location.href = url
      if (marcar) {
        await Promise.all(lista.map((r) => marcarImpreso(r.path)))
        notify(lista.length === 1 ? 'Rótulo listo para imprimir' : `${lista.length} rótulos en un solo PDF, listos para imprimir`)
      }
    } catch (e) {
      ventana?.close()
      notify('No se pudieron abrir los rótulos: ' + e.message, 'error')
    }
    setOcupado('')
    cargar()
  }

  const borrar = async (r) => {
    try {
      await borrarRotulos([r.path])
      notify('Rótulo borrado')
    } catch (e) {
      notify('No se pudo borrar: ' + e.message, 'error')
    }
    cargar()
  }

  if (estado === 'sin-bucket') {
    return (
      <div className="rotulos">
        <div className="rotulos-cabeza">
          <b>Rótulos</b>
          <span className="muted small">Falta un paso de una sola vez: correr supabase/migrations/008_rotulos_storage.sql en Supabase (SQL Editor). Después recargá.</span>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`rotulos ${arrastrando ? 'arrastrando' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setArrastrando(true)
      }}
      onDragLeave={() => setArrastrando(false)}
      onDrop={(e) => {
        e.preventDefault()
        setArrastrando(false)
        subir(e.dataTransfer.files)
      }}
    >
      <div className="rotulos-cabeza">
        <div style={{ flex: 1 }}>
          <b>Rótulos</b>{' '}
          <span className="muted small">
            {estado === 'cargando'
              ? 'Cargando…'
              : pendientes.length
                ? `${pendientes.length} por imprimir`
                : 'Subí el rótulo desde cada pedido (botón Rótulo) o arrastrá los PDF acá.'}
          </span>
        </div>
        <input ref={input} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { subir(e.target.files); e.target.value = '' }} />
        <button className="btn btn-ghost btn-sm" disabled={!!ocupado} onClick={() => input.current?.click()}>
          {ocupado === 'subiendo' ? 'Subiendo…' : 'Subir rótulos'}
        </button>
        {pendientes.length > 0 && (
          <button className="btn btn-primary btn-sm" disabled={!!ocupado} onClick={() => abrir(pendientes, { marcar: true })}>
            {ocupado === 'imprimiendo' ? 'Armando PDF…' : `Imprimir ${pendientes.length === 1 ? 'el rótulo' : `los ${pendientes.length}`}`}
          </button>
        )}
      </div>

      {pendientes.length > 0 && (
        <div className="rotulos-lista">
          {pendientes.map((r) => (
            <div key={r.path} className="rotulo">
              <button className="rotulo-nombre" onClick={() => abrir([r], { marcar: false })} title="Ver sin marcarlo como impreso">
                {r.nombre}
              </button>
              <span className="muted small">{r.subido ? fmtDate(r.subido.slice(0, 10)) : ''}</span>
              <button className="btn btn-icon danger" onClick={() => borrar(r)} aria-label="Borrar" title="Borrar">
                <IconTrash />
              </button>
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
              {impresos.map((r) => (
                <div key={r.path} className="rotulo impreso">
                  <button className="rotulo-nombre" onClick={() => abrir([r], { marcar: false })} title="Volver a abrirlo">
                    {r.nombre}
                  </button>
                  <span className="muted small">{r.subido ? fmtDate(r.subido.slice(0, 10)) : ''}</span>
                  <button className="btn btn-icon danger" onClick={() => borrar(r)} aria-label="Borrar" title="Borrar">
                    <IconTrash />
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
