import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { Modal } from './ui/Primitives.jsx'

// Música del hub: play + género + set, con el reproductor oficial de YouTube escondido (solo se escucha).
// El reproductor vive afuera de las páginas (no se corta al cambiar de sección) y se comparte entre los socios:
// lo que pone uno se guarda en settings.musica y suena también en la compu del otro, salvo que ese apague
// "Escuchar lo que pone el otro" (🎧 en la barra de arriba, se guarda por compu).
// Sets de 2026, del más nuevo al más viejo (revisados el 6 dic 2026: todos se pueden reproducir fuera de YouTube).
// Si alguno deja de andar, se saltea solo y pasa al siguiente. Ojo: la radio de Lofi Girl NO deja (error 150).
const LS_MIOS = 'sanzo_musica_mios'
const miosGuardados = (() => {
  try {
    return JSON.parse(localStorage.getItem(LS_MIOS)) || []
  } catch {
    return []
  }
})()
const FUENTES = {
  // "Buscado": lo que elegís vos en el buscador (queda guardado en esta compu, lo último arriba).
  mios: { label: 'Buscado', sets: miosGuardados },
  // Se renueva sola con lo más visto del mes en YouTube (api/youtube.js). Estos son los de arranque,
  // sacados de lo que le recomienda YouTube a Santino (dic 2026), por si la búsqueda no responde.
  recomendados: {
    label: 'Recomendados',
    sets: [
      { id: '5gJZyE07sNw', nombre: "you're closer than you think. don't quit. · on a mission!" },
      { id: '0kH0nncGubE', nombre: 'Hyperfocus · LOCK IN 2 horas · Work With Paul' },
      { id: 'EcBhzv_ZQY0', nombre: 'Late Night Vibes R&B Vol. 2 · kung kung' },
      { id: 'yhk0rmHktv4', nombre: 'House Music Sunset Mix in the Desert · Maldo' },
      { id: 'uBnXyKl-e-M', nombre: 'RetroReverb Mid-century Lounge · Neo Soul · CraftCozy Room' },
      { id: '2WrI996a5HE', nombre: 'Tame Impala night ride POV · Rosunawa' },
      { id: 'gzrsqKB9NBk', nombre: 'Mac Miller · Divine Feminine · Vinyl lo-fi session' },
      { id: 'Rkw0rIWakSA', nombre: 'Vinyl Jazz Hiphop · TOKYO · Nujabes / MF Doom / Madlib' },
      { id: 'QMVFje2NSfA', nombre: 'Relaxed Hip Hop & Jazz Rap · Vinyl Selection' },
    ],
  },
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
    // Cele Arrabal primero: es el que más escuchan (Santino, 6 dic 2026).
    sets: [
      { id: 'FpyRpKyc9HI', nombre: 'Cele Arrabal · Latin house DJ set' },
      { id: 'dELq13sco58', nombre: 'Cele Arrabal · Latin house y techengue 2026' },
      { id: '76pK5z_XA6Y', nombre: 'Cele Arrabal · Interlude Berlín' },
      { id: 'iADYVgPXywk', nombre: 'Cele Arrabal · Las Rocas, Tenerife (1 h 47)' },
      { id: 'co2nvm7xCNk', nombre: 'Cele Arrabal · Latin y afro house, lo nuevo' },
      { id: 'xgsHVi89p1s', nombre: 'Cele Arrabal · Latin y afro house DJ set' },
      { id: '_-uG0uuIGKw', nombre: 'Cele Arrabal · En el Obelisco' },
      { id: 'pkqHgo-3lpA', nombre: 'Cele Arrabal · Latin house y techengue, previa' },
      { id: 'YXjmBM1bdBc', nombre: 'Cele Arrabal x Celebre · Techengue' },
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
    label: 'Rock nacional',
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
  rkt: {
    label: 'RKT',
    sets: [
      { id: 'Gay-LPa7mZs', nombre: 'Alta Previa · Mix diciembre 2026' },
      { id: 'Jq-7kN6PAkA', nombre: 'Alta Previa · RKT 2026 lo más escuchado' },
      { id: 'phwB7ivobDQ', nombre: 'Alta Previa · RKT 2026 (noviembre)' },
      { id: 'om1NdN8YIT4', nombre: 'Alta Previa · RKT 2026 (octubre)' },
    ],
  },
  cumbia: {
    label: 'Cumbia',
    sets: [
      { id: 'ygDki0DkOGE', nombre: 'Cumbia argentina 2026 · Valen Vargas, The La Planta' },
      { id: 'KAHbZLc2C8I', nombre: 'LaMagia DJ · La juntada de los artistas #4' },
      { id: 'GCf3NbSRnS4', nombre: 'Cumbias inolvidables · Primavera 2026' },
      { id: 'HXA7yOLXX38', nombre: 'Cumbia moderna 2026' },
      { id: 'nYk0l6YiCNY', nombre: 'Fer Palacio · Mix cumbia 2026' },
    ],
  },
  villera: {
    label: 'Cumbia villera',
    sets: [
      { id: '6jKrDzePWB0', nombre: 'Damas Gratis, Pibes Chorros, Néstor en Bloque' },
      { id: 'hnoJb5j5bUM', nombre: 'Néstor en Bloque, El Polaco, Banda Uno' },
      { id: '7sD5BgzTPNQ', nombre: 'Matías Crow DJ · Mix villero' },
      { id: 'F6LMEsD9Xh8', nombre: 'Yerba Brava, El Empuje, La Liga' },
    ],
  },
  cuarteto: {
    label: 'Cuarteto',
    sets: [
      { id: 'djsxPYsM6C4', nombre: 'Enganchados verano 2027' },
      { id: 'Txv6qrTw-HM', nombre: "Q' Lokura, Desakta2, Simón Aguirre 2026-27" },
      { id: 'mNlG-BGTQDM', nombre: 'Novedades noviembre 2026' },
      { id: 'NncCHXH33D8', nombre: 'Cuarteto actual 2026' },
      { id: 'bYRLMN-zqOY', nombre: 'Mix cuarteto 2026' },
    ],
  },
  trap: {
    label: 'Trap argentino',
    sets: [
      { id: 'HyiGYP3e3DY', nombre: 'DJ Fabri · Duki, YSY A, Trueno, Milo J' },
      { id: 'JwqIm6veCSw', nombre: 'Trap argentino 2026 · Duki, Zell, Cluster' },
      { id: '2t5kBd62D18', nombre: 'DJ Fabri · Duki, Trueno, Paulo Londra' },
      { id: '-gOVsKjw5Wk', nombre: 'Trap latino 2026' },
    ],
  },
  rockClasico: {
    label: 'Rock clásico',
    sets: [
      { id: 'lZp2B08ODGw', nombre: '70s classic rock' },
      { id: 'erfv9QasZAw', nombre: "Guns N' Roses, Metallica y más (70-90)" },
      { id: 'sy2srTFFbhQ', nombre: 'Metallica, AC/DC, Guns N Roses' },
      { id: 'HJvQ6LXPEZs', nombre: 'Kiss, Bon Jovi, Metallica' },
    ],
  },
  pop: {
    label: 'Pop',
    sets: [
      { id: 'byxzJaw-djg', nombre: 'Pop hits estilo Bresh · Lali, Miranda!, Tan Biónica' },
      { id: 'QS1xI7XWG3I', nombre: 'Top 40 2026 · Ed Sheeran, Bruno Mars' },
      { id: 'XBSTRHkWAvg', nombre: 'Top hits 2026 · Taylor Swift, Lady Gaga' },
      { id: 'JR6ULwdStA0', nombre: 'Covers virales 2026' },
    ],
  },
  popLatino: {
    label: 'Pop latino 90/2000',
    sets: [
      { id: '6yZtICU6TJY', nombre: 'Juanes, Shakira, Julieta Venegas #3' },
      { id: 'KsFMl6E7dVo', nombre: 'Shakira, OV7, Paulina Rubio' },
      { id: 'H56vrtmI0DE', nombre: 'Ricky Martin, Elvis Crespo, JLo' },
      { id: 'mGXGTGpJ01g', nombre: 'Pop latino 2000-2026' },
    ],
  },
  electronica: {
    label: 'Electrónica',
    sets: [
      { id: 'Qc1EjeBxpqA', nombre: 'Afro house 2026' },
      { id: 'RRpgu7qhAO4', nombre: 'Deep house 2026' },
      { id: 'J0IwQR6e2zc', nombre: 'Ibiza summer mix 2026' },
      { id: 'JJ8MeQhQ2Ms', nombre: 'Tech house 2026' },
      { id: '80FsAsLDcos', nombre: 'House desde Milán' },
    ],
  },
  chill: {
    label: 'Chill house',
    sets: [
      { id: 'FPWd0To4WWY', nombre: 'Chill house 2026' },
      { id: 'sPk2viKd0cE', nombre: 'Deep house · Night drive' },
      { id: 'yhj-sWIuT44', nombre: 'Hawaii deep house (5 h)' },
      { id: 'UE_eF2-bKjQ', nombre: 'Tropical deep house' },
    ],
  },
  jazz: {
    label: 'Jazz y bossa',
    sets: [
      { id: '8bexazVOuRM', nombre: 'Jazz de café de París' },
      { id: 'T2HdICk7_6M', nombre: 'Jazz positivo · Bossa nova' },
      { id: 'YTpDlQvvT3Q', nombre: 'Happy jazz' },
      { id: '7vy0H3ERRiA', nombre: 'Jazz noir (3 h)' },
    ],
  },
  ochentas: {
    label: 'Años 80',
    sets: [
      { id: 'NB2FmzHFuHw', nombre: 'Pop rock 80s · Queen, Rick Astley' },
      { id: 'Z-jfTgcylFs', nombre: 'A-Ha, The Police, Queen' },
      { id: 'q_QyaPhykuI', nombre: '80s que todos conocen' },
      { id: 'jk70HYNWlUU', nombre: '80s greatest hits' },
    ],
  },
}

const LS_GENERO = 'sanzo_musica_genero'
const LS_ESCUCHAR = 'sanzo_musica_escuchar_otro'
const LS_VOLUMEN = 'sanzo_musica_volumen'
const LS_MUTE = 'sanzo_musica_mute'
// Dónde quedaste escuchando en ESTA compu (no se comparte con el socio, eso va por settings.musica).
// Se usa para retomar solo al recargar la página, en vez de arrancar siempre de cero.
const LS_POS = 'sanzo_musica_pos'
const LS_CALIDAD = 'sanzo_musica_calidad'
const CALIDAD_CORTA = { auto: 'Auto', highres: '4K', hd2160: '4K', hd1440: '1440p', hd1080: '1080p', hd720: '720p', large: '480p', medium: '360p', small: '240p', tiny: '144p' }
const volGuardado = Number(localStorage.getItem(LS_VOLUMEN))

// ---------- Estado compartido del reproductor (uno solo para toda la app) ----------
const generoGuardado = localStorage.getItem(LS_GENERO)
let st = {
  genero: FUENTES[generoGuardado]?.sets.length ? generoGuardado : 'lofi',
  setId: null, // set cargado en el reproductor
  estado: 'parado', // parado | cargando | sonando | pausado | bloqueado | error
  titulo: '',
  de: null, // nombre del socio que lo puso, si vino de la otra compu
  escuchar: localStorage.getItem(LS_ESCUCHAR) !== '0',
  volumen: Number.isFinite(volGuardado) && localStorage.getItem(LS_VOLUMEN) !== null ? volGuardado : 70, // 0 a 100, por compu
  mute: localStorage.getItem(LS_MUTE) === '1', // silenciado con el parlantito, por compu
  verVideo: false, // mostrar el video en una ventanita
  calidad: localStorage.getItem(LS_CALIDAD) || 'auto', // calidad del video, por compu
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

// Trae los recomendados del momento una vez por sesión y pone los nuevos arriba (sin repetir).
let recomendadosPedidos = false
function cargarRecomendados() {
  if (recomendadosPedidos) return
  recomendadosPedidos = true
  fetch('/api/youtube')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      const nuevos = (d?.sets || []).filter((x) => x?.id && x?.nombre)
      if (nuevos.length < 5) return
      const ids = new Set(nuevos.map((x) => x.id))
      FUENTES.recomendados.sets = [...nuevos, ...FUENTES.recomendados.sets.filter((x) => !ids.has(x.id))]
      set({}) // re-dibuja la lista
    })
    .catch(() => {})
}

