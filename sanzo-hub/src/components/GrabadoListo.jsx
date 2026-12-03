// Imagen lista para el láser: Santino la prepara y la sube acá; Renzo la descarga desde la misma venta.
// Al lado queda la imagen original que subió el cliente (esa no se toca).
import { useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { uploadContentMedia } from '../lib/supabase.js'
import { IconUpload, IconX } from './ui/Icons.jsx'

const limpio = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

export default function GrabadoListo({ grabados = [], quien, pedido, onCambio }) {
  const { notify } = useApp()
  const input = useRef(null)
  const [subiendo, setSubiendo] = useState(false)

  const subir = async (e) => {
    const archivos = [...(e.target.files || [])]
    e.target.value = ''
    if (!archivos.length) return
    setSubiendo(true)
    try {
      const nuevos = []
      for (const f of archivos) nuevos.push({ url: await uploadContentMedia(f), nombre: f.name, subidoAt: new Date().toISOString() })
      onCambio([...grabados, ...nuevos])
      notify(nuevos.length === 1 ? 'Imagen lista para grabar subida' : `${nuevos.length} imágenes listas para grabar subidas`)
    } catch (err) {
      notify(`No se pudo subir: ${err.message || err}`, 'error')
    } finally {
      setSubiendo(false)
    }
  }

  // El archivo está en otro dominio (Supabase): se baja como blob para que se descargue con nombre en vez de abrirse.
  const descargar = async (e, url, nombre) => {
    e.preventDefault()
    try {
      const r = await fetch(url)
      if (!r.ok) throw new Error(r.status)
      const href = URL.createObjectURL(await r.blob())
      const a = Object.assign(document.createElement('a'), { href, download: nombre })
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(href), 2000)
    } catch {
      window.open(url, '_blank', 'noopener')
    }
  }

  const nombreDescarga = (g, i) => {
    const ext = (g.nombre?.split('.').pop() || 'png').toLowerCase()
    return `grabar-${limpio(pedido || quien || 'pedido')}${grabados.length > 1 ? `-${i + 1}` : ''}.${ext}`
  }

  return (
    <div className="grabado-listo">
      <span className="grabado-listo-titulo">Para grabar</span>
      {grabados.map((g, i) => (
        <span key={g.url} className="grabado-listo-item">
          <a className="small item-imagen-cliente" href={g.url} download={nombreDescarga(g, i)} target="_blank" rel="noreferrer" title="Descargar la imagen lista para el láser" onClick={(e) => descargar(e, g.url, nombreDescarga(g, i))}>
            <img src={g.url} alt="Imagen lista para grabar" />
            <span>
              Descargar lista para grabar{grabados.length > 1 ? ` ${i + 1}` : ''}
            </span>
          </a>
          <button
            type="button"
            className="btn btn-icon btn-sm"
            title="Quitar esta imagen"
            aria-label="Quitar imagen lista para grabar"
            onClick={() => onCambio(grabados.filter((x) => x.url !== g.url))}
          >
            <IconX />
          </button>
        </span>
      ))}
      <button type="button" className="btn btn-soft btn-sm" disabled={subiendo} onClick={() => input.current?.click()}>
        <IconUpload /> {subiendo ? 'Subiendo…' : grabados.length ? 'Subir otra' : 'Subir imagen lista para grabar'}
      </button>
      <input ref={input} type="file" accept="image/*,.svg,.pdf,.ai,.dxf,.lbrn,.lbrn2" multiple className="hidden-input" onChange={subir} />
    </div>
  )
}
