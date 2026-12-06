import { useEffect, useRef, useState } from 'react'

// Reproductor de música del encabezado del Inicio: play + elegir Lofi o Cachengue.
// Usa el reproductor oficial de YouTube escondido (solo se escucha). Lo elegido se recuerda en este navegador.
const FUENTES = {
  // Radios 24/7 de lofi. Varias porque algunas (como la de Lofi Girl) no dejan reproducirse fuera de YouTube: si una falla, prueba la siguiente.
  lofi: { label: 'Lofi', videos: ['7NOSDKb0HlU', '4xDzrJKXOOY'] },
  cachengue: { label: 'Cachengue', playlist: 'PLxY_NhSE-YAr_984_p1kxHOWH8mG8Zu06', largo: 15 }, // sets en vivo de Fer Palacio
}
const LS_KEY = 'sanzo_musica_genero'

let apiPromesa = null
function cargarApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!apiPromesa) {
    apiPromesa = new Promise((resolve) => {
      const previo = window.onYouTubeIframeAPIReady
      window.onYouTubeIframeAPIReady = () => {
        previo?.()
        resolve(window.YT)
      }
      const s = document.createElement('script')
      s.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(s)
    })
  }
  return apiPromesa
}

function IconPlay(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
    </svg>
  )
}
function IconPausa(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <rect x="6" y="5" width="4" height="14" rx="1.2" />
      <rect x="14" y="5" width="4" height="14" rx="1.2" />
    </svg>
  )
}
function IconSiguiente(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M5 6.2v11.6a.8.8 0 0 0 1.2.7l8.6-5.8a.8.8 0 0 0 0-1.4L6.2 5.5a.8.8 0 0 0-1.2.7z" />
      <rect x="16.5" y="5.5" width="2.6" height="13" rx="1" />
    </svg>
  )
}

export default function Musica() {
  const [genero, setGenero] = useState(() => (FUENTES[localStorage.getItem(LS_KEY)] ? localStorage.getItem(LS_KEY) : 'lofi'))
  const [estado, setEstado] = useState('parado') // parado | cargando | sonando | pausado | error
  const [titulo, setTitulo] = useState('')
  const hostRef = useRef(null)
  const playerRef = useRef(null)
  const cargadoRef = useRef(null) // qué género tiene cargado el reproductor
  const intentoRef = useRef(0) // qué radio de lofi se está probando

  useEffect(() => () => playerRef.current?.destroy?.(), [])

  // El nombre del tema/set: YouTube a veces lo da recién un rato después de arrancar (o al pasar al siguiente de la lista).
  useEffect(() => {
    if (estado !== 'sonando') return
    const leer = () => setTitulo(playerRef.current?.getVideoData?.().title || '')
    leer()
    const id = setInterval(leer, 3000)
    return () => clearInterval(id)
  }, [estado])

  const cargar = (p, g) => {
    const f = FUENTES[g]
    cargadoRef.current = g
    setTitulo('')
    intentoRef.current = 0
    if (f.videos) p.loadVideoById(f.videos[0])
    else p.loadPlaylist({ list: f.playlist, listType: 'playlist', index: Math.floor(Math.random() * f.largo) })
  }

  const conPlayer = async (fn) => {
    if (playerRef.current) return fn(playerRef.current)
    setEstado('cargando')
    const YT = await cargarApi()
    const div = document.createElement('div')
    hostRef.current.appendChild(div)
    playerRef.current = new YT.Player(div, {
      width: 200,
      height: 200,
      playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
      events: {
        onReady: (e) => fn(e.target),
        onStateChange: (e) => {
          const S = window.YT.PlayerState
          if (e.data === S.PLAYING) {
            setEstado('sonando')
            if (cargadoRef.current === 'cachengue') e.target.setShuffle?.(true)
          } else if (e.data === S.PAUSED) setEstado('pausado')
          else if (e.data === S.BUFFERING) setEstado((x) => (x === 'sonando' ? x : 'cargando'))
        },
        onError: () => {
          // Si un video no se puede reproducir, pasa al siguiente; si ya no quedan radios de lofi, avisa.
          const p = playerRef.current
          if (cargadoRef.current === 'cachengue') return p?.nextVideo()
          const sig = FUENTES.lofi.videos[++intentoRef.current]
          if (sig) p?.loadVideoById(sig)
          else setEstado('error')
        },
      },
    })
  }

  const tocarPlay = () => {
    if (estado === 'sonando' || estado === 'cargando') {
      playerRef.current?.pauseVideo()
      setEstado('pausado')
      return
    }
    conPlayer((p) => {
      if (cargadoRef.current !== genero) cargar(p, genero)
      else p.playVideo()
    })
  }

  const elegir = (g) => {
    if (g === genero) return
    setGenero(g)
    localStorage.setItem(LS_KEY, g)
    // Si ya estaba sonando, cambia de una; si no, queda elegido para cuando le den play.
    if (playerRef.current && (estado === 'sonando' || estado === 'cargando')) cargar(playerRef.current, g)
  }

  const sonando = estado === 'sonando' || estado === 'cargando'
  const sub =
    estado === 'error'
      ? 'No se pudo reproducir'
      : estado === 'cargando'
        ? 'Cargando…'
        : titulo && estado !== 'parado'
          ? titulo
          : 'Música para laburar'

  return (
    <div className={`musica ${sonando ? 'sonando' : ''}`}>
      <button type="button" className="musica-play" onClick={tocarPlay} title={sonando ? 'Pausar' : 'Reproducir'} aria-label={sonando ? 'Pausar' : 'Reproducir'}>
        {sonando ? <IconPausa width={16} height={16} /> : <IconPlay width={16} height={16} />}
      </button>
      <div className="musica-info">
        <div className="musica-generos">
          {Object.entries(FUENTES).map(([k, f]) => (
            <button key={k} type="button" className={genero === k ? 'active' : ''} onClick={() => elegir(k)}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="musica-titulo" title={sub}>
          {sonando && (
            <span className="musica-ondas" aria-hidden>
              <i />
              <i />
              <i />
            </span>
          )}
          {sub}
        </div>
      </div>
      {genero === 'cachengue' && cargadoRef.current === 'cachengue' && estado !== 'parado' && (
        <button type="button" className="musica-sig" onClick={() => playerRef.current?.nextVideo()} title="Otro set" aria-label="Otro set">
          <IconSiguiente width={14} height={14} />
        </button>
      )}
      <div ref={hostRef} className="musica-yt" aria-hidden />
    </div>
  )
}