// Suma un video a "Lo que busqué".
function recordar(id, nombre) {
  FUENTES.mios.sets = [{ id, nombre: nombre || 'Video de YouTube' }, ...FUENTES.mios.sets.filter((x) => x.id !== id)].slice(0, 30)
  localStorage.setItem(LS_MIOS, JSON.stringify(FUENTES.mios.sets))
}

// La ventanita se agarra de la barra de arriba y se mueve; queda donde la dejaste (por compu).
const LS_VENTANA = 'sanzo_musica_ventana'
function hacerMovible(host) {
  const barra = document.createElement('div')
  barra.className = 'musica-yt-barra'
  barra.textContent = '⠿ Arrastrame'
  host.appendChild(barra)
  // Distancia a los bordes derecho y de abajo, sin dejar que se salga de la pantalla.
  const poner = (der, abajo) => {
    const x = Math.max(4, Math.min(der, window.innerWidth - host.offsetWidth - 4))
    const y = Math.max(4, Math.min(abajo, window.innerHeight - host.offsetHeight - 4))
    host.style.setProperty('--yt-der', `${x}px`)
    host.style.setProperty('--yt-abajo', `${y}px`)
    return [x, y]
  }
  try {
    const [x, y] = JSON.parse(localStorage.getItem(LS_VENTANA)) || []
    if (Number.isFinite(x) && Number.isFinite(y)) {
      host.style.setProperty('--yt-der', `${x}px`)
      host.style.setProperty('--yt-abajo', `${y}px`)
    }
  } catch {
    /* queda en la esquina */
  }
  barra.onpointerdown = (e) => {
    e.preventDefault()
    const caja = host.getBoundingClientRect()
    const desde = { x: e.clientX, y: e.clientY, der: document.documentElement.clientWidth - caja.right, abajo: window.innerHeight - caja.bottom }
    let donde = null
    barra.setPointerCapture(e.pointerId)
    barra.onpointermove = (m) => {
      donde = poner(desde.der - (m.clientX - desde.x), desde.abajo - (m.clientY - desde.y))
    }
    barra.onpointerup = barra.onpointercancel = () => {
      barra.onpointermove = null
      if (donde) localStorage.setItem(LS_VENTANA, JSON.stringify(donde))
    }
  }
}

