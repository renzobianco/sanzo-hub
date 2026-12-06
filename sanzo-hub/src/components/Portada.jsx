// Portada del Inicio: fondos que se van pasando (fotos, videos subidos y videos de YouTube).
// Cada socio tiene su propia lista en settings.portada[socio] = { slides, seg, segVideo }.
// La foto del equipo de siempre (settings.coverImage) sigue siendo un fondo más de la lista.
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../context/AppContext.jsx'
import { Modal } from './ui/Primitives.jsx'
import { IconChevronLeft, IconChevronRight, IconPlus, IconTrash, IconSettings, IconUpload, IconSparkle } from './ui/Icons.jsx'
import { uploadContentMedia, deleteContentMedia } from '../lib/supabase.js'
import { fileToDataUrl } from './ui/ImageUpload.jsx'

const yt = (id) => ({ type: 'youtube', ytId: id })
const ytImg = (id, titulo) => ({ type: 'image', url: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, titulo })

// Pack motivacional: videos e imágenes tomadas de los videos (miniaturas de YouTube).
export const PACK_MOTIVACION = [
  { ...yt('TNeIwjhjJrc'), titulo: 'Rocky · todos los entrenamientos' },
  { ...ytImg('_YYmfM2TfUA'), titulo: 'Rocky · en la escalinata' },
  { ...yt('WlVxhQAgXro'), titulo: 'Naruto · el chico que llegó a Hokage' },
  { ...ytImg('uqKedIzviNc'), titulo: 'Rocky IV · el gimnasio' },
  { ...yt('vMo4YG42qNk'), titulo: 'Rocky II · entrenamiento' },
  { ...ytImg('Nhuk4NxsIbo'), titulo: 'Naruto' },
  { ...yt('wn4Hmy3rzQ4'), titulo: 'Rock Lee · perseverancia' },
  { ...ytImg('TuTOzEYtgzQ'), titulo: 'Rocky Balboa (2006)' },
  { ...yt('azhzBF--Gw4'), titulo: 'Naruto · el poder de un fracasado' },
  { ...ytImg('NfVUrG2wNG0'), titulo: 'Rocky y Apollo' },
  { ...yt('4WDb2NkcZBg'), titulo: 'Rocky III · con Apollo' },
  { ...ytImg('hZ8S8vb0_5M'), titulo: 'Naruto · manga' },
  { ...ytImg('A_hLdPRsssE'), titulo: 'Rocky IV · Rusia' },
]

const uid = () => Math.random().toString(36).slice(2, 10)
const conId = (s) => ({ id: uid(), ...s })

export function ytIdDe(link) {
  const m = String(link || '').match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/)
  return m ? m[1] : null
}

