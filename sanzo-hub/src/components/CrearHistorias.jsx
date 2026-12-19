import { useEffect, useMemo, useRef, useState } from 'react'
import { IconCamera, IconDownload, IconSparkle, IconRefresh } from './ui/Icons.jsx'
import { ANCHO, ALTO, cargarFuentes, cargarLogo, dibujarHistoria, grabarVideo, formatoVideo } from '../lib/historias.js'
import { TIPOS, PRODUCTOS, proponerFrases } from '../data/frasesHistorias.js'

// Editor de historias de IG (Contenido → Crear historias). Todo pasa en el navegador: no sube nada a ningún
// lado y no gasta tokens. Estilo copiado de las historias publicadas (Santino, 2026-12-18): "pro y fácil".
const DUR_FOTO = 6
const DUR_MAX_VIDEO = 30
const GUARDADO = 'sanzo-historias-prefs'
const EMOJI = { produccion: '🛠️', oferta: '🔥', cliente: '🐶', producto: '✨' }

function leerPrefs() {
  try {
    return JSON.parse(localStorage.getItem(GUARDADO)) || {}
  } catch {
    return {}
  }
}

export default function CrearHistorias() {
  const [prefs] = useState(leerPrefs)
  const [archivo, setArchivo] = useState(null) // { url, esVideo, nombre }
  const [tipo, setTipo] = useState(prefs.tipo || 'produccion')
  const [producto, setProducto] = useState(prefs.producto || 'chapitas')
  const [nombre, setNombre] = useState('')
  const [titulo, setTitulo] = useState('')
  const [subtitulo, setSubtitulo] = useState('')
  const [elegida, setElegida] = useState(0)
  const [desde, setDesde] = useState(0) // para "Otras ideas"
  const [posicion, setPosicion] = useState(prefs.posicion || 'arriba')
  const [zoom, setZoom] = useState(prefs.zoom ?? true)
  const [calido, setCalido] = useState(prefs.calido ?? true)
  const [editando, setEditando] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const [estado, setEstado] = useState({ trabajando: false, progreso: 0, error: '' })
  const [salida, setSalida] = useState(null) // { url, blob, nombre, esVideo }

  const canvasRef = useRef(null)
  const inputRef = useRef(null)
  const mediaRef = useRef(null)
  const logoRef = useRef(null)
  const inicioRef = useRef(0)

  const plantilla = TIPOS.find((t) => t.value === tipo)?.plantilla || 'cliente'
  const propuestas = useMemo(() => proponerFrases(tipo, producto, nombre), [tipo, producto, nombre])
  const visibles = useMemo(() => {
    const n = Math.min(4, propuestas.length)
    return Array.from({ length: n }, (_, i) => ({ ...propuestas[(desde + i) % propuestas.length], i: (desde + i) % propuestas.length }))
  }, [propuestas, desde])

  // El texto sale de la propuesta elegida; si eligen "escribir mi propio texto", de lo que tipean.
  const propuesta = elegida >= 0 ? propuestas[elegida] || propuestas[0] : null
  const tituloFinal = propuesta ? propuesta.titulo : titulo
  const subtituloFinal = propuesta ? propuesta.subtitulo : subtitulo

  useEffect(() => {
    try {
      localStorage.setItem(GUARDADO, JSON.stringify({ tipo, producto, posicion, zoom, calido }))
    } catch {
      /* sin localStorage: no pasa nada */
    }
  }, [tipo, producto, posicion, zoom, calido])

  useEffect(() => {
    cargarFuentes()
    cargarLogo().then((l) => (logoRef.current = l))
  }, [])

  // Carga la foto o el video elegido.
  useEffect(() => {
    mediaRef.current = null
    if (!archivo) return
    if (archivo.esVideo) {
      const v = document.createElement('video')
      v.src = archivo.url
      v.muted = true
      v.loop = true
      v.playsInline = true
      v.setAttribute('playsinline', '')
      v.onloadeddata = () => {
        mediaRef.current = v
        v.play().catch(() => {})
      }
      v.onerror = () => setEstado((e) => ({ ...e, error: 'No se pudo abrir ese video.' }))
    } else {
      const img = new Image()
      img.onload = () => (mediaRef.current = img)
      img.onerror = () => setEstado((e) => ({ ...e, error: 'No se pudo abrir esa foto. Si es HEIC del iPhone, probá desde Safari o mandala como JPG.' }))
      img.src = archivo.url
    }
    inicioRef.current = performance.now()
  }, [archivo])

  const opcionesRef = useRef({})
  useEffect(() => {
    opcionesRef.current = { plantilla, titulo: tituloFinal, subtitulo: subtituloFinal, posicion, zoom, calido }
  })

  // Vista previa en vivo, con el zoom y la entrada del texto en loop.
  useEffect(() => {
    let raf
    const loop = () => {
      const c = canvasRef.current
      if (c && !estado.trabajando && mediaRef.current) {
        const v = mediaRef.current
        const esVideo = v instanceof HTMLVideoElement
        const dur = esVideo ? Math.min(v.duration || DUR_FOTO, DUR_MAX_VIDEO) : DUR_FOTO
        const t = esVideo ? v.currentTime : ((performance.now() - inicioRef.current) / 1000) % DUR_FOTO
        dibujarHistoria(c.getContext('2d'), { ...opcionesRef.current, media: v, logo: logoRef.current, t, dur })
      }
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [estado.trabajando])

  const cargarArchivo = (f) => {
    if (!f) return
    if (!f.type.startsWith('image/') && !f.type.startsWith('video/')) {
      setEstado({ trabajando: false, progreso: 0, error: 'Tiene que ser una foto o un video.' })
      return
    }
    if (archivo?.url) URL.revokeObjectURL(archivo.url)
    if (salida?.url) URL.revokeObjectURL(salida.url)
    setSalida(null)
    setEstado({ trabajando: false, progreso: 0, error: '' })
    setArchivo({ url: URL.createObjectURL(f), esVideo: f.type.startsWith('video/'), nombre: f.name })
  }

  const elegirPropuesta = (i) => {
    setElegida(i)
    setEditando(false)
  }

  const otrasIdeas = () => setDesde((d) => (d + 4) % Math.max(1, propuestas.length))

  const nombreSalida = (ext) => {
    const base = (tituloFinal || 'historia').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
    return `sanzo-${base || 'historia'}.${ext}`
  }

  const generaVideo = archivo?.esVideo || zoom
  const sinVideo = !formatoVideo()

  const armar = async () => {
    const media = mediaRef.current
    if (!media) return
    if (salida?.url) URL.revokeObjectURL(salida.url)
    setSalida(null)
    const c = document.createElement('canvas')
    c.width = ANCHO
    c.height = ALTO
    const ctx = c.getContext('2d')
    const base = { ...opcionesRef.current, media, logo: logoRef.current }
    // Foto sin zoom (o navegador que no graba video) → imagen quieta JPG. Lo demás → video MP4.
    if (!archivo.esVideo && (!zoom || sinVideo)) {
      dibujarHistoria(ctx, { ...base, t: 1, animarTexto: false })
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95))
      setSalida({ blob, url: URL.createObjectURL(blob), nombre: nombreSalida('jpg'), esVideo: false })
      return
    }
    const dur = archivo.esVideo ? Math.min(media.duration || DUR_FOTO, DUR_MAX_VIDEO) : DUR_FOTO
    setEstado({ trabajando: true, progreso: 0, error: '' })
    try {
      if (archivo.esVideo) {
        media.loop = false
        media.pause()
      }
      const blob = await grabarVideo({
        canvas: c,
        dur,
        video: archivo.esVideo ? media : null,
        draw: (t) => dibujarHistoria(ctx, { ...base, t, dur }),
        onProgreso: (p) => setEstado((e) => ({ ...e, progreso: p })),
      })
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
      setSalida({ blob, url: URL.createObjectURL(blob), nombre: nombreSalida(ext), esVideo: true })
      setEstado({ trabajando: false, progreso: 1, error: '' })
    } catch (err) {
      setEstado({ trabajando: false, progreso: 0, error: err.message || 'No se pudo armar.' })
    } finally {
      if (archivo.esVideo) {
        media.loop = true
        media.play().catch(() => {})
      }
    }
  }

  const compartir = async () => {
    if (!salida) return
    const file = new File([salida.blob], salida.nombre, { type: salida.blob.type })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (e) {
        if (e?.name === 'AbortError') return
      }
    }
    const a = document.createElement('a')
    a.href = salida.url
    a.download = salida.nombre
    a.click()
  }

  const hacerOtra = () => {
    if (archivo?.url) URL.revokeObjectURL(archivo.url)
    if (salida?.url) URL.revokeObjectURL(salida.url)
    setArchivo(null)
    setSalida(null)
    setNombre('')
    setEstado({ trabajando: false, progreso: 0, error: '' })
    setTimeout(() => inputRef.current?.click(), 50)
  }

  const onDrop = (e) => {
    e.preventDefault()
    setArrastrando(false)
    cargarArchivo(e.dataTransfer.files?.[0])
  }

  const etiquetaBoton = estado.trabajando
    ? `Armando… ${Math.round(estado.progreso * 100)}%`
    : generaVideo && !sinVideo
      ? 'Armar historia'
      : 'Armar historia (foto)'

  return (
    <div className="hst">
      <input ref={inputRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { cargarArchivo(e.target.files?.[0]); e.target.value = '' }} />

      {/* ---------- Vista previa (es también el botón para subir) ---------- */}
      <div className="hst-vista">
        <div
          className={`hst-tel ${!archivo ? 'vacio' : ''} ${arrastrando ? 'arrastrando' : ''}`}
          onClick={() => !archivo && inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setArrastrando(true) }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={onDrop}
          role={!archivo ? 'button' : undefined}
          tabIndex={!archivo ? 0 : undefined}
          onKeyDown={(e) => !archivo && (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        >
          <canvas ref={canvasRef} width={ANCHO} height={ALTO} style={{ opacity: archivo ? 1 : 0 }} />
          {!archivo && (
            <div className="hst-subir">
              <span className="hst-subir-icono"><IconCamera /></span>
              <strong>Subí una foto o un video</strong>
              <span>Tocá acá o arrastralo</span>
            </div>
          )}
          {estado.trabajando && (
            <div className="hst-armando">
              <div className="hst-barra"><span style={{ width: `${Math.round(estado.progreso * 100)}%` }} /></div>
              <span>Armando tu historia…</span>
            </div>
          )}
        </div>
        {archivo && !estado.trabajando && (
          <button type="button" className="hst-cambiar" onClick={() => inputRef.current?.click()}>
            Cambiar foto o video
          </button>
        )}
      </div>

      {/* ---------- Controles ---------- */}
      <div className="hst-panel">
        <section className="hst-bloque">
          <div className="hst-titulo">¿Qué querés mostrar?</div>
          <div className="hst-tipos">
            {TIPOS.map((t) => (
              <button key={t.value} type="button" className={`hst-tipo ${tipo === t.value ? 'on' : ''}`} onClick={() => { setTipo(t.value); setDesde(0); setElegida(0) }}>
                <span className="hst-emoji">{EMOJI[t.value]}</span>
                {t.label}
              </button>
            ))}
          </div>
        </section>

        <section className="hst-bloque">
          <div className="hst-titulo">Producto</div>
          <div className="hst-scroll">
            {PRODUCTOS.map((p) => (
              <button key={p.value} type="button" className={`hst-pill ${producto === p.value ? 'on' : ''}`} onClick={() => setProducto(p.value)}>
                {p.nombre}
              </button>
            ))}
          </div>
          {(tipo === 'cliente' || tipo === 'produccion') && (
            <input className="input hst-nombre" placeholder="Nombre del perro (opcional)" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          )}
        </section>

        <section className="hst-bloque">
          <div className="hst-titulo hst-titulo-fila">
            <span><IconSparkle style={{ width: 14, height: 14 }} /> Elegí el texto</span>
            {propuestas.length > 4 && (
              <button type="button" className="hst-link" onClick={otrasIdeas}>
                <IconRefresh style={{ width: 13, height: 13 }} /> Otras ideas
              </button>
            )}
          </div>
          <div className="hst-props">
            {visibles.map((p) => (
              <button key={p.i} type="button" className={`hst-prop ${elegida === p.i && !editando ? 'on' : ''}`} onClick={() => elegirPropuesta(p.i)}>
                <strong>{p.titulo}</strong>
                <span>{p.subtitulo}</span>
              </button>
            ))}
          </div>
          {!editando ? (
            <button type="button" className="hst-link" onClick={() => { setTitulo(tituloFinal); setSubtitulo(subtituloFinal); setEditando(true); setElegida(-1) }}>
              ✏️ Escribir mi propio texto
            </button>
          ) : (
            <div className="hst-editar">
              <input className="input" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Título" autoFocus />
              <input className="input" value={subtitulo} onChange={(e) => setSubtitulo(e.target.value)} placeholder="Subtítulo" />
            </div>
          )}
        </section>

        <section className="hst-bloque">
          <div className="hst-titulo">Ajustes</div>
          <div className="hst-ajustes">
            <div className="hst-seg">
              <button type="button" className={posicion === 'arriba' ? 'on' : ''} onClick={() => setPosicion('arriba')}>Texto arriba</button>
              <button type="button" className={posicion === 'abajo' ? 'on' : ''} onClick={() => setPosicion('abajo')}>Texto abajo</button>
            </div>
            <button type="button" className={`hst-toggle ${zoom ? 'on' : ''}`} onClick={() => setZoom((z) => !z)}>🔍 Zoom lento</button>
            <button type="button" className={`hst-toggle ${calido ? 'on' : ''}`} onClick={() => setCalido((c) => !c)}>☀️ Cálido</button>
          </div>
        </section>

        {estado.error && <div className="hst-error">{estado.error}</div>}

        {/* ---------- Acción principal (fija abajo en el celu) ---------- */}
        <div className="hst-accion">
          {!salida ? (
            <>
              <button type="button" className="btn btn-primary hst-cta" disabled={!archivo || estado.trabajando} onClick={armar}>
                {etiquetaBoton}
              </button>
              <div className="hst-nota">
                {!archivo
                  ? 'Primero subí la foto o el video.'
                  : estado.trabajando
                    ? 'Se arma en tiempo real: dejá esta pantalla abierta.'
                    : generaVideo && !sinVideo
                      ? `Sale un video MP4 9:16 de ${archivo.esVideo ? 'la duración del video' : '6 segundos'}.`
                      : 'Sale una foto JPG 9:16.'}
              </div>
            </>
          ) : (
            <div className="hst-listo">
              <div className="hst-listo-cab">✅ ¡Lista!</div>
              <button type="button" className="btn btn-primary hst-cta" onClick={compartir}>
                <IconDownload style={{ width: 16, height: 16 }} /> Compartir a IG / bajar
              </button>
              <div className="hst-listo-acciones">
                <button type="button" className="hst-link" onClick={armar}>Volver a armar</button>
                <button type="button" className="hst-link" onClick={hacerOtra}>Hacer otra</button>
              </div>
              <div className="hst-nota">
                La música la ponés en IG.{salida.nombre.endsWith('webm') && ' Este navegador la grabó en WebM: si IG no la toma, armala desde el celu.'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