// La ventanita con el video es el mismo reproductor escondido, pero a la vista.
function mostrarVideo(on) {
  set({ verVideo: on })
  document.querySelector('.musica-yt')?.classList.toggle('a-la-vista', on)
}

let publicarAhora = () => {} // lo engancha MusicaSync: guarda en la base para el otro socio
// Se guarda un toque después, así el botón responde al instante y la base no frena la pantalla.
let publicarTimer = null
// Con el 🎧 apagado la música es privada para los dos lados: no escuchás la del otro y el otro no escucha la tuya.
const publicar = (x, { aunqueApagado = false } = {}) => {
  if (!st.escuchar && !aunqueApagado) return
  clearTimeout(publicarTimer)
  publicarTimer = setTimeout(() => publicarAhora(x), 250)
}
// Lo último que puso el otro socio (lo llena MusicaSync), para sumarse al prender el 🎧.
let remoto = null // { genero, setId, t, at, de }
let player = null
let playerListo = null
let tituloTimer = null
let bloqueoTimer = null

let volTimer = null
let volFrame = 0
let volChequeo = null

// La barrita va de 0 a 100 como la oye el oído: YouTube es muy fuerte abajo, así que se usa una curva.
const volumenYoutube = () => (st.mute || st.volumen === 0 ? 0 : Math.max(1, Math.round((st.volumen / 100) ** 2 * 100)))

