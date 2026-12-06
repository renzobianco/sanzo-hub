import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useApp } from '../context/AppContext.jsx'

// Música del hub: play + género + set, con el reproductor oficial de YouTube escondido (solo se escucha).
// El reproductor vive afuera de las páginas (no se corta al cambiar de sección) y se comparte entre los socios:
// lo que pone uno se guarda en settings.musica y suena también en la compu del otro, salvo que ese apague
// "Escuchar lo que pone el otro" (🎧 en la barra de arriba, se guarda por compu).
// Sets de 2026, del más nuevo al más viejo (revisados el 6 dic 2026: todos se pueden reproducir fuera de YouTube).
// Si alguno deja de andar, se saltea solo y pasa al siguiente. Ojo: la radio de Lofi Girl NO deja (error 150).
const FUENTES = {
  lofi: {
    label: 'Lofi',
    sets: [
      { id: '7NOSDKb0HlU', nombre: 'Radio lofi 24/7' },
      { id: '4xDzrJKXOOY', nombre: 'Radio synthwave 24/7' },
    ],
  },
  cachengue: {
    label: 'Cachengue',
    sets: [
      { id: 'BF4IG-h65x4', nombre: 'Fer Palacio · Lo nuevo 2026 (Cruzapolo)' },
      { id: 'UoQs30L2pCY', nombre: 'LukkasRmx · Pre verano 2026' },
      { id: 'rHIVdl_NNZo', nombre: 'Fer Palacio · Mix previa 2026 (2 h)' },
      { id: 'aA380ybD6So', nombre: 'Lukitas DJ · Cachengue 2026 parte 2' },
      { id: '0-dXnymO1ZY', nombre: 'Fer Palacio · Lo nuevo 2026' },
      { id: 'WvbgcUiJDGI', nombre: 'Luc14no Antileo · Cachengue #02' },
      { id: 'cOfhpymYrqA', nombre: 'Lukitas DJ · Lo más escuchado 2026' },
    ],
  },
  techengue: {
    label: 'Techengue',
    sets: [
      { id: '81wrLArStp0', nombre: 'SammProd · Latin tech house' },
      { id: '2zb0h-Grfh4', nombre: 'Ruben Guzman · Primavera 2026' },
      { id: 'ExigxyhNhNQ', nombre: 'Fede Conforti · Set de previa 2026' },
      { id: 'TQfd0G_DV9I', nombre: 'Ciro Deejay · Techengue / guaratech' },
      { id: '0qLFxZexFow', nombre: 'Dr. Monkey · After mix 2026' },
      { id: 'fMt8xNLBVrc', nombre: 'Valen Murgia · Spring session' },
      { id: 'PqC0TJKlK04', nombre: 'Lolo Amitrano · Techengue #9 2026' },
    ],
  },
  reggaeton: {
    label: 'Reggaetón',
    sets: [
      { id: 'iVpnbFpIlho', nombre: 'Lo más nuevo del reggaetón 2026' },
      { id: 'nNNKC7ViE_Y', nombre: 'Nuevos éxitos 2026' },
      { id: 'Jcge7WGRviA', nombre: 'Lauce · Live set (Wasabi Fest)' },
      { id: 'QAtetywy1y4', nombre: 'Ramapal · Live set (Wasabi Fest)' },
      { id: '_di-Q2hmFws', nombre: 'Fer Palacio · Reggaetón 2026 y clásicos' },
    ],
  },
  rock: {
    label: 'Rock',
    sets: [
      { id: '3xNUFMzZGOM', nombre: 'Previa rock nacional (2 h)' },
      { id: '5U4bHftmuxI', nombre: 'Leo Lencina · La 25, Redondos, Soda y más' },
      { id: 'iTs23DfkwKA', nombre: 'Maikelrmx · Rock nacional que todos cantamos' },
      { id: 'R3mkxGH-iP0', nombre: 'Mates y rock · Enganchados' },
      { id: 'Iyll9AE10Ag', nombre: 'The Power Mix · Soda, Enanitos, Calamaro' },
      { id: 'eto69CSDYNE', nombre: 'Esteban Otranto · Rock nacional 2026' },
      { id: 'NN33nb8tRhA', nombre: 'Rock para el asado 2026 (Callejeros, La 25…)' },
      { id: 'fhzqhY5vXuE', nombre: 'Rock alternativo · RHCP, Green Day, Audioslave' },
    ],
  },
}

const LS_GENERO = 'sanzo_musica_genero'
const LS_ESCUCHAR = 'sanzo_musica_escuchar_otro'

// ---------- Estado compartido del reproductor (uno solo para toda la app) ----------
const generoGuardado = localStorage.getItem(LS_GENERO)
let st = {
  genero: FUENTES[generoGuardado] ? generoGuardado : 'lofi',
  setId: null, // set cargado en el reproductor
  estado: 'parado', // parado | cargando | sonando | pausado | bloqueado | error
  titulo: '',
  de: null, // nombre del socio que lo puso, si vino de la otra compu
  escuchar: localStorage.getItem(LS_ESCUCHAR) !== '0',
}
const oyentes = new Set()
const set = (patch) => {
  st = { ...st, ...patch }
  oyentes.forEach((fn) => fn())
}
const suscribir = (fn) => {
  oyentes.add(fn)
  return () => oyentes.delete(fn)
}
const useMusica = () => useSyncExternalStore(suscribir, () => st)

