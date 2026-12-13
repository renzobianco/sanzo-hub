// Sala de llamada del búnker, tipo canal de voz de Discord.
// - Audio y pantalla van directo de compu a compu (WebRTC). Nada pasa por un servidor nuestro.
// - Supabase Realtime hace de "telefonista": por el canal 'sanzo-llamada' se avisa quién está
//   en la sala (presence) y se pasan los mensajes para conectar las dos compus (broadcast).
// - El estado vive acá arriba (no en la página), así se puede seguir hablando mientras se
//   navega por otras secciones del hub.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, Fragment } from 'react'
import { otroDia, nombreDelDia } from '../lib/diaChat.js'
import { supabase, supabaseReady, STATE_TABLE } from '../lib/supabase.js'
import { useApp } from '../context/AppContext.jsx'
import { Avatar } from './ui/ImageUpload.jsx'
import { notificar } from '../lib/avisoVenta.js'
import { IconMic, IconMicOff, IconHeadphones, IconHeadphonesOff, IconScreen, IconPhoneOff, IconCam, IconCamOff } from './ui/Icons.jsx'

const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }]
const PREF_MIC = 'sanzo-llamada-mic'
// Si recargás la página (F5) estando en la sala, al volver a cargar el hub te reengancha solo
// (no hay forma de que el micrófono/WebRTC sobrevivan la recarga, pero sí de no dejarte afuera).
const SALA_ACTIVA = 'sanzo-llamada-activa'
const CHAT_ID = 'llamada_chat' // fila de sanzo_state con los últimos mensajes del chat de la sala
const CHAT_MAX = 200
export const NOMBRE_SALA = 'REUNIONES HOMOSEXUALES RENZO-MIANI'

const LlamadaCtx = createContext(null)
export const useLlamada = () => useContext(LlamadaCtx)

const nombreDe = (partners, user) => partners?.[user]?.name || (user === 'santino' ? 'Santino' : user === 'renzo' ? 'Renzo' : user)

// ---------- Sonidos cortitos al entrar/salir (como Discord) ----------
let ctxSonidos = null
function tono(notas) {
  try {
    ctxSonidos = ctxSonidos || new AudioContext()
    const t0 = ctxSonidos.currentTime
    notas.forEach((f, i) => {
      const o = ctxSonidos.createOscillator()
      const g = ctxSonidos.createGain()
      o.type = 'sine'
      o.frequency.value = f
      const t = t0 + i * 0.11
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
      o.connect(g).connect(ctxSonidos.destination)
      o.start(t)
      o.stop(t + 0.2)
    })
  } catch {
    /* sin sonido, no pasa nada */
  }
}
const sonarEntra = () => tono([523, 784])
const sonarSale = () => tono([784, 523])
const sonarMute = (muteado) => tono(muteado ? [440] : [660])
const sonarMensaje = () => tono([880])

// ---------- ¿Está hablando? (círculo verde alrededor de la foto) ----------
let ctxAnalisis = null
export function useHablando(stream, activo = true) {
  const [hablando, setHablando] = useState(false)
  useEffect(() => {
    if (!stream || !activo || !stream.getAudioTracks().length) {
      setHablando(false)
      return
    }
    let src
    let timer
    try {
      ctxAnalisis = ctxAnalisis || new AudioContext()
      if (ctxAnalisis.state === 'suspended') ctxAnalisis.resume().catch(() => {})
      src = ctxAnalisis.createMediaStreamSource(stream)
      const an = ctxAnalisis.createAnalyser()
      an.fftSize = 512
      src.connect(an)
      const buf = new Uint8Array(an.fftSize)
      let ultimo = 0
      timer = setInterval(() => {
        an.getByteTimeDomainData(buf)
        let sum = 0
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128
          sum += v * v
        }
        const rms = Math.sqrt(sum / buf.length)
        const now = Date.now()
        if (rms > 0.035) ultimo = now
        setHablando(now - ultimo < 300)
      }, 90)
    } catch {
      /* navegador sin Web Audio: sin indicador */
    }
    return () => {
      clearInterval(timer)
      try {
        src?.disconnect()
      } catch {
        /* nada */
      }
    }
  }, [stream, activo])
  return hablando
}

// ---------- Audio de los demás: siempre montado, aunque estés en otra sección ----------
function AudioRemoto({ stream, ensordecido, volumen }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream
  }, [stream])
  useEffect(() => {
    if (!ref.current) return
    ref.current.muted = ensordecido
    ref.current.volume = Math.max(0, Math.min(1, volumen ?? 1))
  }, [ensordecido, volumen])
  return <audio ref={ref} autoPlay playsInline />
}