// Silenciado o en 0 = mute de verdad. Se vuelve a aplicar cada vez que YouTube cambia de estado
// (al cargar o arrancar un video YouTube a veces ignora lo que se le dijo antes) y se verifica al ratito.
function aplicarVolumen() {
  if (!player?.setVolume) return
  const v = volumenYoutube()
  try {
    if (v === 0) {
      player.mute()
      player.setVolume(0)
    } else {
      player.setVolume(v)
      player.unMute()
    }
  } catch {
    return
  }
  clearTimeout(volChequeo)
  volChequeo = setTimeout(() => {
    const quiereMute = volumenYoutube() === 0
    if (player?.isMuted && player.isMuted() !== quiereMute) aplicarVolumen()
  }, 400)
}
// Mientras se arrastra la barrita se manda como mucho un cambio por cuadro (no se traba).
function aplicarVolumenPronto() {
  if (volFrame) return
  volFrame = requestAnimationFrame(() => {
    volFrame = 0
    aplicarVolumen()
  })
}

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
          // Si quedó un reproductor viejo en la página (por ejemplo tras actualizar el código), se saca.
          document.querySelectorAll('.musica-yt').forEach((n) => n.remove())
          const host = document.createElement('div')
          host.className = 'musica-yt'
          if (st.verVideo) host.classList.add('a-la-vista')
          const div = document.createElement('div')
          host.appendChild(div)
          const cerrar = document.createElement('button')
          cerrar.type = 'button'
          cerrar.className = 'musica-yt-cerrar'
          cerrar.textContent = '✕'
          cerrar.title = 'Ocultar el video (sigue sonando)'
          cerrar.onclick = () => mostrarVideo(false)
          host.appendChild(cerrar)
          hacerMovible(host)
          document.body.appendChild(host)
          player = new YT.Player(div, {
            width: 200,
            height: 200,
            playerVars: { autoplay: 1, controls: 0, playsinline: 1 },
            events: {
              onReady: () => {
                aplicarVolumen()
                resolve(player)
              },
              onStateChange: (e) => {
                const S = window.YT.PlayerState
                aplicarVolumen()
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

// Carga un set y lo pone a sonar. `desde` = segundo donde arrancar (para ir a la par del otro, o para
// retomar donde lo dejaste vos). `autoplay: false` lo deja listo en ese segundo pero sin sonar solo
// (se usa al recargar la página si lo habías dejado en pausa).
async function sonar(genero, setId, { desde = 0, de = null, autoplay = true } = {}) {
  set({ genero, setId, estado: autoplay ? 'cargando' : 'pausado', titulo: '', de })
  const p = await conPlayer()
  const opts = { videoId: setId, startSeconds: Math.max(0, Math.floor(desde)) }
  if (autoplay) p.loadVideoById(opts)
  else p.cueVideoById(opts)
  aplicarVolumen()
  if (st.calidad && st.calidad !== 'auto') p.setPlaybackQuality?.(st.calidad)
  if (!autoplay) return
  // Si el navegador no deja sonar solo (pasa cuando lo puso el otro y no tocaste la página), avisamos.
  clearTimeout(bloqueoTimer)
  bloqueoTimer = setTimeout(() => {
    if (st.estado !== 'cargando' && st.estado !== 'pausado') return
    set({ estado: 'bloqueado' })
    // Chrome no deja sonar hasta que toques la página: arranca con el primer clic o tecla, donde sea.
    const seguir = () => {
      window.removeEventListener('pointerdown', seguir)
      window.removeEventListener('keydown', seguir)
      if (st.estado === 'bloqueado') player?.playVideo()
    }
    window.addEventListener('pointerdown', seguir)
    window.addEventListener('keydown', seguir)
  }, 6000)
}

function pausar({ de = null } = {}) {
  player?.pauseVideo()
  clearInterval(tituloTimer)
  set({ estado: 'pausado', de })
  guardarPosicionPropia()
}

const posicion = () => player?.getCurrentTime?.() || 0

// Guarda dónde vas (set + segundo) en esta compu, para retomar ahí si se recarga la página.
function guardarPosicionPropia() {
  if (!st.setId || !FUENTES[st.genero]) return
  try {
    localStorage.setItem(LS_POS, JSON.stringify({ genero: st.genero, setId: st.setId, nombre: st.titulo, t: posicion(), playing: st.estado === 'sonando' }))
  } catch {
    /* nada */
  }
}
// Cada 5 s mientras suena o está en pausa (no hace falta más seguido: alcanza con no perder más de eso).
setInterval(() => {
  if (st.estado === 'sonando' || st.estado === 'pausado') guardarPosicionPropia()
}, 5000)
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', guardarPosicionPropia)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && guardarPosicionPropia())
}

// Retoma lo que estabas escuchando en esta compu antes de recargar la página. Si lo habías dejado
// sonando, arranca solo (si el navegador no deja, cae en el aviso de "bloqueado" como siempre);
// si lo habías pausado, lo deja listo en ese segundo pero sin sonar.
function retomarPropio() {
  let g = null
  try {
    g = JSON.parse(localStorage.getItem(LS_POS))
  } catch {
    return
  }
  if (!g?.setId || !FUENTES[g.genero] || !setsDe(g.genero).some((x) => x.id === g.setId)) return
  if (g.genero === 'mios') recordar(g.setId, g.nombre)
  sonar(g.genero, g.setId, { desde: g.t || 0, autoplay: g.playing !== false })
}

// Pasa al set siguiente del género. Solo se le avisa al otro socio cuando lo tocó la persona (botón ⏭);
// los saltos automáticos (terminó el set o uno no anda) no se comparten, así no se pisan entre las dos compus.
function siguiente({ porError = false, compartir = false } = {}) {
  const sets = setsDe(st.genero)
  const i = sets.findIndex((x) => x.id === st.setId)
  if (porError && i === sets.length - 1) return set({ estado: 'error' })
  const sig = sets[(i + 1) % sets.length]
  sonar(st.genero, sig.id, { de: compartir ? null : st.de }).then(() => {
    if (compartir) publicar({ sonando: true, genero: st.genero, setId: sig.id, t: 0 })
  })
}

// En desarrollo, al recargar este archivo se apaga el reproductor viejo para que no quede sonando solo.
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    try {
      player?.destroy?.()
    } catch {
      /* nada */
    }
    document.querySelectorAll('.musica-yt').forEach((n) => n.remove())
  })
}