let publicar = () => {} // lo engancha MusicaSync: guarda en la base para el otro socio
let player = null
let playerListo = null
let tituloTimer = null
let bloqueoTimer = null

const setsDe = (g) => FUENTES[g].sets
const setActual = () => setsDe(st.genero).find((x) => x.id === st.setId)

function cargarApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  return new Promise((resolve) => {
    const previo = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previo?.()
      resolve(window.YT)
    }
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const s = document.createElement('script')
      s.src = 'https://www.youtube.com/iframe_api'
      document.head.appendChild(s)
    }
  })
}

function conPlayer() {
  if (!playerListo) {
    playerListo = cargarApi().then(
      (YT) =>
        new Promise((resolve) => {
          const host = document.createElement('div')
          host.className = 'musica-yt'
          host.setAttribute('aria-hidden', 'true')
          const div = document.createElement('div')
          host.appendChild(div)
          document.body.appendChild(host)
          player = new YT.Player(div, {
            width: 200,
            height: 200,
            playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
            events: {
              onReady: () => resolve(player),
              onStateChange: (e) => {
                const S = window.YT.PlayerState
                if (e.data === S.PLAYING) {
                  clearTimeout(bloqueoTimer)
                  set({ estado: 'sonando' })
                  leerTitulo()
                } else if (e.data === S.PAUSED) set({ estado: 'pausado' })
                else if (e.data === S.ENDED) siguiente()
                else if (e.data === S.BUFFERING && st.estado !== 'sonando') set({ estado: 'cargando' })
              },
              onError: () => siguiente({ porError: true }),
            },
          })
        }),
    )
  }
  return playerListo
}

function leerTitulo() {
  clearInterval(tituloTimer)
  const leer = () => {
    const t = player?.getVideoData?.().title
    if (t && t !== st.titulo) set({ titulo: t })
  }
  leer()
  tituloTimer = setInterval(leer, 3000)
}

// Carga un set y lo pone a sonar. `desde` = segundo donde arrancar (para ir a la par del otro).
async function sonar(genero, setId, { desde = 0, de = null } = {}) {
  set({ genero, setId, estado: 'cargando', titulo: '', de })
  const p = await conPlayer()
  p.loadVideoById({ videoId: setId, startSeconds: Math.max(0, Math.floor(desde)) })
  // Si el navegador no deja sonar solo (pasa cuando lo puso el otro y no tocaste la página), avisamos.
  clearTimeout(bloqueoTimer)
  bloqueoTimer = setTimeout(() => {
    if (st.estado === 'cargando' || st.estado === 'pausado') set({ estado: 'bloqueado' })
  }, 6000)
}

function pausar({ de = null } = {}) {
  player?.pauseVideo()
  clearInterval(tituloTimer)
  set({ estado: 'pausado', de })
}

const posicion = () => player?.getCurrentTime?.() || 0

function siguiente({ porError = false } = {}) {
  const sets = setsDe(st.genero)
  const i = sets.findIndex((x) => x.id === st.setId)
  const sig = sets[(i + 1) % sets.length]
  if (porError && i === sets.length - 1) return set({ estado: 'error' })
  sonar(st.genero, sig.id).then(() => publicar({ sonando: true, genero: st.genero, setId: sig.id, t: 0 }))
}

// ---------- Acciones de la persona que tiene el hub abierto ----------
const acciones = {
  async play() {
    if (st.estado === 'sonando' || st.estado === 'cargando') {
      pausar()
      publicar({ sonando: false, genero: st.genero, setId: st.setId, t: posicion() })
      return
    }
    if (st.setId && setActual() && player && st.estado !== 'bloqueado') {
      player.playVideo()
      set({ de: null })
      publicar({ sonando: true, genero: st.genero, setId: st.setId, t: posicion() })
      return
    }
    if (st.estado === 'bloqueado' && st.setId) {
      player.playVideo()
      return
    }
    const id = setsDe(st.genero)[0].id
    await sonar(st.genero, id)
    publicar({ sonando: true, genero: st.genero, setId: id, t: 0 })
  },
  async genero(g) {
    if (g === st.genero) return
    localStorage.setItem(LS_GENERO, g)
    if (st.estado === 'sonando' || st.estado === 'cargando') {
      const id = setsDe(g)[0].id
      await sonar(g, id)
      publicar({ sonando: true, genero: g, setId: id, t: 0 })
    } else set({ genero: g })
  },
  async elegirSet(id) {
    await sonar(st.genero, id)
    publicar({ sonando: true, genero: st.genero, setId: id, t: 0 })
  },
  siguiente: () => siguiente(),
  escuchar(on) {
    localStorage.setItem(LS_ESCUCHAR, on ? '1' : '0')
    set({ escuchar: on })
    if (!on && st.de && (st.estado === 'sonando' || st.estado === 'cargando' || st.estado === 'bloqueado')) pausar()
  },
}