function slideDeLink(link) {
  const url = String(link || '').trim()
  if (!url) return null
  const id = ytIdDe(url)
  if (id) return { type: 'youtube', ytId: id, titulo: 'Video de YouTube' }
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return { type: 'video', url, titulo: 'Video' }
  if (/^https?:\/\//i.test(url)) return { type: 'image', url, titulo: 'Imagen' }
  return null
}

const miniatura = (s) => (s.type === 'youtube' ? `https://i.ytimg.com/vi/${s.ytId}/mqdefault.jpg` : s.type === 'image' ? s.url : null)

// Video de YouTube de fondo: sin sonido, sin controles, en loop, recortado para llenar el banner.
function FondoYouTube({ ytId, conSonido }) {
  const ref = useRef(null)
  // El primer src respeta el sonido elegido (así un video nuevo arranca ya con sonido si estaba prendido);
  // después se prende y apaga por mensajes, sin recargar el video.
  const [muteInicial] = useState(conSonido ? 0 : 1)
  const src = `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=${muteInicial}&controls=0&loop=1&playlist=${ytId}&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1`
  const aplicar = () => {
    const w = ref.current?.contentWindow
    if (!w) return
    const cmd = (func, args = []) => w.postMessage(JSON.stringify({ event: 'command', func, args }), '*')
    if (conSonido) {
      cmd('unMute')
      cmd('setVolume', [70])
    } else cmd('mute')
  }
  useEffect(() => {
    aplicar()
    const t = setTimeout(aplicar, 400)
    return () => clearTimeout(t)
  }, [conSonido]) // eslint-disable-line react-hooks/exhaustive-deps
  return <iframe ref={ref} className="portada-yt" src={src} title="Fondo" allow="autoplay; encrypted-media" tabIndex={-1} onLoad={() => setTimeout(aplicar, 300)} />
}

function Fondo({ slide, activo, conSonido, onTermino }) {
  const vref = useRef(null)
  useEffect(() => {
    const v = vref.current
    if (!v) return
    if (activo) {
      v.currentTime = 0
      v.play().catch(() => {})
    } else v.pause()
  }, [activo])
  useEffect(() => {
    if (vref.current) vref.current.muted = !conSonido
  }, [conSonido])
  if (slide.type === 'youtube') return activo ? <FondoYouTube ytId={slide.ytId} conSonido={conSonido} /> : <img src={miniatura(slide)} alt="" draggable={false} />
  if (slide.type === 'video') return <video ref={vref} src={slide.url} muted playsInline onEnded={onTermino} />
  return <img src={slide.url} alt="" draggable={false} />
}

export default function Portada({ titulo }) {
  const { state, updateSettings } = useApp()
  const { settings } = state
  const user = settings.currentUser
  const conf = settings.portada?.[user] || {}
  const guardar = (patch) => updateSettings({ portada: { ...(settings.portada || {}), [user]: { ...conf, ...patch } } })

  // Si nunca tocó nada, arranca con la foto del equipo sola (como antes).
  const slides = useMemo(() => {
    if (Array.isArray(conf.slides)) return conf.slides
    return settings.coverImage ? [{ id: 'equipo', type: 'image', url: settings.coverImage, titulo: 'Foto del equipo' }] : []
  }, [conf.slides, settings.coverImage])
  const seg = conf.seg || 8
  const segVideo = conf.segVideo || 30

  const [i, setI] = useState(0)
  const [pausa, setPausa] = useState(false)
  const [sonido, setSonido] = useState(false)
  const [editando, setEditando] = useState(false)
  const [grande, setGrande] = useState(null)
  const actual = slides[i % Math.max(slides.length, 1)]

  useEffect(() => {
    if (i >= slides.length && slides.length) setI(0)
  }, [slides.length, i])

  const pasar = (d = 1) => slides.length && setI((x) => (x + d + slides.length) % slides.length)

  useEffect(() => {
    if (pausa || grande || slides.length < 2 || !actual) return
    // Los videos subidos pasan al terminar (como mucho segVideo); el resto por tiempo.
    const ms = (actual.type === 'image' ? seg : segVideo) * 1000
    const t = setTimeout(() => pasar(1), ms)
    return () => clearTimeout(t)
  }, [i, pausa, grande, slides.length, seg, segVideo, actual?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const esVideo = actual && actual.type !== 'image'

  // Deslizar: arrastrar con el mouse o pasar dos dedos de costado en el touchpad. No abre la pantalla completa.
  const gesto = useRef({ x: null, movio: false, rueda: 0, ultimo: 0 })
  const onPointerDown = (e) => {
    if (e.target.closest('button')) return
    gesto.current.x = e.clientX
    gesto.current.movio = false
  }
  const onPointerMove = (e) => {
    const g = gesto.current
    if (g.x == null) return
    if (Math.abs(e.clientX - g.x) > 12) g.movio = true
  }
  const onPointerUp = (e) => {
    const g = gesto.current
    if (g.x == null) return
    const dx = e.clientX - g.x
    g.x = null
    if (Math.abs(dx) > 50) pasar(dx < 0 ? 1 : -1)
  }
  const onWheel = (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
    const g = gesto.current
    const ahora = Date.now()
    if (ahora - g.ultimo < 700) return
    g.rueda += e.deltaX
    if (Math.abs(g.rueda) > 60) {
      pasar(g.rueda > 0 ? 1 : -1)
      g.rueda = 0
      g.ultimo = ahora
    }
  }
  const onClickPortada = (e) => {
    if (gesto.current.movio) {
      gesto.current.movio = false
      return
    }
    if (actual && !e.target.closest('button, .modal-backdrop')) setGrande(actual)
  }

  return (
    <div className="cover portada" onClick={onClickPortada} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={() => (gesto.current.x = null)} onWheel={onWheel} style={{ cursor: actual ? 'pointer' : undefined }} title={actual ? 'Ver en pantalla completa' : undefined}>
      {slides.length === 0 ? (
        <button className="portada-vacia" onClick={() => setEditando(true)}>
          <IconSparkle /> Elegí fondos para la portada (fotos, videos, Rocky, Naruto…)
        </button>
      ) : (
        slides.map((s, k) => (
          <div key={s.id} className={`portada-capa ${k === i ? 'on' : ''}`}>
            {(k === i || k === (i + 1) % slides.length) && <Fondo slide={s} activo={k === i} conSonido={sonido && k === i} onTermino={() => pasar(1)} />}
          </div>
        ))
      )}
      {slides.length > 0 && <div className="portada-sombra" />}
      {slides.length > 0 && (
        <div className="cover-overlay">
          <h2>{titulo}</h2>
        </div>
      )}
      {slides.length > 1 && (
        <>
          <button className="portada-lado izq" onClick={() => pasar(-1)} aria-label="Anterior" title="Anterior">
            <IconChevronLeft />
          </button>
          <button className="portada-lado der" onClick={() => pasar(1)} aria-label="Siguiente" title="Siguiente">
            <IconChevronRight />
          </button>
        </>
      )}
      {esVideo && (
        <button className={`portada-sonido ${sonido ? 'on' : ''}`} onClick={() => setSonido((x) => !x)} title={sonido ? 'Sacarle el sonido' : 'Escuchar este video'}>
          {sonido ? '🔊' : '🔇'}
        </button>
      )}
      {slides.length > 0 && (
        <div className="portada-controles">
          {slides.length > 1 && (
            <button onClick={() => setPausa((p) => !p)} title={pausa ? 'Seguir pasando' : 'Dejar este fijo'} className="txt">
              {pausa ? '▶' : '❚❚'}
            </button>
          )}
          <button onClick={() => setEditando(true)} title="Elegir fondos" className="txt ancho">
            <IconSettings /> Fondos
          </button>
        </div>
      )}
      {slides.length > 1 && (
        <div className="portada-puntos">
          {slides.map((s, k) => (
            <button key={s.id} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-label={s.titulo || `Fondo ${k + 1}`} />
          ))}
        </div>
      )}
      {grande && <PantallaCompleta slide={grande} onClose={() => setGrande(null)} />}
      <EditorFondos open={editando} onClose={() => setEditando(false)} slides={slides} seg={seg} segVideo={segVideo} guardar={guardar} coverImage={settings.coverImage} />
    </div>
  )
}

// Al tocar el banner: el fondo en pantalla completa, con sonido y controles.
function PantallaCompleta({ slide, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    el?.requestFullscreen?.().catch(() => {})
    const onKey = (e) => e.key === 'Escape' && onClose()
    // Si sale del modo pantalla completa del navegador (Esc), se cierra todo.
    const onFs = () => !document.fullscreenElement && onClose()
    document.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFs)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFs)
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    }
  }, [onClose])
  return createPortal(
    <div ref={ref} className="portada-grande" onClick={(e) => e.stopPropagation()}>
      {slide.type === 'youtube' && <iframe src={`https://www.youtube.com/embed/${slide.ytId}?autoplay=1&rel=0&modestbranding=1&playsinline=1`} title={slide.titulo || 'Video'} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />}
      {slide.type === 'video' && <video src={slide.url} controls autoPlay playsInline />}
      {slide.type === 'image' && <img src={slide.url} alt="" />}
      <button className="portada-grande-cerrar" onClick={onClose} title="Cerrar (Esc)">
        ✕
      </button>
    </div>,
    document.body,
  )
}