// La portada del Inicio pausa la música mientras se escucha un video del banner, y la retoma al mutearlo.
// Es solo en esta compu: no se le avisa al otro socio.
let pausadaPorBanner = false
export function bannerConSonido(on) {
  if (on) {
    if (st.estado === 'sonando' && player) {
      pausadaPorBanner = true
      player.pauseVideo()
    }
  } else if (pausadaPorBanner) {
    pausadaPorBanner = false
    if (st.estado === 'pausado') player?.playVideo()
  }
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
      set({ estado: 'sonando', de: null }) // se ve al instante; YouTube confirma enseguida
      aplicarVolumen()
      player.playVideo()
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
  // Un video elegido en el buscador.
  async elegirVideo(id, nombre) {
    recordar(id, nombre)
    mostrarVideo(true)
    localStorage.setItem(LS_GENERO, 'mios')
    await sonar('mios', id)
    publicar({ sonando: true, genero: 'mios', setId: id, t: 0, nombre })
  },
  async elegirSet(id) {
    await sonar(st.genero, id)
    publicar({ sonando: true, genero: st.genero, setId: id, t: 0 })
  },
  siguiente: () => siguiente({ compartir: true }),
  // Vuelve 10 segundos atrás en lo que está sonando ahora.
  atrasar() {
    if (!player?.seekTo) return
    player.seekTo(Math.max(0, posicion() - 10), true)
    guardarPosicionPropia()
  },
  // Pasa a la siguiente calidad disponible para este video (ciclo: Auto → la más alta → ... ).
  calidad() {
    const disponibles = (player?.getAvailableQualityLevels?.() || []).filter((q) => q !== 'auto')
    const niveles = ['auto', ...disponibles]
    if (niveles.length < 2) return
    const sig = niveles[(niveles.indexOf(st.calidad) + 1) % niveles.length]
    localStorage.setItem(LS_CALIDAD, sig)
    set({ calidad: sig })
    player?.setPlaybackQuality?.(sig)
  },
  volumen(v) {
    const vol = Math.max(0, Math.min(100, Math.round(v)))
    if (vol === st.volumen && !st.mute) return
    if (st.mute) localStorage.setItem(LS_MUTE, '0')
    set({ volumen: vol, mute: false })
    aplicarVolumenPronto()
    // Se guarda un ratito después de soltar, no en cada movimiento de la barrita.
    clearTimeout(volTimer)
    volTimer = setTimeout(() => localStorage.setItem(LS_VOLUMEN, String(vol)), 300)
  },
  silenciar() {
    const mute = !(st.mute || st.volumen === 0)
    localStorage.setItem(LS_MUTE, mute ? '1' : '0')
    // Si estaba en 0 y se toca el parlantito, vuelve a un volumen que se oiga.
    if (!mute && st.volumen === 0) set({ volumen: 50 })
    set({ mute })
    aplicarVolumen()
  },
  escuchar(on) {
    localStorage.setItem(LS_ESCUCHAR, on ? '1' : '0')
    const sonandoAca = st.estado === 'sonando' || st.estado === 'cargando'
    if (!on && st.de && (sonandoAca || st.estado === 'bloqueado')) pausar()
    else if (!on && sonandoAca) publicar({ sonando: false, genero: st.genero, setId: st.setId, t: posicion() }, { aunqueApagado: true })
    set({ escuchar: on })
    if (!on) return
    // Al prenderlo: si el otro está escuchando algo, te sumás a lo suyo en el mismo segundo.
    const fresco = remoto && Date.now() - new Date(remoto.at).getTime() < 6 * 3600 * 1000
    if (fresco && FUENTES[remoto.genero]) {
      if (remoto.genero === 'mios') recordar(remoto.setId, remoto.nombre)
      const pasaron = (Date.now() - new Date(remoto.at).getTime()) / 1000
      sonar(remoto.genero, remoto.setId, { desde: (remoto.t || 0) + Math.max(0, pasaron), de: remoto.de })
    } else if (sonandoAca && !st.de) {
      // Si el otro no escucha nada y vos sí, ahora le llega lo tuyo.
      publicar({ sonando: true, genero: st.genero, setId: st.setId, t: posicion() })
    }
  },
}

// ---------- Sincroniza con el otro socio (va en el Layout, siempre montado) ----------
export function MusicaSync() {
  const { state, updateSettings, currentUser } = useApp()
  const m = state.settings.musica
  const visto = useRef(m?.at || null) // lo que ya estaba al abrir el hub no se reproduce solo

  // Al abrir el hub (o recargar la página), retoma lo que vos mismo estabas escuchando en esta
  // compu, en vez de arrancar siempre de cero. Una sola vez por carga.
  useEffect(() => {
    retomarPropio()
  }, [])

  useEffect(() => {
    publicarAhora = (x) => {
      // De "Lo que busqué" viaja también el nombre: el otro socio no lo tiene en su lista.
      const nombre = x.genero === 'mios' ? FUENTES.mios.sets.find((v) => v.id === x.setId)?.nombre : undefined
      updateSettings({ musica: { ...x, ...(nombre && { nombre }), por: currentUser, at: new Date().toISOString() } })
    }
    return () => {
      publicarAhora = () => {}
    }
  }, [updateSettings, currentUser])

  // Se guarda siempre lo que está sonando en la otra compu (aunque tengas el 🎧 apagado).
  useEffect(() => {
    remoto =
      m?.sonando && m.por && m.por !== currentUser && m.at
        ? { genero: m.genero, setId: m.setId, nombre: m.nombre, t: m.t, at: m.at, de: state.partners?.[m.por]?.name || 'tu socio' }
        : null
  }, [m, currentUser, state.partners])

  useEffect(() => {
    if (!m?.at || m.at === visto.current) return
    visto.current = m.at
    if (m.por === currentUser || !st.escuchar || !FUENTES[m.genero]) return
    const de = state.partners?.[m.por]?.name || 'tu socio'
    if (m.sonando) {
      if (m.genero === 'mios') recordar(m.setId, m.nombre)
      const pasaron = (Date.now() - new Date(m.at).getTime()) / 1000
      sonar(m.genero, m.setId, { desde: (m.t || 0) + Math.max(0, pasaron), de })
    } else if (st.estado === 'sonando' || st.estado === 'cargando') pausar({ de })
  }, [m, currentUser, state.partners])

  return null
}