export function LlamadaProvider({ children }) {
  const { state, currentUser } = useApp()
  const partners = state.partners

  const miId = useMemo(() => `${currentUser || 'x'}:${Math.random().toString(36).slice(2, 8)}`, [currentUser])
  const canalRef = useRef(null)
  const pcsRef = useRef(new Map()) // peerId -> { pc, polite, makingOffer, ignoreOffer }
  const micRef = useRef(null)
  const pantallaRef = useRef(null)
  const camaraRef = useRef(null)
  const camIdsRef = useRef(new Map()) // peerId -> id del stream de su cámara (para no confundirla con su pantalla)
  const enLlamadaRef = useRef(false)
  const entreAtRef = useRef(null)

  const [presentes, setPresentes] = useState([]) // [{ id, user, enLlamada, muteado, ensordecido, compartiendo }]
  const [enLlamada, setEnLlamada] = useState(false)
  const [entreAt, setEntreAt] = useState(null)
  const [conectando, setConectando] = useState(false)
  const [muteado, setMuteado] = useState(false)
  const [ensordecido, setEnsordecido] = useState(false)
  const [miMic, setMiMic] = useState(null)
  const [miPantalla, setMiPantalla] = useState(null)
  const [miCamara, setMiCamara] = useState(null)
  const [remotos, setRemotos] = useState({}) // peerId -> { audio: MediaStream|null, pantalla: MediaStream|null, estado }
  const [error, setError] = useState('')
  const [micElegido, setMicElegido] = useState(() => localStorage.getItem(PREF_MIC) || '')
  const [volumenes, setVolumenes] = useState({}) // user -> 0..1
  const [mensajes, setMensajes] = useState([]) // chat de la sala: [{ id, user, texto, at }]
  const [noLeidos, setNoLeidos] = useState(0)
  const [chatVisible, setChatVisibleState] = useState(false)
  const [avisoChat, setAvisoChat] = useState(null) // último mensaje que llegó sin estar mirando el chat (globito)
  const chatVisibleRef = useRef(false)
  const partnersRef = useRef(partners)
  useEffect(() => {
    partnersRef.current = partners
  }, [partners])

  const enviar = useCallback(
    (to, data) => {
      canalRef.current?.send({ type: 'broadcast', event: 'senal', payload: { from: miId, to, ...data } })
    },
    [miId],
  )

  const publicarEstado = useCallback(
    (extra = {}) => {
      const c = canalRef.current
      if (!c) return
      c.track({
        user: currentUser,
        enLlamada: enLlamadaRef.current,
        muteado: extra.muteado ?? false,
        ensordecido: extra.ensordecido ?? false,
        compartiendo: extra.compartiendo ?? false,
        camara: extra.camara ?? false,
        // Cuándo entró a la sala: el timer cuenta desde el primero que entró (como Discord).
        entroAt: entreAtRef.current,
        desde: Date.now(),
      }).catch(() => {})
    },
    [currentUser],
  )

  // Lo que mando a los demás cada vez que cambia algo mío.
  const estadoRef = useRef({ muteado, ensordecido, compartiendo: false, camara: false })
  useEffect(() => {
    estadoRef.current = { muteado, ensordecido, compartiendo: Boolean(miPantalla), camara: Boolean(miCamara) }
    publicarEstado(estadoRef.current)
  }, [muteado, ensordecido, miPantalla, miCamara, enLlamada, publicarEstado])

  const setRemoto = useCallback((peerId, patch) => {
    setRemotos((r) => ({ ...r, [peerId]: { audio: null, pantalla: null, camara: null, estado: 'conectando', ...r[peerId], ...patch } }))
  }, [])

  const cerrarPeer = useCallback((peerId) => {
    const p = pcsRef.current.get(peerId)
    if (p) {
      try {
        p.pc.close()
      } catch {
        /* ya estaba cerrada */
      }
      pcsRef.current.delete(peerId)
    }
    setRemotos((r) => {
      if (!r[peerId]) return r
      const n = { ...r }
      delete n[peerId]
      return n
    })
  }, [])

  // Conexión con un compañero ("perfect negotiation": cualquiera de los dos puede renegociar,
  // por ejemplo al compartir pantalla, sin pisarse).
  const crearPeer = useCallback(
    (peerId) => {
      if (pcsRef.current.has(peerId)) return pcsRef.current.get(peerId)
      const pc = new RTCPeerConnection({ iceServers: ICE })
      const p = { pc, polite: miId > peerId, makingOffer: false, ignoreOffer: false, pantallaSenders: [], camaraSenders: [] }
      pcsRef.current.set(peerId, p)
      setRemoto(peerId, {})

      const mic = micRef.current
      if (mic) for (const t of mic.getTracks()) pc.addTrack(t, mic)
      const pant = pantallaRef.current
      if (pant) for (const t of pant.getTracks()) p.pantallaSenders.push(pc.addTrack(t, pant))
      const cam = camaraRef.current
      if (cam) {
        enviar(peerId, { camaraId: cam.id })
        for (const t of cam.getTracks()) p.camaraSenders.push(pc.addTrack(t, cam))
      }

      pc.onnegotiationneeded = async () => {
        try {
          p.makingOffer = true
          await pc.setLocalDescription()
          enviar(peerId, { description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } })
        } catch (e) {
          console.warn('[llamada] negociación', e)
        } finally {
          p.makingOffer = false
        }
      }
      pc.onicecandidate = ({ candidate }) => {
        if (candidate) enviar(peerId, { candidate: candidate.toJSON() })
      }
      pc.onconnectionstatechange = () => {
        const s = pc.connectionState
        setRemoto(peerId, { estado: s })
        if (s === 'failed') pc.restartIce?.()
      }
      pc.ontrack = ({ track, streams }) => {
        const stream = streams[0] || new MediaStream([track])
        const actualizar = () => {
          const tieneVideo = stream.getVideoTracks().some((t) => t.readyState === 'live')
          if (tieneVideo) return setRemoto(peerId, camIdsRef.current.get(peerId) === stream.id ? { camara: stream } : { pantalla: stream })
          // El primer audio que llega es su micrófono. Un audio después (el de la pantalla) se
          // escucha por el reproductor de la pantalla cuando llega su video.
          if (track.kind === 'audio')
            setRemotos((r) => {
              const actual = r[peerId]?.audio
              if (actual && actual !== stream && actual.getAudioTracks().some((t) => t.readyState === 'live')) return r
              return { ...r, [peerId]: { pantalla: null, estado: 'conectando', ...r[peerId], audio: stream } }
            })
        }
        actualizar()
        // Cuando deja de compartir, el video se termina / se va del stream.
        const sacarVideo = (r) => {
          const x = r[peerId]
          if (!x) return r
          if (x.pantalla === stream) return { ...r, [peerId]: { ...x, pantalla: null } }
          if (x.camara === stream) return { ...r, [peerId]: { ...x, camara: null } }
          return r
        }
        track.onended = () => track.kind === 'video' && setRemotos(sacarVideo)
        stream.onremovetrack = () => {
          if (!stream.getVideoTracks().length) setRemotos(sacarVideo)
        }
      }
      return p
    },
    [miId, enviar, setRemoto],
  )

  const alRecibirSenal = useCallback(
    async ({ payload }) => {
      if (!payload || payload.to !== miId || !enLlamadaRef.current) return
      const { from, description, candidate, chau, pantallaFin, camaraId, camaraFin } = payload
      if (chau) return cerrarPeer(from)
      if (camaraId) {
        camIdsRef.current.set(from, camaraId)
        return
      }
      if (camaraFin) {
        setRemotos((r) => (r[from] ? { ...r, [from]: { ...r[from], camara: null } } : r))
        return
      }
      if (pantallaFin) {
        setRemotos((r) => (r[from] ? { ...r, [from]: { ...r[from], pantalla: null } } : r))
        return
      }
      const p = pcsRef.current.get(from) || crearPeer(from)
      const { pc } = p
      try {
        if (description) {
          const choque = description.type === 'offer' && (p.makingOffer || pc.signalingState !== 'stable')
          p.ignoreOffer = !p.polite && choque
          if (p.ignoreOffer) return
          await pc.setRemoteDescription(description)
          if (description.type === 'offer') {
            await pc.setLocalDescription()
            enviar(from, { description: { type: pc.localDescription.type, sdp: pc.localDescription.sdp } })
          }
        } else if (candidate) {
          try {
            await pc.addIceCandidate(candidate)
          } catch (e) {
            if (!p.ignoreOffer) throw e
          }
        }
      } catch (e) {
        console.warn('[llamada] señal', e)
      }
    },
    [miId, crearPeer, cerrarPeer, enviar],
  )
  const senalRef = useRef(alRecibirSenal)
  useEffect(() => {
    senalRef.current = alRecibirSenal
  }, [alRecibirSenal])

  // Canal siempre abierto mientras el hub está abierto: así ves quién está en la sala aunque no entres.
  useEffect(() => {
    if (!supabaseReady || !currentUser) return
    const canal = supabase.channel('sanzo-llamada', { config: { presence: { key: miId }, broadcast: { self: false } } })
    canalRef.current = canal
    canal
      .on('presence', { event: 'sync' }, () => {
        const st = canal.presenceState()
        const lista = Object.entries(st).map(([id, metas]) => ({ id, ...(metas[metas.length - 1] || {}) }))
        setPresentes(lista)
      })
      .on('broadcast', { event: 'senal' }, (m) => senalRef.current(m))
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        if (!payload?.id) return
        setMensajes((ms) => (ms.some((x) => x.id === payload.id) ? ms : [...ms, payload].slice(-CHAT_MAX)))
        if (!chatVisibleRef.current) {
          setNoLeidos((n) => n + 1)
          setAvisoChat(payload)
          sonarMensaje()
          // Con el hub en otra pestaña o minimizado: notificación del sistema (si las tiene permitidas).
          if (document.hidden) notificar(`💬 ${nombreDe(partnersRef.current, payload.user)}`, payload.texto)
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') publicarEstado(estadoRef.current)
      })
    return () => {
      canalRef.current = null
      supabase.removeChannel(canal)
    }
  }, [currentUser, miId, publicarEstado])

  // ---- Chat de la sala: llega al toque por el canal y queda guardado en la base (últimos 200) ----
  useEffect(() => {
    if (!supabaseReady || !currentUser) return
    let cancel = false
    supabase
      .from(STATE_TABLE)
      .select('payload')
      .eq('id', CHAT_ID)
      .maybeSingle()
      .then(({ data }) => {
        const guardados = Array.isArray(data?.payload?.mensajes) ? data.payload.mensajes : []
        if (!cancel && guardados.length)
          setMensajes((ms) => {
            const porId = new Map([...guardados, ...ms].map((m) => [m.id, m]))
            return [...porId.values()].sort((a, b) => a.at - b.at).slice(-CHAT_MAX)
          })
      })
    return () => {
      cancel = true
    }
  }, [currentUser])

  const enviarMensaje = useCallback(
    async (texto) => {
      const limpio = String(texto || '').trim().slice(0, 2000)
      if (!limpio || !currentUser) return
      const msg = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, user: currentUser, texto: limpio, at: Date.now() }
      setMensajes((ms) => [...ms, msg].slice(-CHAT_MAX))
      canalRef.current?.send({ type: 'broadcast', event: 'chat', payload: msg })
      try {
        // Se relee antes de guardar para no pisar un mensaje que mandó el otro recién.
        const { data } = await supabase.from(STATE_TABLE).select('payload').eq('id', CHAT_ID).maybeSingle()
        const previos = Array.isArray(data?.payload?.mensajes) ? data.payload.mensajes : []
        const todos = [...previos.filter((m) => m.id !== msg.id), msg].sort((a, b) => a.at - b.at).slice(-CHAT_MAX)
        await supabase.from(STATE_TABLE).upsert({ id: CHAT_ID, payload: { mensajes: todos }, updated_at: new Date().toISOString() })
      } catch {
        /* el mensaje igual llegó en vivo; solo no quedó guardado */
      }
    },
    [currentUser],
  )

  // Cuántos lugares están mostrando el chat ahora (la página y/o el chat flotante).
  const mirandoRef = useRef(0)
  const setChatVisible = useCallback((v) => {
    mirandoRef.current = Math.max(0, mirandoRef.current + (v ? 1 : -1))
    const visible = mirandoRef.current > 0
    chatVisibleRef.current = visible
    setChatVisibleState(visible)
    if (visible) {
      setNoLeidos(0)
      setAvisoChat(null)
    }
  }, [])

  const enSala = useMemo(() => presentes.filter((p) => p.enLlamada && p.id !== miId), [presentes, miId])

  // Desde cuándo la sala tiene gente: el que entró primero entre los que siguen adentro.
  const salaDesde = useMemo(() => {
    const tiempos = enSala.map((p) => p.entroAt).filter(Boolean)
    if (enLlamada && entreAt) tiempos.push(entreAt)
    return tiempos.length ? Math.min(...tiempos) : null
  }, [enSala, enLlamada, entreAt])

  // Conectar con los que están en la sala; cortar con los que se fueron. Suena al entrar/salir alguien.
  const antesRef = useRef(new Set())
  useEffect(() => {
    const ids = new Set(enSala.map((p) => p.id))
    if (enLlamada) {
      for (const id of ids) if (!pcsRef.current.has(id)) crearPeer(id)
      for (const id of [...pcsRef.current.keys()]) if (!ids.has(id)) cerrarPeer(id)
      for (const id of ids) if (!antesRef.current.has(id)) sonarEntra()
      for (const id of antesRef.current) if (!ids.has(id)) sonarSale()
    }
    antesRef.current = ids
  }, [enSala, enLlamada, crearPeer, cerrarPeer])

  const pedirMic = useCallback(async (deviceId) => {
    return navigator.mediaDevices.getUserMedia({
      audio: { deviceId: deviceId ? { exact: deviceId } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: false,
    })
  }, [])

  const entrar = useCallback(async () => {
    if (enLlamadaRef.current || conectando) return
    setError('')
    setConectando(true)
    try {
      let mic
      try {
        mic = await pedirMic(micElegido)
      } catch {
        mic = await pedirMic('')
      }
      micRef.current = mic
      for (const t of mic.getAudioTracks()) t.enabled = !muteado
      setMiMic(mic)
      enLlamadaRef.current = true
      entreAtRef.current = Date.now()
      setEntreAt(entreAtRef.current)
      setEnLlamada(true)
      sonarEntra()
      try {
        sessionStorage.setItem(SALA_ACTIVA, '1')
      } catch {
        /* sin sessionStorage: solo no se reengancha sola después de una recarga */
      }
    } catch (e) {
      setError(e?.name === 'NotAllowedError' ? 'El navegador no dejó usar el micrófono. Tocá el candadito al lado de la dirección y permitilo.' : 'No se encontró un micrófono.')
    } finally {
      setConectando(false)
    }
  }, [conectando, micElegido, muteado, pedirMic])

  // Se quedó en la sala cuando recargaste la página: te reengancha sin que tengas que tocar "Entrar" de nuevo.
  const entrarRef = useRef(entrar)
  useEffect(() => {
    entrarRef.current = entrar
  }, [entrar])
  useEffect(() => {
    if (!currentUser) return
    let activa = false
    try {
      activa = sessionStorage.getItem(SALA_ACTIVA) === '1'
    } catch {
      /* nada */
    }
    if (activa) entrarRef.current()
    // Solo al cargar el hub (una vez por usuario logueado), no cada vez que cambia `entrar`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser])

  const dejarDeCompartir = useCallback(() => {
    const pant = pantallaRef.current
    if (!pant) return
    pantallaRef.current = null
    for (const t of pant.getTracks()) t.stop()
    for (const [peerId, p] of pcsRef.current) {
      for (const s of p.pantallaSenders) {
        try {
          p.pc.removeTrack(s)
        } catch {
          /* ya no estaba */
        }
      }
      p.pantallaSenders = []
      enviar(peerId, { pantallaFin: true })
    }
    setMiPantalla(null)
  }, [enviar])

  const apagarCamara = useCallback(() => {
    const cam = camaraRef.current
    if (!cam) return
    camaraRef.current = null
    for (const t of cam.getTracks()) t.stop()
    for (const [peerId, p] of pcsRef.current) {
      for (const s of p.camaraSenders) {
        try {
          p.pc.removeTrack(s)
        } catch {
          /* ya no estaba */
        }
      }
      p.camaraSenders = []
      enviar(peerId, { camaraFin: true })
    }
    setMiCamara(null)
  }, [enviar])

  const alternarCamara = useCallback(async () => {
    if (!enLlamadaRef.current) return
    if (camaraRef.current) return apagarCamara()
    try {
      const cam = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } }, audio: false })
      camaraRef.current = cam
      setMiCamara(cam)
      for (const [peerId, p] of pcsRef.current) {
        enviar(peerId, { camaraId: cam.id })
        for (const t of cam.getTracks()) p.camaraSenders.push(p.pc.addTrack(t, cam))
      }
    } catch (e) {
      setError(e?.name === 'NotAllowedError' ? 'El navegador no dejó usar la cámara. Tocá el candadito al lado de la dirección y permitila.' : 'No se encontró una cámara.')
    }
  }, [apagarCamara, enviar])

  const salir = useCallback(() => {
    if (!enLlamadaRef.current) return
    dejarDeCompartir()
    apagarCamara()
    for (const id of [...pcsRef.current.keys()]) {
      enviar(id, { chau: true })
      cerrarPeer(id)
    }
    micRef.current?.getTracks().forEach((t) => t.stop())
    micRef.current = null
    setMiMic(null)
    enLlamadaRef.current = false
    entreAtRef.current = null
    setEntreAt(null)
    setEnLlamada(false)
    setRemotos({})
    sonarSale()
    try {
      sessionStorage.removeItem(SALA_ACTIVA)
    } catch {
      /* nada */
    }
  }, [dejarDeCompartir, apagarCamara, cerrarPeer, enviar])

  const compartirPantalla = useCallback(async () => {
    if (!enLlamadaRef.current) return
    if (pantallaRef.current) return dejarDeCompartir()
    try {
      const pant = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: true })
      pantallaRef.current = pant
      setMiPantalla(pant)
      // Si se corta desde el cartel del navegador ("Dejar de compartir").
      pant.getVideoTracks()[0]?.addEventListener('ended', dejarDeCompartir)
      for (const [, p] of pcsRef.current) {
        for (const t of pant.getTracks()) p.pantallaSenders.push(p.pc.addTrack(t, pant))
      }
    } catch {
      /* canceló el selector */
    }
  }, [dejarDeCompartir])

  const alternarMute = useCallback(() => {
    setMuteado((m) => {
      const nuevo = !m
      micRef.current?.getAudioTracks().forEach((t) => (t.enabled = !nuevo))
      if (enLlamadaRef.current) sonarMute(nuevo)
      if (!nuevo) setEnsordecido(false)
      return nuevo
    })
  }, [])

  const alternarEnsordecer = useCallback(() => {
    setEnsordecido((d) => {
      const nuevo = !d
      // Como Discord: ensordecerte también te mutea.
      setMuteado(nuevo)
      micRef.current?.getAudioTracks().forEach((t) => (t.enabled = !nuevo))
      if (enLlamadaRef.current) sonarMute(nuevo)
      return nuevo
    })
  }, [])

  const cambiarMic = useCallback(
    async (deviceId) => {
      setMicElegido(deviceId)
      localStorage.setItem(PREF_MIC, deviceId)
      if (!micRef.current) return
      try {
        const nuevo = await pedirMic(deviceId)
        const track = nuevo.getAudioTracks()[0]
        track.enabled = !estadoRef.current.muteado
        for (const [, p] of pcsRef.current) {
          const sender = p.pc.getSenders().find((s) => s.track && s.track.kind === 'audio' && micRef.current.getAudioTracks().includes(s.track))
          await sender?.replaceTrack(track)
        }
        micRef.current.getTracks().forEach((t) => t.stop())
        micRef.current = nuevo
        setMiMic(nuevo)
      } catch {
        setError('No se pudo cambiar al micrófono elegido.')
      }
    },
    [pedirMic],
  )

  // Atajo: Ctrl+Shift+M mutea / desmutea desde cualquier sección.
  useEffect(() => {
    const onKey = (e) => {
      if (!enLlamadaRef.current) return
      if (e.ctrlKey && e.shiftKey && (e.key === 'M' || e.key === 'm')) {
        e.preventDefault()
        alternarMute()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [alternarMute])

  // Al cerrar la pestaña, avisar para que el otro no quede esperando.
  useEffect(() => {
    const onUnload = () => {
      for (const id of pcsRef.current.keys()) enviar(id, { chau: true })
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [enviar])

  // Participantes armados para la UI (yo primero).
  const participantes = useMemo(() => {
    const lista = []
    if (enLlamada) lista.push({ id: miId, user: currentUser, yo: true, muteado, ensordecido, compartiendo: Boolean(miPantalla), audio: miMic, pantalla: miPantalla, camara: miCamara, estado: 'connected' })
    for (const p of enSala) {
      const r = remotos[p.id] || {}
      lista.push({ ...p, yo: false, audio: r.audio || null, pantalla: r.pantalla || null, camara: r.camara || null, estado: enLlamada ? r.estado || 'conectando' : null })
    }
    return lista.map((p) => ({ ...p, nombre: nombreDe(partners, p.user), foto: partners?.[p.user]?.photo }))
  }, [enLlamada, miId, currentUser, muteado, ensordecido, miPantalla, miCamara, miMic, enSala, remotos, partners])

  const value = {
    enLlamada,
    conectando,
    muteado,
    ensordecido,
    error,
    participantes,
    enSala,
    micElegido,
    volumenes,
    setVolumen: (user, v) => setVolumenes((x) => ({ ...x, [user]: v })),
    entrar,
    salir,
    alternarMute,
    alternarEnsordecer,
    compartirPantalla,
    alternarCamara,
    camaraPrendida: Boolean(miCamara),
    cambiarMic,
    compartiendo: Boolean(miPantalla),
    entreAt,
    salaDesde,
    mensajes,
    noLeidos,
    enviarMensaje,
    setChatVisible,
    chatVisible,
    avisoChat,
    cerrarAvisoChat: () => setAvisoChat(null),
  }

  return (
    <LlamadaCtx.Provider value={value}>
      {children}
      {enLlamada && (
        <div style={{ display: 'none' }}>
          {Object.entries(remotos).flatMap(([id, r]) => {
            const user = enSala.find((p) => p.id === id)?.user
            const vol = volumenes[user] ?? 1
            return [
              r.audio && <AudioRemoto key={`${id}-a`} stream={r.audio} ensordecido={ensordecido} volumen={vol} />,
              r.pantalla && r.pantalla.getAudioTracks().length > 0 && <AudioRemoto key={`${id}-p`} stream={r.pantalla} ensordecido={ensordecido} volumen={vol} />,
            ].filter(Boolean)
          })}
        </div>
      )}
    </LlamadaCtx.Provider>
  )
}

// ---------- Timer "hace cuánto estás" (como Discord) ----------
function fmtDuracion(ms) {
  const t = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const sg = String(t % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${sg}` : `${m}:${sg}`
}
export function TimerLlamada({ desde, className = 'llamada-timer' }) {
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    if (!desde) return
    const id = setInterval(() => setAhora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [desde])
  if (!desde) return null
  return (
    <span className={className} title="Hace cuánto estás en la llamada">
      {fmtDuracion(ahora - desde)}
    </span>
  )
}

// ---------- Panel chiquito abajo del menú (como el "Voz conectada" de Discord) ----------
function CabezaMini({ p }) {
  const hablando = useHablando(p.audio, !p.muteado)
  return (
    <span className={`llamada-mini-cabeza ${hablando ? 'hablando' : ''}`} title={p.nombre}>
      <Avatar src={p.foto} name={p.nombre} size={26} />
      {p.muteado && <IconMicOff className="llamada-mini-mute" />}
    </span>
  )
}

export function LlamadaMini({ onAbrir }) {
  const ll = useLlamada()
  if (!ll) return null
  const { enLlamada, participantes, enSala, entrar, salir, muteado, ensordecido, alternarMute, alternarEnsordecer, compartirPantalla, compartiendo, conectando, alternarCamara, camaraPrendida } = ll
  if (!enLlamada && enSala.length === 0) return null

  if (!enLlamada) {
    return (
      <div className="llamada-mini invitar">
        <button type="button" className="llamada-mini-info" onClick={onAbrir}>
          <span className="llamada-mini-titulo">
            🔊 {NOMBRE_SALA}
            <TimerLlamada desde={ll.salaDesde} />
          </span>
          <span className="llamada-mini-cabezas">
            {participantes.map((p) => (
              <CabezaMini key={p.id} p={p} />
            ))}
          </span>
        </button>
        <button type="button" className="btn btn-primary btn-sm btn-block" onClick={entrar} disabled={conectando}>
          {conectando ? 'Entrando…' : 'Unirme'}
        </button>
      </div>
    )
  }

  const conectado = participantes.some((p) => !p.yo && p.estado === 'connected')
  return (
    <div className="llamada-mini">
      <button type="button" className="llamada-mini-info" onClick={onAbrir} title="Abrir la sala">
        <span className={`llamada-mini-titulo ${conectado || participantes.length === 1 ? 'ok' : ''}`}>
          {participantes.length === 1 ? 'En la sala, esperando' : conectado ? 'Voz conectada' : 'Conectando…'}
          <TimerLlamada desde={ll.salaDesde} />
        </span>
        <span className="llamada-mini-cabezas">
          {participantes.map((p) => (
            <CabezaMini key={p.id} p={p} />
          ))}
        </span>
      </button>
      <div className="llamada-mini-botones">
        <button type="button" className={`llamada-btn ${muteado ? 'apagado' : ''}`} onClick={alternarMute} title={muteado ? 'Activar micrófono (Ctrl+Shift+M)' : 'Silenciar micrófono (Ctrl+Shift+M)'}>
          {muteado ? <IconMicOff /> : <IconMic />}
        </button>
        <button type="button" className={`llamada-btn ${ensordecido ? 'apagado' : ''}`} onClick={alternarEnsordecer} title={ensordecido ? 'Volver a escuchar' : 'Ensordecer (no escuchás ni te escuchan)'}>
          {ensordecido ? <IconHeadphonesOff /> : <IconHeadphones />}
        </button>
        <button type="button" className={`llamada-btn ${camaraPrendida ? 'activo' : ''}`} onClick={alternarCamara} title={camaraPrendida ? 'Apagar cámara' : 'Prender cámara'}>
          {camaraPrendida ? <IconCam /> : <IconCamOff />}
        </button>
        <button type="button" className={`llamada-btn ${compartiendo ? 'activo' : ''}`} onClick={compartirPantalla} title={compartiendo ? 'Dejar de compartir' : 'Compartir pantalla'}>
          <IconScreen />
        </button>
        <button type="button" className="llamada-btn colgar" onClick={salir} title="Salir de la llamada">
          <IconPhoneOff />
        </button>
      </div>
    </div>
  )
}

// ---------- Chat flotante (como WhatsApp): te llega el mensaje en cualquier sección y respondés ahí ----------
const horaChat = (ms) => new Date(ms).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })

function PanelChat({ onCerrar, onAbrirSala }) {
  const { state, currentUser } = useApp()
  const { mensajes, enviarMensaje, setChatVisible } = useLlamada()
  const [texto, setTexto] = useState('')
  const lista = useRef(null)
  const input = useRef(null)
  useEffect(() => {
    setChatVisible(true)
    input.current?.focus()
    return () => setChatVisible(false)
  }, [setChatVisible])
  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight
  }, [mensajes.length])
  const mandar = (e) => {
    e.preventDefault()
    if (!texto.trim()) return
    enviarMensaje(texto)
    setTexto('')
  }
  return (
    <div className="chat-flotante-panel">
      <div className="chat-flotante-cabeza">
        <button type="button" className="chat-flotante-sala" onClick={onAbrirSala} title="Ir a la sala">
          💬 {NOMBRE_SALA}
        </button>
        <button type="button" className="chat-flotante-x" onClick={onCerrar} title="Cerrar">
          ✕
        </button>
      </div>
      <div className="chat-flotante-lista" ref={lista}>
        {mensajes.length === 0 && <div className="muted small" style={{ textAlign: 'center', margin: 'auto' }}>Todavía no hay mensajes.</div>}
        {mensajes.slice(-60).map((m, i, vistos) => (
          <Fragment key={m.id}>
            {otroDia(vistos[i - 1], m) && <div className="chat-dia"><span>{nombreDelDia(m.at)}</span></div>}
            <div className={`chat-burbuja ${m.user === currentUser ? 'mia' : ''}`}>
              {m.user !== currentUser && <span className="chat-burbuja-quien">{nombreDe(state.partners, m.user)}</span>}
              <span className="chat-burbuja-texto">{m.texto}</span>
              <span className="chat-burbuja-hora">{horaChat(m.at)}</span>
            </div>
          </Fragment>
        ))}
      </div>
      <form className="chat-flotante-form" onSubmit={mandar}>
        <input ref={input} className="input" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribí un mensaje…" maxLength={2000} />
        <button type="submit" className="btn btn-primary btn-sm" disabled={!texto.trim()}>
          Enviar
        </button>
      </form>
    </div>
  )
}

function AvisoMensaje({ m, onResponder, onCerrar, onAbrir }) {
  const { state } = useApp()
  const [texto, setTexto] = useState('')
  const [ocupado, setOcupado] = useState(false) // mouse encima o escribiendo: no se va solo
  useEffect(() => {
    if (ocupado) return
    const t = setTimeout(onCerrar, 12000)
    return () => clearTimeout(t)
  }, [m.id, ocupado, onCerrar])
  const nombre = nombreDe(state.partners, m.user)
  const mandar = (e) => {
    e.preventDefault()
    if (!texto.trim()) return
    onResponder(texto)
    setTexto('')
    onCerrar()
  }
  return (
    <div className="chat-aviso" onMouseEnter={() => setOcupado(true)} onMouseLeave={() => !texto && setOcupado(false)}>
      <button type="button" className="chat-aviso-cuerpo" onClick={onAbrir} title="Abrir el chat">
        <Avatar src={state.partners[m.user]?.photo} name={nombre} size={36} />
        <span className="chat-aviso-textos">
          <b>{nombre}</b>
          <span className="chat-aviso-msg">{m.texto}</span>
        </span>
      </button>
      <button type="button" className="chat-flotante-x" onClick={onCerrar} title="Cerrar">
        ✕
      </button>
      <form className="chat-flotante-form" onSubmit={mandar}>
        <input className="input" value={texto} onFocus={() => setOcupado(true)} onChange={(e) => setTexto(e.target.value)} placeholder="Responder…" maxLength={2000} />
        <button type="submit" className="btn btn-primary btn-sm" disabled={!texto.trim()}>
          Enviar
        </button>
      </form>
    </div>
  )
}

export function ChatFlotante({ onAbrirSala, enSala }) {
  const ll = useLlamada()
  const [abierto, setAbierto] = useState(false)
  if (!ll || enSala) return null
  const { noLeidos, avisoChat, cerrarAvisoChat, enviarMensaje } = ll
  return (
    <div className="chat-flotante">
      {abierto ? (
        <PanelChat onCerrar={() => setAbierto(false)} onAbrirSala={onAbrirSala} />
      ) : (
        avisoChat && <AvisoMensaje key={avisoChat.id} m={avisoChat} onResponder={enviarMensaje} onCerrar={cerrarAvisoChat} onAbrir={() => setAbierto(true)} />
      )}
      <button type="button" className="btn btn-ghost btn-sm chat-flotante-boton" onClick={() => setAbierto((x) => !x)} title="Chat de la sala" aria-label="Chat de la sala" aria-expanded={abierto}>
        💬{noLeidos > 0 && <span className="chat-flotante-badge">{noLeidos}</span>}
      </button>
    </div>
  )
}
