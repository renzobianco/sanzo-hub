// Portada del Inicio: fondos que se van pasando (fotos, videos subidos y videos de YouTube).
// Cada socio tiene su propia lista en settings.portada[socio] = { slides, seg, segVideo }.
// La foto del equipo de siempre (settings.coverImage) sigue siendo un fondo más de la lista.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../context/AppContext.jsx'
import { Modal } from './ui/Primitives.jsx'
import { IconChevronLeft, IconChevronRight, IconPlus, IconTrash, IconSettings, IconUpload, IconSparkle, IconExpand } from './ui/Icons.jsx'
import { uploadContentMedia, deleteContentMedia } from '../lib/supabase.js'
import { fileToDataUrl } from './ui/ImageUpload.jsx'
import { bannerConSonido } from './Musica.jsx'
import { colorDe, aplicarColores, aplicarFondoHub, sincronizarFondoHub } from '../lib/coloresFondo.js'

const yt = (id) => ({ type: 'youtube', ytId: id })
// Si una foto es un cuadro de un video de YouTube, devuelve el id del video.
const ytDeImagen = (s) => (s?.type === 'image' && String(s.url || '').match(/i\.ytimg\.com\/vi\/([A-Za-z0-9_-]{11})\//)?.[1]) || null
// Cuadro del medio del video (maxres1/2/3 = cuadros automáticos de YouTube, sin textos ni logos encima).
const ytCuadro = (id, n) => ({ type: 'image', url: `https://i.ytimg.com/vi/${id}/maxres${n}.jpg` })
const ytImg = (id, titulo) => ({
  type: 'image',
  url: `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
  titulo,
})

// Solo imágenes nítidas: YouTube da como mucho 1280x720; se sacaron las que estaban estiradas de videos de baja calidad.
// Pack motivacional: videos e imágenes tomadas de los videos (miniaturas de YouTube).
export const PACK_MOTIVACION = [
  { ...yt('TNeIwjhjJrc'), titulo: 'Rocky · todos los entrenamientos' },
  { ...ytImg('_YYmfM2TfUA'), titulo: 'Rocky · en la escalinata' },
  { ...yt('WlVxhQAgXro'), titulo: 'Naruto · el chico que llegó a Hokage' },
  { ...ytImg('uqKedIzviNc'), titulo: 'Rocky IV · el gimnasio' },
  { ...yt('vMo4YG42qNk'), titulo: 'Rocky II · entrenamiento' },
  { ...yt('wn4Hmy3rzQ4'), titulo: 'Rock Lee · perseverancia' },
  { ...ytImg('TuTOzEYtgzQ'), titulo: 'Rocky Balboa (2006)' },
  { ...yt('azhzBF--Gw4'), titulo: 'Naruto · el poder de un fracasado' },
  { ...yt('4WDb2NkcZBg'), titulo: 'Rocky III · con Apollo' },
  { ...ytImg('hZ8S8vb0_5M'), titulo: 'Naruto · manga' },
  { ...ytImg('A_hLdPRsssE'), titulo: 'Rocky IV · Rusia' },
  { ...ytCuadro('URYMlvuKx8s', 2), titulo: 'Rocky · brazos arriba' },
  { ...ytCuadro('LbTGR7tHV_k', 3), titulo: 'Sasuke' },
  { ...ytCuadro('URYMlvuKx8s', 1), titulo: 'Rocky · entrenando al amanecer' },
  { ...ytCuadro('sTC0kIVcgVk', 2), titulo: 'Naruto · modo sabio' },
  { ...ytCuadro('0zNyeQBU1Bs', 2), titulo: 'Minato · rasengan' },
  { ...ytCuadro('Ga3C5aGS1W4', 1), titulo: 'Naruto · seis caminos' },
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

// Escucha el segundo en que va un iframe de YouTube (enablejsapi=1 + "listening").
function useTiempoYouTube(ref, onTiempo, onInfo) {
  useEffect(() => {
    const onMsg = (e) => {
      if (!ref.current || e.source !== ref.current.contentWindow) return
      try {
        const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
        const t = d?.info?.currentTime
        if (typeof t === 'number') onTiempo?.(t)
        if (d?.info) onInfo?.(d.info)
      } catch {
        /* mensajes que no son de YouTube */
      }
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [ref, onTiempo, onInfo])
}
const ytCmd = (ref, func, args = []) => ref.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*')
const ytEscuchar = (ref) => ref.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'portada', channel: 'widget' }), '*')

// Video de YouTube de fondo: sin sonido, sin controles, en loop, recortado para llenar el banner.
function FondoYouTube({ ytId, conSonido, pausado, salto, onTiempo, hastaElFinal, onTermino }) {
  const ref = useRef(null)
  // El primer src respeta el sonido elegido (así un video nuevo arranca ya con sonido si estaba prendido);
  // después se prende y apaga por mensajes, sin recargar el video.
  const [muteInicial] = useState(conSonido ? 0 : 1)
  const src = `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=${muteInicial}&controls=0${hastaElFinal ? '' : `&loop=1&playlist=${ytId}`}&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1`
  const quiereSonido = useRef(conSonido)
  quiereSonido.current = conSonido
  // YouTube vuelve a mutear solo cuando el video se repite (loop) o recarga: cada vez que avisa
  // que está muteado y queríamos sonido (o al revés), se vuelve a aplicar lo elegido.
  const terminoRef = useRef(onTermino)
  terminoRef.current = onTermino
  const hastaRef = useRef(hastaElFinal)
  hastaRef.current = hastaElFinal
  // Hasta que el video arranca se ve su imagen (si no, el banner queda negro un segundo).
  const [listo, setListo] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setListo(true), 6000)
    return () => clearTimeout(t)
  }, [])
  const onInfo = useCallback((info) => {
    if (info.playerState === 1) setListo(true)
    // Con loop, YouTube avisa "terminó" un instante al repetirse: solo cuenta si va hasta el final.
    if (info.playerState === 0 && hastaRef.current) terminoRef.current?.()
    if (typeof info.muted !== 'boolean') return
    if (quiereSonido.current && info.muted) {
      ytCmd(ref, 'unMute')
      ytCmd(ref, 'setVolume', [70])
    } else if (!quiereSonido.current && !info.muted) ytCmd(ref, 'mute')
  }, [])
  useTiempoYouTube(ref, onTiempo, onInfo)
  const aplicar = () => {
    if (conSonido) {
      ytCmd(ref, 'unMute')
      ytCmd(ref, 'setVolume', [70])
    } else ytCmd(ref, 'mute')
  }
  useEffect(() => {
    aplicar()
    const t = setTimeout(aplicar, 400)
    return () => clearTimeout(t)
  }, [conSonido]) // eslint-disable-line react-hooks/exhaustive-deps
  // Mientras está en pantalla completa, el de atrás se pausa; al volver sigue desde donde quedó el grande.
  useEffect(() => {
    ytCmd(ref, pausado ? 'pauseVideo' : 'playVideo')
  }, [pausado])
  useEffect(() => {
    if (salto) {
      ytCmd(ref, 'seekTo', [salto.t, true])
      ytCmd(ref, 'playVideo')
    }
  }, [salto])
  return (
    <>
      {!listo && <img className="portada-yt-mini" src={`https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`} alt="" draggable={false} />}
      <iframe
        ref={ref}
        style={{ opacity: listo ? 1 : 0 }}
        className="portada-yt"
        src={src}
        title="Fondo"
        allow="autoplay; encrypted-media"
        tabIndex={-1}
        onLoad={() =>
          setTimeout(() => {
            ytEscuchar(ref)
            aplicar()
          }, 300)
        }
      />
    </>
  )
}

// Imagen que se acomoda sola: si al recortarla se perdería mucho (por ejemplo una captura muy ancha
// o muy alta), se muestra entera con la misma imagen borrosa de fondo; si no, llena el banner.
function FondoImagen({ url, cajaRatio, onRatio, abierto }) {
  const [ratio, setRatio] = useState(0)
  const visible = ratio && cajaRatio ? Math.min(ratio / cajaRatio, cajaRatio / ratio) : 1
  // Achicado (franja): siempre llena el banner, sin bordes borrosos.
  const entera = abierto && visible < 0.72
  return (
    <div className="portada-img">
      {entera && <img className="borrosa" src={url} alt="" draggable={false} />}
      <img
        src={url}
        alt=""
        draggable={false}
        style={{ objectFit: entera ? 'contain' : 'cover' }}
        onLoad={(e) => {
          const r = e.currentTarget.naturalWidth / e.currentTarget.naturalHeight
          if (r) {
            setRatio(r)
            onRatio?.(r)
          }
        }}
      />
    </div>
  )
}

function Fondo({ slide, activo, repetir, conSonido, onTermino, pausado, salto, onTiempo, cajaRatio, onRatio, abierto, hastaElFinal }) {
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
  useEffect(() => {
    const v = vref.current
    if (!v || !activo) return
    if (pausado) v.pause()
    else v.play().catch(() => {})
  }, [pausado]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (salto && vref.current && activo) vref.current.currentTime = salto.t
  }, [salto]) // eslint-disable-line react-hooks/exhaustive-deps
  if (slide.type === 'youtube')
    return activo ? (
      <FondoYouTube
        ytId={slide.ytId}
        hastaElFinal={hastaElFinal}
        onTermino={onTermino}
        conSonido={conSonido}
        pausado={pausado}
        salto={salto}
        onTiempo={onTiempo}
      />
    ) : (
      <img src={miniatura(slide)} alt="" draggable={false} />
    )
  if (slide.type === 'video')
    return (
      <video
        ref={vref}
        src={slide.url}
        muted
        playsInline
        loop={!!repetir}
        onEnded={onTermino}
        onTimeUpdate={(e) => activo && onTiempo?.(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => e.currentTarget.videoWidth && onRatio?.(e.currentTarget.videoWidth / e.currentTarget.videoHeight)}
      />
    )
  return <FondoImagen url={slide.url} cajaRatio={cajaRatio} onRatio={onRatio} abierto={abierto} />
}

export default function Portada({ titulo }) {
  const { state, updateSettings } = useApp()
  const { settings } = state
  const user = settings.currentUser
  const conf = settings.portada?.[user] || {}
  // Lo último que tocó en esta compu manda unos segundos, así un aviso atrasado de la base
  // (de un guardado anterior) no le vuelve a poner un fondo que acaba de sacar.
  const ultimo = useRef(null)
  const [, refrescar] = useState(0)
  const reciente = ultimo.current && Date.now() - ultimo.current.t < 5000 ? ultimo.current.conf : null
  const confVista = reciente || conf
  const guardar = (patch) => {
    const next = { ...confVista, ...patch }
    ultimo.current = { conf: next, t: Date.now() }
    setTimeout(() => refrescar((x) => x + 1), 5100)
    updateSettings({ portada: { ...(settings.portada || {}), [user]: next } })
  }

  // Si nunca tocó nada, arranca con la foto del equipo sola (como antes).
  const todos = useMemo(() => {
    if (Array.isArray(confVista.slides)) return confVista.slides
    return settings.coverImage
      ? [
          {
            id: 'equipo',
            type: 'image',
            url: settings.coverImage,
            titulo: 'Foto del equipo',
          },
        ]
      : []
  }, [confVista.slides, settings.coverImage])
  // "Dejar solo esta": se ve únicamente la elegida, sin pasar.
  const fijoId = confVista.fijo && todos.some((x) => x.id === confVista.fijo) ? confVista.fijo : null
  const slides = fijoId ? todos.filter((x) => x.id === fijoId) : todos
  const seg = confVista.seg ?? 8
  const segVideo = confVista.segVideo ?? 30

  // "Hasta que recargue": la foto queda fija; al volver a entrar arranca con la siguiente.
  const claveIdx = `sanzo_portada_idx_${user}`
  const [i, setI] = useState(() => {
    if ((confVista.seg ?? 8) !== 0) return 0
    const prev = Number(localStorage.getItem(claveIdx))
    return Number.isFinite(prev) && todos.length ? (prev + 1) % todos.length : 0
  })
  useEffect(() => {
    try {
      localStorage.setItem(claveIdx, String(i))
    } catch {
      /* nada */
    }
  }, [i, claveIdx])
  const [pausa, setPausa] = useState(false)
  const [sonido, setSonido] = useState(false)
  const [editando, setEditando] = useState(false)
  const [grande, setGrande] = useState(null)
  // Segundo en que va el video del banner, para que la pantalla completa siga desde ahí (y al revés al cerrar).
  const tiempo = useRef(0)
  const onTiempo = useCallback((t) => (tiempo.current = t), [])
  const [salto, setSalto] = useState(null)
  const abrirGrande = () =>
    actual &&
    setGrande({
      slide: actual,
      t: actual.type === 'image' ? 0 : tiempo.current,
    })
  const cerrarGrande = useCallback((t) => {
    setGrande(null)
    if (typeof t === 'number') setSalto({ t })
  }, [])
  const actual = slides[i % Math.max(slides.length, 1)]

  useEffect(() => {
    if (i >= slides.length && slides.length) setI(0)
  }, [slides.length, i])

  useEffect(() => {
    tiempo.current = 0
    setSalto(null)
  }, [i])

  const pasar = (d = 1) => slides.length && setI((x) => (x + d + slides.length) % slides.length)

  useEffect(() => {
    // Si está escuchando un video con sonido, no se pasa solo (se lo cortaría).
    if (pausa || grande || slides.length < 2 || !actual || (sonido && actual.type !== 'image')) return
    // Los videos subidos pasan al terminar (como mucho segVideo); el resto por tiempo.
    if (actual.type !== 'image' && segVideo === 0) return
    if (actual.type === 'image' && seg === 0) return // "Hasta que recargue" // "Hasta que termine": pasa cuando el video avisa que terminó
    const ms = (actual.type === 'image' ? seg : segVideo) * 1000
    const t = setTimeout(() => pasar(1), ms)
    return () => clearTimeout(t)
  }, [i, pausa, grande, sonido, slides.length, seg, segVideo, actual?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const esVideo = actual && actual.type !== 'image'

  // El banner arranca como franja, así los números se ven sin bajar. Con «Agrandar» queda grande en esta compu
  // (y ahí se achica al bajar, como siempre).
  const prefiereGrande = () => localStorage.getItem('sanzo_portada_grande') === '1'
  const caja = useRef(null)
  const [ancho, setAncho] = useState(0)
  const [altoVentana, setAltoVentana] = useState(window.innerHeight)
  useEffect(() => {
    const r = () => setAltoVentana(window.innerHeight)
    window.addEventListener('resize', r)
    return () => window.removeEventListener('resize', r)
  }, [])
  const [abierto, setAbierto] = useState(() => prefiereGrande() && (window.scrollY || 0) < 40)
  // Botón Agrandar/Achicar: si lo agranda a mano, queda grande aunque baje (hasta que lo achique).
  const fijo = useRef(false)
  const alternarTamano = () => {
    fijo.current = !abierto
    localStorage.setItem('sanzo_portada_grande', abierto ? '0' : '1')
    setAbierto(!abierto)
  }
  useEffect(() => {
    const el = caja.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setAncho(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  // Al bajar se achica. Para que vuelva a agrandarse no alcanza con subir: hay que llegar arriba de todo
  // y recién ahí seguir subiendo (otra ruedita/deslizada hacia arriba). Así no se abre sin querer.
  useEffect(() => {
    let quieto = 0
    let y = window.scrollY || 0
    let arribaDesde = y <= 4 ? Date.now() : 0
    let revisar = null
    const onScroll = (e) => {
      y = e.target === document || e.target === window ? window.scrollY : e.target.scrollTop || 0
      if (y <= 4) {
        if (!arribaDesde) arribaDesde = Date.now()
        fijo.current = false
      } else arribaDesde = 0
      if (fijo.current) return
      // Si bajó mientras el banner terminaba de cambiar de tamaño, se revisa apenas termina.
      if (Date.now() < quieto) {
        clearTimeout(revisar)
        revisar = setTimeout(() => onScroll({ target: window }), quieto - Date.now() + 20)
        return
      }
      if (y >= 60)
        setAbierto((a) => {
          if (a) quieto = Date.now() + 650
          return false
        })
    }
    const abrirSiArriba = () => {
      // Tiene que haber estado quieto arriba un momento: la misma subida que llega arriba no lo abre.
      if (!prefiereGrande() || y > 4 || !arribaDesde || Date.now() - arribaDesde < 450 || Date.now() < quieto) return
      setAbierto((a) => {
        if (!a) quieto = Date.now() + 650
        return true
      })
    }
    const onWheel = (e) => e.deltaY < 0 && abrirSiArriba()
    let toqueY = null
    const onTouchStart = (e) => (toqueY = e.touches[0]?.clientY ?? null)
    const onTouchMove = (e) => {
      if (toqueY != null && (e.touches[0]?.clientY ?? 0) - toqueY > 30) abrirSiArriba()
    }
    const onKey = (e) =>
      !e.target.closest?.('input, textarea, select, [contenteditable]') && (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'Home') && abrirSiArriba()
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchmove', onTouchMove, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('keydown', onKey)
      clearTimeout(revisar)
    }
  }, [])
  // Grande: el alto se acomoda a la forma de lo que se ve (video 16:9, o la foto/captura tal cual es).
  const [ratios, setRatios] = useState({})
  const ratioActual = (actual && ratios[actual.id]) || 16 / 9
  const altoChico = 180
  const altoGrande = ancho ? Math.max(altoChico, Math.min(Math.round(ancho / ratioActual), Math.round(altoVentana * 0.72))) : altoChico
  const alto = slides.length && abierto ? altoGrande : altoChico

  // Flechas ← → del teclado pasan los fondos (si no está escribiendo ni con una ventana abierta).
  const pasarRef = useRef(null)
  pasarRef.current = pasar
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (editando || grande || e.altKey || e.ctrlKey || e.metaKey) return
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"], .modal-backdrop')) return
      pasarRef.current(e.key === 'ArrowRight' ? 1 : -1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [editando, grande])

  // Colores del hub según el fondo que se está viendo.
  const colorUrl = actual
    ? actual.type === 'youtube'
      ? `https://i.ytimg.com/vi/${actual.ytId}/mqdefault.jpg`
      : actual.type === 'image'
        ? actual.url
        : null
    : null
  useEffect(() => {
    if (!confVista.colores) return
    if (!colorUrl) return
    let vivo = true
    colorDe(colorUrl).then((c) => vivo && c && aplicarColores(c))
    return () => {
      vivo = false
    }
  }, [colorUrl, confVista.colores])
  const primeraVez = useRef(true)
  useEffect(() => {
    if (primeraVez.current) {
      primeraVez.current = false
      if (confVista.colores) return
    }
    if (!confVista.colores) aplicarColores(null)
  }, [confVista.colores]) // eslint-disable-line react-hooks/exhaustive-deps

  // Imagen de fondo de todo el hub (la elige con 🖼 en el banner o en Fondos).
  useEffect(() => {
    aplicarFondoHub(confVista.fondoHub || null)
  }, [JSON.stringify(confVista.fondoHub || null)]) // eslint-disable-line react-hooks/exhaustive-deps
  // Lo que se guarda como fondo del hub: la imagen, o el video tal cual (queda moviéndose atrás).
  const fondoDe = (s) =>
    s.type === 'youtube' ? { type: 'youtube', ytId: s.ytId } : s.type === 'video' ? { type: 'video', url: s.url } : { type: 'image', url: s.url }
  const mismoFondo = (a, b) => {
    if (!a || !b) return false
    const x = typeof a === 'string' ? { type: 'image', url: a } : a
    return x.type === b.type && (x.ytId || x.url) === (b.ytId || b.url)
  }
  // Las fotos del pack salen de videos de YouTube: se pueden pasar al video (y si eran el fondo del hub, también).
  const pasarAVideo = () => {
    const id = ytDeImagen(actual)
    if (!id) return
    const nuevo = { id: actual.id, type: 'youtube', ytId: id, titulo: actual.titulo }
    const patch = { slides: todos.map((x) => (x.id === actual.id ? nuevo : x)) }
    if (mismoFondo(confVista.fondoHub, fondoDe(actual))) patch.fondoHub = { type: 'youtube', ytId: id }
    guardar(patch)
  }
  // Si el fondo del hub es el mismo video que está en el banner, van a la par.
  const claveActual = actual?.type === 'youtube' ? `yt:${actual.ytId}` : actual?.type === 'video' ? `v:${actual.url}` : null
  useEffect(() => {
    if (!claveActual) return
    const t = setInterval(() => sincronizarFondoHub(claveActual, tiempo.current), 1500)
    return () => clearInterval(t)
  }, [claveActual])
  const fondoHubActual = actual && mismoFondo(confVista.fondoHub, fondoDe(actual))

  // Mientras se escucha el banner (o la pantalla completa), la música del hub se pausa sola y vuelve después.
  const seEscucha = (sonido && esVideo) || (grande && grande.slide.type !== 'image')
  useEffect(() => {
    bannerConSonido(!!seEscucha)
  }, [seEscucha])
  useEffect(() => () => bannerConSonido(false), [])

  // Deslizar: arrastrar con el mouse o pasar dos dedos de costado en el touchpad. No abre la pantalla completa.
  const gesto = useRef({ x: null, movio: false, rueda: 0, ultimo: 0 })
  // La pantalla completa y la ventana de Fondos se dibujan fuera del banner, pero React les pasa los eventos igual:
  // lo que pasa ahí adentro (arrastrar la barra del video, elegir texto) no tiene que mover los fondos.
  const deAfuera = (e) => !caja.current?.contains(e.target) || !!e.target.closest?.('.modal-backdrop, .portada-grande')
  const onPointerDown = (e) => {
    if (deAfuera(e) || e.target.closest('button')) return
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
    if (deAfuera(e)) return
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
    if (deAfuera(e)) return
    if (gesto.current.movio) {
      gesto.current.movio = false
      return
    }
    if (actual && !e.target.closest('button, .modal-backdrop')) abrirGrande()
  }

  return (
    <div
      ref={caja}
      className={`cover portada ${abierto ? 'abierta' : ''}`}
      onClick={onClickPortada}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => (gesto.current.x = null)}
      onWheel={onWheel}
      style={{
        cursor: actual ? 'pointer' : undefined,
        height: alto,
        '--alto': `${alto}px`,
      }}
    >
      {slides.length === 0 ? (
        <button className="portada-vacia" onClick={() => setEditando(true)}>
          <IconSparkle /> Elegí fondos para la portada (fotos, videos, Rocky, Naruto…)
        </button>
      ) : (
        slides.map((s, k) => (
          <div key={s.id} className={`portada-capa ${k === i ? 'on' : ''}`}>
            {(k === i || k === (i + 1) % slides.length) && (
              <Fondo
                slide={s}
                hastaElFinal={segVideo === 0 && slides.length > 1}
                repetir={slides.length < 2}
                abierto={abierto}
                cajaRatio={ancho ? ancho / alto : 0}
                onRatio={(r) => setRatios((m) => (Math.abs((m[s.id] || 0) - r) < 0.01 ? m : { ...m, [s.id]: r }))}
                activo={k === i}
                conSonido={sonido && k === i}
                onTermino={() => pasar(1)}
                pausado={!!grande}
                salto={k === i ? salto : null}
                onTiempo={k === i ? onTiempo : undefined}
              />
            )}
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
        <button
          className={`portada-sonido ${sonido ? 'on' : ''}`}
          onClick={() => setSonido((x) => !x)}
          title={sonido ? 'Sacarle el sonido' : 'Escuchar este video'}
        >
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
          {actual && ytDeImagen(actual) && (
            <button onClick={pasarAVideo} title="Esta foto sale de un video: mostrar el video moviéndose en vez de la foto" className="txt ancho">
              ▶ Ver en movimiento
            </button>
          )}
          {actual && (
            <button
              onClick={() => guardar({ fijo: fijoId ? null : actual.id })}
              title={fijoId ? 'Volver a pasar todos los fondos' : 'Dejar este fondo fijo para siempre (no se pasa más, ni al recargar)'}
              className={`txt ancho ${fijoId ? 'on' : ''}`}
            >
              📌 {fijoId ? 'Fijado ✓' : 'Fijar'}
            </button>
          )}
          {actual && (
            <button
              onClick={() => guardar({ fondoHub: fondoHubActual ? null : fondoDe(actual) })}
              title={fondoHubActual ? 'Sacar el fondo del búnker' : 'Dejar este fondo (foto o video) atrás de todo el búnker'}
              className={`txt ancho ${fondoHubActual ? 'on' : ''}`}
            >
              🖼 {fondoHubActual ? 'Fondo del búnker ✓' : 'Fondo del búnker'}
            </button>
          )}
          <button onClick={alternarTamano} title={abierto ? 'Achicar el banner' : 'Agrandar el banner'} className="txt ancho">
            <IconExpand /> {abierto ? 'Achicar' : 'Agrandar'}
          </button>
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
      {grande && <PantallaCompleta slide={grande.slide} inicio={grande.t} onClose={cerrarGrande} />}
      <EditorFondos
        open={editando}
        onClose={() => setEditando(false)}
        slides={todos}
        fijoId={fijoId}
        colores={!!confVista.colores}
        fondoHub={confVista.fondoHub || null}
        seg={seg}
        segVideo={segVideo}
        guardar={guardar}
        coverImage={settings.coverImage}
      />
    </div>
  )
}

// Al tocar el banner: el fondo en pantalla completa, con sonido y controles.
function PantallaCompleta({ slide, inicio = 0, onClose }) {
  const ref = useRef(null)
  const yref = useRef(null)
  const vref = useRef(null)
  const t = useRef(inicio)
  const onTiempo = useCallback((x) => (t.current = x), [])
  useTiempoYouTube(yref, onTiempo)
  const cerrar = useCallback(() => onClose(slide.type === 'image' ? undefined : vref.current ? vref.current.currentTime : t.current), [onClose, slide.type])
  useEffect(() => {
    const el = ref.current
    el?.requestFullscreen?.().catch(() => {})
    const onKey = (e) => e.key === 'Escape' && cerrar()
    // Si sale del modo pantalla completa del navegador (Esc), se cierra todo.
    const onFs = () => !document.fullscreenElement && cerrar()
    document.addEventListener('keydown', onKey)
    document.addEventListener('fullscreenchange', onFs)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('fullscreenchange', onFs)
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
    }
  }, [cerrar])
  const desde = Math.max(0, Math.floor(inicio))
  return createPortal(
    <div ref={ref} className="portada-grande" onClick={(e) => e.stopPropagation()}>
      {slide.type === 'youtube' && (
        <iframe
          ref={yref}
          src={`https://www.youtube.com/embed/${slide.ytId}?autoplay=1&start=${desde}&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`}
          title={slide.titulo || 'Video'}
          allow="autoplay; encrypted-media; fullscreen"
          allowFullScreen
          onLoad={() => setTimeout(() => ytEscuchar(yref), 300)}
        />
      )}
      {slide.type === 'video' && (
        <video ref={vref} src={slide.url} controls autoPlay playsInline onLoadedMetadata={(e) => (e.currentTarget.currentTime = inicio)} />
      )}
      {slide.type === 'image' && <img src={slide.url} alt="" />}
      <button className="portada-grande-cerrar" onClick={cerrar} title="Cerrar (Esc)">
        ✕
      </button>
    </div>,
    document.body,
  )
}

function EditorFondos({ open, onClose, slides, fijoId, colores, fondoHub, seg, segVideo, guardar, coverImage }) {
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
        if (f.type.startsWith('video/'))
          nuevos.push(
            conId({
              type: 'video',
              url: await uploadContentMedia(f),
              titulo: f.name,
            }),
          )
        else {
          // Las imágenes se achican antes de subir para que la portada cargue rápido.
          const data = await fileToDataUrl(f, 1800)
          const blob = await (await fetch(data)).blob()
          const archivo = new File([blob], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: blob.type || 'image/jpeg' })
          nuevos.push(
            conId({
              type: 'image',
              url: await uploadContentMedia(archivo),
              titulo: f.name,
            }),
          )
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
                <button
                  className={`btn btn-icon btn-sm ${fijoId === s.id ? 'btn-primary' : ''}`}
                  onClick={() => guardar({ fijo: fijoId === s.id ? null : s.id })}
                  title={fijoId === s.id ? 'Volver a pasar todos' : 'Dejar solo esta, fija'}
                >
                  📌
                </button>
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
          <input
            className="input"
            placeholder="Pegá un link de YouTube, de una imagen o de un .mp4"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && agregarLink()}
          />
          <button className="btn btn-primary" onClick={agregarLink} disabled={!link.trim()}>
            <IconPlus /> Agregar
          </button>
          <button className="btn btn-soft" onClick={() => fileRef.current?.click()} disabled={subiendo}>
            <IconUpload /> {subiendo ? 'Subiendo…' : 'Subir fotos o videos'}
          </button>
          <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden-input" onChange={subir} />
        </div>
        {error && <p className="portada-error">{error}</p>}

        <label className="portada-colores">
          <input type="checkbox" checked={colores} onChange={(e) => guardar({ colores: e.target.checked })} />
          Que el búnker tome los colores del fondo que se está viendo
        </label>
        {fondoHub && (
          <p className="muted small">
            🖼 Tenés una imagen de fondo en todo el hub.{' '}
            <button className="btn btn-soft btn-sm" onClick={() => guardar({ fondoHub: null })}>
              Sacarla
            </button>
          </p>
        )}
        {fijoId && <p className="muted small">📌 Hay un fondo fijo: se ve solo ese. Tocá su 📌 para que vuelvan a pasar todos.</p>}

        <div className="portada-tiempos">
          <label>
            Cada foto dura
            <select className="input" value={seg} onChange={(e) => guardar({ seg: Number(e.target.value) })}>
              <option value={0}>Fija hasta que recargue</option>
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
              <option value={0}>Hasta que termine</option>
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