// Qué está escuchando el otro socio (como Spotify). Devuelve null si no puso nada o ya quedó viejo.
export function useEscuchandoSocio() {
  const { state, currentUser } = useApp()
  const m = state.settings.musica
  if (!m?.sonando || !m.por || m.por === currentUser || !FUENTES[m.genero]) return null
  // Si hace más de 6 horas que lo puso, ya no se muestra (seguro quedó viejo).
  if (m.at && Date.now() - new Date(m.at).getTime() > 6 * 3600 * 1000) return null
  const set = FUENTES[m.genero].sets.find((x) => x.id === m.setId)
  return { por: m.por, genero: m.genero === 'mios' ? 'un video' : FUENTES[m.genero].label, set: set?.nombre || m.nombre || null }
}

// Ondas animadas chiquitas (las mismas del reproductor).
export function OndasMusica() {
  return (
    <span className="musica-ondas" aria-hidden>
      <i />
      <i />
      <i />
    </span>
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
function IconAtras(props) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <rect x="5" y="5.5" width="2.6" height="13" rx="1" />
      <path d="M19 6.2v11.6a.8.8 0 0 1-1.2.7l-8.6-5.8a.8.8 0 0 1 0-1.4l8.6-5.8a.8.8 0 0 1 1.2.7z" />
    </svg>
  )
}
function IconVolumen({ nivel, ...props }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
      {nivel === 0 ? (
        <path d="M16 9.5l5 5M21 9.5l-5 5" />
      ) : (
        <>
          <path d="M15.5 9.5a3.5 3.5 0 0 1 0 5" />
          {nivel > 50 && <path d="M18 7a7 7 0 0 1 0 10" />}
        </>
      )}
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

function IconBuscar(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </svg>
  )
}

function IconPantalla(props) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M10.5 9.5v5l4-2.5z" fill="currentColor" />
    </svg>
  )
}

// Link de YouTube pegado (watch, youtu.be, shorts, live) → id del video.
const idDeLink = (t) => t.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/)?.[1]
const duracion = (s) => (!s ? 'en vivo' : `${s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}` : Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)

// Mini YouTube: una ventana grande con una portada (lo que pusiste y lo recomendado) y el buscador.
let ultimaBusqueda = { q: '', videos: null } // queda al cerrar y volver a abrir
const ATAJOS = ['Cele Arrabal', 'Cachengue 2026', 'Techengue', 'Rock nacional', 'Lofi', 'Reggaetón 2026']