// ---------- Sincroniza con el otro socio (va en el Layout, siempre montado) ----------
export function MusicaSync() {
  const { state, updateSettings, currentUser } = useApp()
  const m = state.settings.musica
  const visto = useRef(m?.at || null) // lo que ya estaba al abrir el hub no se reproduce solo

  useEffect(() => {
    publicar = (x) => updateSettings({ musica: { ...x, por: currentUser, at: new Date().toISOString() } })
    return () => {
      publicar = () => {}
    }
  }, [updateSettings, currentUser])

  useEffect(() => {
    if (!m?.at || m.at === visto.current) return
    visto.current = m.at
    if (m.por === currentUser || !st.escuchar || !FUENTES[m.genero]) return
    const de = state.partners?.[m.por]?.name || 'tu socio'
    if (m.sonando) {
      const pasaron = (Date.now() - new Date(m.at).getTime()) / 1000
      sonar(m.genero, m.setId, { desde: (m.t || 0) + Math.max(0, pasaron), de })
    } else if (st.estado === 'sonando' || st.estado === 'cargando') pausar({ de })
  }, [m, currentUser, state.partners])

  return null
}

// 🎧 en la barra de arriba: escuchar (o no) la música que pone el otro socio en su compu.
export function BotonMusicaCompartida() {
  const { escuchar } = useMusica()
  return (
    <button
      type="button"
      className={`btn btn-ghost btn-sm boton-musica ${escuchar ? '' : 'apagado'}`}
      title={escuchar ? 'Escuchás la música que pone tu socio (tocá para no escucharla)' : 'No escuchás la música de tu socio (tocá para escucharla)'}
      aria-label={escuchar ? 'Dejar de escuchar la música de tu socio' : 'Escuchar la música de tu socio'}
      onClick={() => acciones.escuchar(!escuchar)}
    >
      🎧
    </button>
  )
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
function IconLista(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" {...props}>
      <path d="M4 7h16M4 12h16M4 17h10" />
    </svg>
  )
}

// ---------- El reproductor del encabezado del Inicio ----------
export default function Musica() {
  const m = useMusica()
  const [lista, setLista] = useState(false)
  const cajaRef = useRef(null)

  useEffect(() => {
    if (!lista) return
    const cerrar = (e) => !cajaRef.current?.contains(e.target) && setLista(false)
    document.addEventListener('mousedown', cerrar)
    return () => document.removeEventListener('mousedown', cerrar)
  }, [lista])

  const sonando = m.estado === 'sonando' || m.estado === 'cargando'
  const actual = FUENTES[m.genero].sets.find((x) => x.id === m.setId)
  const sub =
    m.estado === 'error'
      ? 'No se pudo reproducir'
      : m.estado === 'bloqueado'
        ? `${m.de ? `${m.de} puso música. ` : ''}Tocá play para escuchar`
        : m.estado === 'cargando'
          ? 'Cargando…'
          : m.estado !== 'parado' && (actual?.nombre || m.titulo)
            ? `${m.de ? `Puso ${m.de}: ` : ''}${actual?.nombre || m.titulo}`
            : 'Música para laburar'

  return (
    <div className={`musica ${sonando ? 'sonando' : ''}`} ref={cajaRef}>
      <button type="button" className="musica-play" onClick={acciones.play} title={sonando ? 'Pausar' : 'Reproducir'} aria-label={sonando ? 'Pausar' : 'Reproducir'}>
        {sonando ? <IconPausa width={16} height={16} /> : <IconPlay width={16} height={16} />}
      </button>
      <div className="musica-info">
        <div className="musica-generos">
          {Object.entries(FUENTES).map(([k, f]) => (
            <button key={k} type="button" className={m.genero === k ? 'active' : ''} onClick={() => acciones.genero(k)}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="musica-titulo" title={m.titulo || sub}>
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
      <button type="button" className="musica-sig" onClick={() => setLista((x) => !x)} title="Elegir set" aria-label="Elegir set">
        <IconLista width={15} height={15} />
      </button>
      {m.setId && m.estado !== 'parado' && (
        <button type="button" className="musica-sig" onClick={acciones.siguiente} title="Otro set" aria-label="Otro set">
          <IconSiguiente width={14} height={14} />
        </button>
      )}
      {lista && (
        <div className="musica-lista">
          <div className="musica-lista-titulo">{FUENTES[m.genero].label}</div>
          {FUENTES[m.genero].sets.map((x) => (
            <button
              key={x.id}
              type="button"
              className={x.id === m.setId ? 'active' : ''}
              onClick={() => {
                setLista(false)
                acciones.elegirSet(x.id)
              }}
            >
              {x.id === m.setId && sonando ? '♪ ' : ''}
              {x.nombre}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