function EditorFondos({ open, onClose, slides, seg, segVideo, guardar, coverImage }) {
  const [link, setLink] = useState('')
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef(null)
  const setSlides = (next) => guardar({ slides: next })

  const yaEsta = (s) => slides.some((x) => (s.ytId ? x.ytId === s.ytId : x.url === s.url))
  const faltanDelPack = PACK_MOTIVACION.filter((s) => !yaEsta(s))

  const agregarLink = () => {
    const s = slideDeLink(link)
    if (!s) return setError('Pegá un link de YouTube, de una imagen o de un video .mp4')
    setError('')
    setSlides([...slides, conId(s)])
    setLink('')
  }

  const subir = async (e) => {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (!files.length) return
    setSubiendo(true)
    setError('')
    const nuevos = []
    for (const f of files) {
      try {
        if (f.type.startsWith('video/')) nuevos.push(conId({ type: 'video', url: await uploadContentMedia(f), titulo: f.name }))
        else {
          // Las imágenes se achican antes de subir para que la portada cargue rápido.
          const data = await fileToDataUrl(f, 1800)
          const blob = await (await fetch(data)).blob()
          const archivo = new File([blob], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: blob.type || 'image/jpeg' })
          nuevos.push(conId({ type: 'image', url: await uploadContentMedia(archivo), titulo: f.name }))
        }
      } catch (err) {
        setError(err?.message || 'No se pudo subir uno de los archivos')
      }
    }
    if (nuevos.length) setSlides([...slides, ...nuevos])
    setSubiendo(false)
  }

  const quitar = (s) => {
    setSlides(slides.filter((x) => x.id !== s.id))
    if (s.id !== 'equipo' && s.url !== coverImage) deleteContentMedia(s.url)
  }
  const mover = (k, d) => {
    const j = k + d
    if (j < 0 || j >= slides.length) return
    const next = [...slides]
    ;[next[k], next[j]] = [next[j], next[k]]
    setSlides(next)
  }

  return (
    <Modal open={open} onClose={onClose} title="Fondos de la portada" subtitle="Se van pasando solos. Solo cambia tu Inicio, el de tu socio queda como está.">
      <div className="portada-editor">
        <div className="portada-lista">
          {slides.length === 0 && <p className="muted">Todavía no hay fondos.</p>}
          {slides.map((s, k) => (
            <div key={s.id} className="portada-item">
              <div className="portada-mini">
                {miniatura(s) ? <img src={miniatura(s)} alt="" /> : <video src={s.url} muted />}
                {s.type !== 'image' && <span className="tag">{s.type === 'youtube' ? 'YouTube' : 'Video'}</span>}
              </div>
              <span className="portada-nombre">{s.titulo || (s.type === 'image' ? 'Imagen' : 'Video')}</span>
              <div className="portada-item-acc">
                <button className="btn btn-icon btn-sm" onClick={() => mover(k, -1)} disabled={k === 0} title="Antes">
                  <IconChevronLeft />
                </button>
                <button className="btn btn-icon btn-sm" onClick={() => mover(k, 1)} disabled={k === slides.length - 1} title="Después">
                  <IconChevronRight />
                </button>
                <button className="btn btn-icon btn-sm" onClick={() => quitar(s)} title="Sacar">
                  <IconTrash />
                </button>
              </div>
            </div>
          ))}
        </div>

        {faltanDelPack.length > 0 && (
          <button className="btn btn-soft" onClick={() => setSlides([...slides, ...faltanDelPack.map(conId)])}>
            <IconSparkle /> Sumar pack motivacional (Rocky y Naruto, {faltanDelPack.length})
          </button>
        )}

        <div className="portada-agregar">
          <input className="input" placeholder="Pegá un link de YouTube, de una imagen o de un .mp4" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && agregarLink()} />
          <button className="btn btn-primary" onClick={agregarLink} disabled={!link.trim()}>
            <IconPlus /> Agregar
          </button>
          <button className="btn btn-soft" onClick={() => fileRef.current?.click()} disabled={subiendo}>
            <IconUpload /> {subiendo ? 'Subiendo…' : 'Subir fotos o videos'}
          </button>
          <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden-input" onChange={subir} />
        </div>
        {error && <p className="portada-error">{error}</p>}

        <div className="portada-tiempos">
          <label>
            Cada foto dura
            <select className="input" value={seg} onChange={(e) => guardar({ seg: Number(e.target.value) })}>
              {[5, 8, 12, 20, 30, 60].map((n) => (
                <option key={n} value={n}>
                  {n} s
                </option>
              ))}
            </select>
          </label>
          <label>
            Cada video dura
            <select className="input" value={segVideo} onChange={(e) => guardar({ segVideo: Number(e.target.value) })}>
              {[15, 30, 45, 60, 120, 300].map((n) => (
                <option key={n} value={n}>
                  {n < 60 ? `${n} s` : `${n / 60} min`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    </Modal>
  )
}