function Videos({ titulo, videos, actual, onElegir }) {
  if (!videos.length) return null
  return (
    <section>
      <h3 className="yt-titulo">{titulo}</h3>
      <div className="yt-grilla">
        {videos.map((v) => (
          <button key={v.id} type="button" className={v.id === actual ? 'active' : ''} onClick={() => onElegir(v)} title={v.nombre}>
            <img src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`} alt="" loading="lazy" />
            <span className="yt-nombre">{v.nombre}</span>
            {v.detalle && <span className="muted small">{v.detalle}</span>}
          </button>
        ))}
      </div>
    </section>
  )
}

function Buscador({ onCerrar }) {
  const { setId } = useMusica()
  const [q, setQ] = useState(ultimaBusqueda.q)
  const [videos, setVideos] = useState(ultimaBusqueda.videos) // null = portada
  const [estado, setEstado] = useState('') // '' | buscando | error

  const elegir = (v) => {
    acciones.elegirVideo(v.id, v.completo || v.nombre)
    onCerrar()
  }

  const buscar = async (texto) => {
    if (!texto) return
    const id = idDeLink(texto)
    // El nombre real lo da el reproductor apenas arranca.
    if (id) return elegir({ id, nombre: 'Video de un link' })
    setQ(texto)
    setEstado('buscando')
    try {
      const r = await fetch(`/api/youtube?q=${encodeURIComponent(texto)}`)
      if (!r.ok) throw new Error()
      const d = await r.json()
      ultimaBusqueda = { q: texto, videos: d.videos || [] }
      setVideos(ultimaBusqueda.videos)
      setEstado('')
    } catch {
      setEstado('error')
    }
  }

  const inicio = () => {
    ultimaBusqueda = { q: '', videos: null }
    setQ('')
    setVideos(null)
    setEstado('')
  }

  return (
    <Modal open onClose={onCerrar} title="YouTube" subtitle="Tocá un video y se pone a sonar." size="yt">
      <form
        className="yt-form"
        onSubmit={(e) => {
          e.preventDefault()
          buscar(q.trim())
        }}
      >
        <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscá en YouTube o pegá un link" autoFocus />
        <button type="submit" className="btn btn-primary">
          Buscar
        </button>
      </form>
      <div className="yt-atajos">
        <button type="button" className={videos === null ? 'active' : ''} onClick={inicio}>
          Inicio
        </button>
        {ATAJOS.map((a) => (
          <button key={a} type="button" className={videos !== null && q === a ? 'active' : ''} onClick={() => buscar(a)}>
            {a}
          </button>
        ))}
      </div>
      {estado === 'buscando' && <p className="muted">Buscando…</p>}
      {estado === 'error' && <p className="muted">No se pudo buscar. Probá de nuevo o pegá el link del video.</p>}
      {estado === '' && videos?.length === 0 && <p className="muted">No encontré nada con eso.</p>}
      {estado !== 'buscando' &&
        (videos === null ? (
          <>
            <Videos titulo="Lo último que pusiste" videos={FUENTES.mios.sets.slice(0, 4)} actual={setId} onElegir={elegir} />
            <Videos titulo="Recomendados" videos={FUENTES.recomendados.sets} actual={setId} onElegir={elegir} />
          </>
        ) : (
          <Videos
            titulo={`Resultados de "${ultimaBusqueda.q}"`}
            videos={videos.map((v) => ({ ...v, detalle: `${v.canal} · ${duracion(v.dur)}`, completo: v.canal ? `${v.nombre} · ${v.canal}` : v.nombre }))}
            actual={setId}
            onElegir={elegir}
          />
        ))}
    </Modal>
  )
}

// ---------- El botón de música al lado del chat: para manejarla desde cualquier sección ----------
export function MusicaFlotante() {
  const m = useMusica()
  const [abierto, setAbierto] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const cajaRef = useRef(null)

  useEffect(cargarRecomendados, [])

  useEffect(() => {
    if (!abierto) return
    const cerrar = (e) => !cajaRef.current?.contains(e.target) && setAbierto(false)
    document.addEventListener('mousedown', cerrar)
    return () => document.removeEventListener('mousedown', cerrar)
  }, [abierto])

  const sonando = m.estado === 'sonando' || m.estado === 'cargando'
  const puesta = m.setId && m.estado !== 'parado'
  const silenciado = m.mute || m.volumen === 0
  const nombre = (puesta && (FUENTES[m.genero].sets.find((x) => x.id === m.setId)?.nombre || m.titulo)) || 'Música para laburar'

  return (
    <div className="musica-flotante" ref={cajaRef}>
      {abierto && (
        <div className="musica-flotante-panel">
          <div className="musica-flotante-nombre" title={nombre}>
            {m.estado === 'cargando' ? 'Cargando…' : nombre}
          </div>
          <div className="musica-flotante-botones">
            {puesta && (
              <button type="button" className="musica-sig" onClick={acciones.atrasar} title="Retroceder 10 segundos" aria-label="Retroceder 10 segundos">
                <IconAtras width={14} height={14} />
              </button>
            )}
            <button type="button" className="musica-play" onClick={acciones.play} title={sonando ? 'Pausar' : 'Reproducir'} aria-label={sonando ? 'Pausar' : 'Reproducir'}>
              {sonando ? <IconPausa width={16} height={16} /> : <IconPlay width={16} height={16} />}
            </button>
            {puesta && (
              <button type="button" className="musica-sig" onClick={acciones.siguiente} title="Otro set" aria-label="Otro set">
                <IconSiguiente width={14} height={14} />
              </button>
            )}
            {puesta && (
              <button
                type="button"
                className={`musica-sig ${m.verVideo ? 'musica-viendo' : ''}`}
                onClick={() => mostrarVideo(!m.verVideo)}
                title={m.verVideo ? 'Ocultar el video (sigue sonando)' : 'Ver el video'}
                aria-label={m.verVideo ? 'Ocultar el video' : 'Ver el video'}
              >
                <IconPantalla width={17} height={17} />
              </button>
            )}
            {puesta && (
              <button type="button" className="musica-sig musica-calidad" onClick={acciones.calidad} title="Cambiar la calidad del video" aria-label="Cambiar la calidad del video">
                {CALIDAD_CORTA[m.calidad] || m.calidad}
              </button>
            )}
            <button
              type="button"
              className="musica-sig"
              onClick={() => {
                setAbierto(false)
                setBuscando(true)
              }}
              title="Buscar en YouTube"
              aria-label="Buscar en YouTube"
            >
              <IconBuscar width={15} height={15} />
            </button>
          </div>
          <div className="musica-vol">
            <button type="button" className="musica-sig" onClick={acciones.silenciar} title={silenciado ? 'Activar sonido' : 'Silenciar'} aria-label={silenciado ? 'Activar sonido' : 'Silenciar'}>
              <IconVolumen nivel={silenciado ? 0 : m.volumen} width={16} height={16} />
            </button>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={silenciado ? 0 : m.volumen}
              onChange={(e) => acciones.volumen(Number(e.target.value))}
              aria-label="Volumen"
              style={{ '--vol': `${silenciado ? 0 : m.volumen}%` }}
            />
          </div>
          <button
            type="button"
            className={`musica-flotante-compartir ${m.escuchar ? 'activa' : ''}`}
            onClick={() => acciones.escuchar(!m.escuchar)}
            aria-pressed={m.escuchar}
            title={m.escuchar ? 'Tu socio escucha lo tuyo y vos lo suyo. Tocá para que sea solo tuya.' : 'Ni vos escuchás la de tu socio ni tu socio la tuya. Tocá para compartir.'}
          >
            <span>🎧 {m.escuchar ? 'Escuchando juntos' : 'Solo para mí'}</span>
            <i aria-hidden />
          </button>
        </div>
      )}
      <button
        type="button"
        className={`chat-flotante-boton ${sonando ? 'musica-flotante-sonando' : ''}`}
        onClick={() => setAbierto((x) => !x)}
        title="Música"
        aria-label="Música"
        aria-expanded={abierto}
      >
        🎵
      </button>
      {buscando && <Buscador onCerrar={() => setBuscando(false)} />}
    </div>
  )
}

// ---------- El reproductor del encabezado del Inicio ----------
export default function Musica() {
  const m = useMusica()
  const [menu, setMenu] = useState(null) // null | 'generos' | 'sets' | 'buscar'
  const cajaRef = useRef(null)

  useEffect(cargarRecomendados, [])

  // El reproductor de YouTube se prepara apenas se abre el Inicio, así el primer play es inmediato.
  useEffect(() => {
    const id = setTimeout(() => conPlayer(), 1500)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    if (!menu || menu === 'buscar') return // el buscador es una ventana aparte y se cierra sola
    const cerrar = (e) => !cajaRef.current?.contains(e.target) && setMenu(null)
    document.addEventListener('mousedown', cerrar)
    return () => document.removeEventListener('mousedown', cerrar)
  }, [menu])

  const sonando = m.estado === 'sonando' || m.estado === 'cargando'
  const silenciado = m.mute || m.volumen === 0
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
      {m.setId && m.estado !== 'parado' && (
        <button type="button" className="musica-sig" onClick={acciones.atrasar} title="Retroceder 10 segundos" aria-label="Retroceder 10 segundos">
          <IconAtras width={14} height={14} />
        </button>
      )}
      <button type="button" className="musica-play" onClick={acciones.play} title={sonando ? 'Pausar' : 'Reproducir'} aria-label={sonando ? 'Pausar' : 'Reproducir'}>
        {sonando ? <IconPausa width={16} height={16} /> : <IconPlay width={16} height={16} />}
      </button>
      <div className="musica-info">
        <button type="button" className="musica-genero" onClick={() => setMenu((x) => (x === 'generos' ? null : 'generos'))} title="Elegir género">
          {FUENTES[m.genero].label} <span aria-hidden>▾</span>
        </button>
        <div className="musica-titulo" title={m.titulo || sub}>
          {sonando && (
            <span className="musica-ondas" aria-hidden>
              <i />
              <i />
              <i />
            </span>
          )}
          <span>{sub}</span>
        </div>
      </div>
      <div className="musica-vol" onWheel={(e) => acciones.volumen((m.mute ? 0 : m.volumen) + (e.deltaY < 0 ? 5 : -5))}>
        <button
          type="button"
          className="musica-sig"
          onClick={acciones.silenciar}
          title={silenciado ? 'Activar sonido' : `Silenciar (volumen ${m.volumen}%)`}
          aria-label={silenciado ? 'Activar sonido' : 'Silenciar'}
        >
          <IconVolumen nivel={silenciado ? 0 : m.volumen} width={16} height={16} />
        </button>
        <input
          type="range"
          min="0"
          max="100"
          step="1"
          value={silenciado ? 0 : m.volumen}
          onChange={(e) => acciones.volumen(Number(e.target.value))}
          title={`Volumen ${silenciado ? 0 : m.volumen}%`}
          aria-label="Volumen"
          style={{ '--vol': `${silenciado ? 0 : m.volumen}%` }}
        />
      </div>
      {m.setId && m.estado !== 'parado' && (
        <button
          type="button"
          className={`musica-sig ${m.verVideo ? 'musica-viendo' : ''}`}
          onClick={() => mostrarVideo(!m.verVideo)}
          title={m.verVideo ? 'Ocultar el video (sigue sonando)' : 'Ver el video'}
          aria-label={m.verVideo ? 'Ocultar el video' : 'Ver el video'}
          aria-pressed={m.verVideo}
        >
          <IconPantalla width={17} height={17} />
        </button>
      )}
      <button type="button" className="musica-sig" onClick={() => setMenu((x) => (x === 'buscar' ? null : 'buscar'))} title="Buscar en YouTube" aria-label="Buscar en YouTube">
        <IconBuscar width={15} height={15} />
      </button>
      <button type="button" className="musica-sig" onClick={() => setMenu((x) => (x === 'sets' ? null : 'sets'))} title="Elegir set" aria-label="Elegir set">
        <IconLista width={15} height={15} />
      </button>
      {m.setId && m.estado !== 'parado' && (
        <button type="button" className="musica-sig" onClick={acciones.siguiente} title="Otro set" aria-label="Otro set">
          <IconSiguiente width={14} height={14} />
        </button>
      )}
      {m.setId && m.estado !== 'parado' && (
        <button type="button" className="musica-sig musica-calidad" onClick={acciones.calidad} title="Cambiar la calidad del video" aria-label="Cambiar la calidad del video">
          {CALIDAD_CORTA[m.calidad] || m.calidad}
        </button>
      )}
      {menu === 'buscar' && <Buscador onCerrar={() => setMenu(null)} />}
      {menu === 'generos' && (
        <div className="musica-lista">
          <div className="musica-lista-titulo">Género</div>
          <div className="musica-lista-scroll">
            {Object.entries(FUENTES).filter(([, f]) => f.sets.length).map(([k, f]) => (
              <button
                key={k}
                type="button"
                className={k === m.genero ? 'active' : ''}
                onClick={() => {
                  setMenu(null)
                  acciones.genero(k)
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {menu === 'sets' && (
        <div className="musica-lista">
          <div className="musica-lista-titulo">{FUENTES[m.genero].label}</div>
          <div className="musica-lista-scroll">
            {FUENTES[m.genero].sets.map((x) => (
              <button
                key={x.id}
                type="button"
                className={x.id === m.setId ? 'active' : ''}
                onClick={() => {
                  setMenu(null)
                  acciones.elegirSet(x.id)
                }}
              >
                {x.id === m.setId && sonando ? '♪ ' : ''}
                {x.nombre}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
