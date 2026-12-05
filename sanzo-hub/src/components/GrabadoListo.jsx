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

// Recorta el espacio vacío (blanco o transparente) alrededor del dibujo, para que el marco quede pegado a la imagen.
// Solo imágenes comunes (PNG, JPG, WEBP); SVG, PDF y archivos del láser se suben tal cual.
async function recortarBordes(file) {
  if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) return file
  const bmp = await createImageBitmap(file)
  const { width: w, height: h } = bmp
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(bmp, 0, 0)
  const px = ctx.getImageData(0, 0, w, h).data
  const lleno = (i) => px[i + 3] > 16 && !(px[i] > 242 && px[i + 1] > 242 && px[i + 2] > 242)
  let top = h, left = w, right = -1, bottom = -1
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (lleno((y * w + x) * 4)) {
        if (y < top) top = y
        if (y > bottom) bottom = y
        if (x < left) left = x
        if (x > right) right = x
      }
  if (right < 0) return file
  const cw = right - left + 1
  const ch = bottom - top + 1
  if (cw === w && ch === h) return file
  const out = document.createElement('canvas')
  out.width = cw
  out.height = ch
  out.getContext('2d').drawImage(c, left, top, cw, ch, 0, 0, cw, ch)
  const blob = await new Promise((res) => out.toBlob(res, 'image/png'))
  if (!blob) return file
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.png', { type: 'image/png' })
}

// Una fila de subida: la de una pieza puntual (si el pedido tiene varias, p. ej. 3 chapitas distintas)
// o la única fila si el pedido trae una sola. Cada una sube y lista solo lo suyo, para no mezclarlas.
function Fila({ titulo, items, subiendo, onSubir, onQuitar, nombreDescarga, descargar }) {
  const input = useRef(null)
  return (
    <div className="grabado-listo-fila">
      {titulo && <span className="grabado-listo-pieza">{titulo}</span>}
      {items.map((g, i) => (
        <span key={g.url} className="grabado-listo-item">
          <a className="small item-imagen-cliente" href={g.url} download={nombreDescarga(g, i, items.length)} target="_blank" rel="noreferrer" title="Descargar la imagen lista para el láser" onClick={(e) => descargar(e, g.url, nombreDescarga(g, i, items.length))}>
            <img src={g.url} alt="Imagen lista para grabar" />
            <span>Descargar lista para grabar{items.length > 1 ? ` ${i + 1}` : ''}</span>
          </a>
          <button type="button" className="btn btn-icon btn-sm" title="Quitar esta imagen" aria-label="Quitar imagen lista para grabar" onClick={() => onQuitar(g)}>
            <IconX />
          </button>
        </span>
      ))}
      <button type="button" className="btn btn-soft btn-sm" disabled={subiendo} onClick={() => input.current?.click()}>
        <IconUpload /> {subiendo ? 'Subiendo…' : items.length ? 'Subir otra' : 'Subir imagen lista para grabar'}
      </button>
      <input ref={input} type="file" accept="image/*,.svg,.pdf,.ai,.dxf,.lbrn,.lbrn2" multiple className="hidden-input" onChange={onSubir} />
    </div>
  )
}

/** piezas: una etiqueta por cada chapita/pieza del pedido (ItemPedido.piezaDeItem), en el mismo orden que arriba.
 * Si hay más de una, cada una tiene su propio cartelito de subida (así se puede cargar la imagen de las 3
 * chapitas, no solo de la primera); si hay una sola (o ninguna), queda el cartelito único de siempre. */
export default function GrabadoListo({ grabados = [], piezas = [], quien, pedido, onCambio }) {
  const { notify } = useApp()
  const [subiendo, setSubiendo] = useState(false)

  // Piezas repetidas (2 chapitas con el mismo nombre y forma): se numeran para poder distinguirlas.
  const nombresPieza = piezas.map((p, i) => (piezas.indexOf(p) === i ? p : `${p} (${i + 1})`))

  const subirA = (pieza) => async (e) => {
    const archivos = [...(e.target.files || [])]
    e.target.value = ''
    if (!archivos.length) return
    setSubiendo(true)
    try {
      const nuevos = []
      for (const original of archivos) {
        const f = await recortarBordes(original).catch(() => original)
        nuevos.push({ url: await uploadContentMedia(f), nombre: f.name, subidoAt: new Date().toISOString(), pieza })
      }
      onCambio([...grabados, ...nuevos])
      notify(nuevos.length === 1 ? 'Imagen lista para grabar subida' : `${nuevos.length} imágenes listas para grabar subidas`)
    } catch (err) {
      notify(`No se pudo subir: ${err.message || err}`, 'error')
    } finally {
      setSubiendo(false)
    }
  }

  const quitar = (g) => onCambio(grabados.filter((x) => x.url !== g.url))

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

  const nombreDescarga = (g, i, total) => {
    const ext = (g.nombre?.split('.').pop() || 'png').toLowerCase()
    const base = limpio(pedido || quien || 'pedido')
    const sufijo = g.pieza ? `-${limpio(g.pieza)}` : total > 1 ? `-${i + 1}` : ''
    return `grabar-${base}${sufijo}.${ext}`
  }

  if (nombresPieza.length > 1) {
    // Lo ya subido antes de este cambio (sin pieza asignada) no se pierde: se muestra en una fila aparte.
    const sinAsignar = grabados.filter((g) => !nombresPieza.includes(g.pieza))
    return (
      <div className="grabado-listo grabado-listo-multi">
        <span className="grabado-listo-titulo">Para grabar</span>
        {nombresPieza.map((pieza) => (
          <Fila
            key={pieza}
            titulo={pieza}
            items={grabados.filter((g) => g.pieza === pieza)}
            subiendo={subiendo}
            onSubir={subirA(pieza)}
            onQuitar={quitar}
            nombreDescarga={nombreDescarga}
            descargar={descargar}
          />
        ))}
        {sinAsignar.length > 0 && (
          <Fila titulo="Sin asignar" items={sinAsignar} subiendo={subiendo} onSubir={subirA('')} onQuitar={quitar} nombreDescarga={nombreDescarga} descargar={descargar} />
        )}
      </div>
    )
  }

  return (
    <div className="grabado-listo">
      <span className="grabado-listo-titulo">Para grabar</span>
      <Fila items={grabados} subiendo={subiendo} onSubir={subirA(nombresPieza[0] || '')} onQuitar={quitar} nombreDescarga={nombreDescarga} descargar={descargar} />
    </div>
  )
}
