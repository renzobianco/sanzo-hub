import { useEffect, useRef, useState, Fragment } from 'react'
import { otroDia, nombreDelDia } from '../lib/diaChat.js'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader } from '../components/ui/Primitives.jsx'
import { Avatar } from '../components/ui/ImageUpload.jsx'
import { IconMic, IconMicOff, IconHeadphones, IconHeadphonesOff, IconScreen, IconPhoneOff, IconExpand, IconCam, IconCamOff } from '../components/ui/Icons.jsx'
import { useLlamada, useHablando, NOMBRE_SALA, TimerLlamada } from '../components/Llamada.jsx'

function Video({ stream, className }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current && ref.current.srcObject !== stream) ref.current.srcObject = stream
  }, [stream])
  // Siempre muteado: el audio de la pantalla suena desde la sala, así se sigue oyendo en otras secciones.
  return <video ref={ref} className={className} autoPlay playsInline muted />
}

// Controles de la llamada encima de la transmisión (como en Discord): aparecen al mover el mouse.
function ControlesTransmision({ enCompleta, onCompleta }) {
  const { enLlamada, muteado, ensordecido, alternarMute, alternarEnsordecer, compartirPantalla, compartiendo, salir, alternarCamara, camaraPrendida } = useLlamada()
  const parar = (fn) => (e) => {
    e.stopPropagation()
    fn()
  }
  return (
    <div className="llamada-flotante" onDoubleClick={(e) => e.stopPropagation()}>
      {enLlamada && (
        <>
          <div className="llamada-flotante-grupo">
            <button type="button" className={`llamada-flotante-btn ${muteado ? 'apagado' : ''}`} onClick={parar(alternarMute)} title={muteado ? 'Activar micrófono (Ctrl+Shift+M)' : 'Mutearte (Ctrl+Shift+M)'}>
              {muteado ? <IconMicOff /> : <IconMic />}
            </button>
            <button type="button" className={`llamada-flotante-btn ${ensordecido ? 'apagado' : ''}`} onClick={parar(alternarEnsordecer)} title={ensordecido ? 'Volver a escuchar' : 'Ensordecer'}>
              {ensordecido ? <IconHeadphonesOff /> : <IconHeadphones />}
            </button>
          </div>
          <div className="llamada-flotante-grupo">
            <button type="button" className={`llamada-flotante-btn ${camaraPrendida ? 'activo' : ''}`} onClick={parar(alternarCamara)} title={camaraPrendida ? 'Apagar cámara' : 'Prender cámara'}>
              {camaraPrendida ? <IconCam /> : <IconCamOff />}
            </button>
            <button type="button" className={`llamada-flotante-btn ${compartiendo ? 'activo' : ''}`} onClick={parar(compartirPantalla)} title={compartiendo ? 'Dejar de compartir' : 'Compartir pantalla'}>
              <IconScreen />
            </button>
            <button type="button" className="llamada-flotante-btn" onClick={parar(onCompleta)} title={enCompleta ? 'Salir de pantalla completa' : 'Pantalla completa'}>
              <IconExpand />
            </button>
          </div>
          <button type="button" className="llamada-flotante-btn colgar" onClick={parar(salir)} title="Salir de la llamada">
            <IconPhoneOff />
          </button>
        </>
      )}
      {!enLlamada && (
        <div className="llamada-flotante-grupo">
          <button type="button" className="llamada-flotante-btn" onClick={parar(onCompleta)} title={enCompleta ? 'Salir de pantalla completa' : 'Pantalla completa'}>
            <IconExpand />
          </button>
        </div>
      )}
    </div>
  )
}

// Caritas arriba de la transmisión (verde si habla), como Discord. Se pueden ocultar.
function Carita({ p }) {
  const hablando = useHablando(p.audio, !p.muteado)
  return (
    <div className={`llamada-carita ${hablando ? 'hablando' : ''}`} title={p.nombre}>
      {p.camara ? <Video stream={p.camara} className={`llamada-carita-cam ${p.yo ? 'espejo' : ''}`} /> : <Avatar src={p.foto} name={p.nombre} size={44} />}
      <span className="llamada-carita-nombre">
        {p.muteado && <IconMicOff />}
        {p.nombre}
      </span>
      {p.compartiendo && <span className="llamada-chip">EN VIVO</span>}
    </div>
  )
}

function CaritasArriba({ participantes }) {
  const [ver, setVer] = useState(true)
  if (!participantes.length) return null
  return (
    <div className="llamada-pantalla-arriba" onDoubleClick={(e) => e.stopPropagation()}>
      {ver && (
        <div className="llamada-caritas">
          {participantes.map((x) => (
            <Carita key={x.id} p={x} />
          ))}
        </div>
      )}
      <button type="button" className="llamada-caritas-toggle" onClick={() => setVer((v) => !v)} title={ver ? 'Ocultar participantes' : 'Mostrar participantes'}>
        {ver ? '︿' : '﹀'} 👥
      </button>
    </div>
  )
}

function Pantalla({ p, participantes = [] }) {
  const caja = useRef(null)
  const [enCompleta, setEnCompleta] = useState(false)
  const [quieto, setQuieto] = useState(false)
  const timer = useRef(null)
  useEffect(() => {
    const cambio = () => setEnCompleta(document.fullscreenElement === caja.current)
    document.addEventListener('fullscreenchange', cambio)
    return () => {
      document.removeEventListener('fullscreenchange', cambio)
      clearTimeout(timer.current)
    }
  }, [])
  // En pantalla completa los controles se esconden si el mouse queda quieto.
  const mover = () => {
    setQuieto(false)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setQuieto(true), 2500)
  }
  const completa = () => {
    const el = caja.current
    if (!el) return
    if (document.fullscreenElement) document.exitFullscreen()
    else el.requestFullscreen?.()
  }
  return (
    <div className={`llamada-pantalla ${quieto && enCompleta ? 'quieto' : ''}`} ref={caja} onDoubleClick={completa} onMouseMove={mover}>
      <Video stream={p.pantalla} className="llamada-pantalla-video" />
      <CaritasArriba participantes={participantes} />
      <ControlesTransmision enCompleta={enCompleta} onCompleta={completa} />
      <div className="llamada-pantalla-barra">
        <span>
          <IconScreen /> {p.yo ? 'Estás compartiendo tu pantalla' : `Pantalla de ${p.nombre}`}
        </span>
        <button type="button" className="btn btn-soft btn-sm" onClick={completa}>
          <IconExpand /> Pantalla completa
        </button>
      </div>
    </div>
  )
}

function Persona({ p, volumen, onVolumen }) {
  const hablando = useHablando(p.audio, !p.muteado)
  const conectando = !p.yo && p.estado && p.estado !== 'connected'
  return (
    <div className={`llamada-persona ${hablando ? 'hablando' : ''} ${p.camara ? 'con-camara' : ''}`}>
      {p.camara ? (
        <div className="llamada-persona-cam">
          <Video stream={p.camara} className={`llamada-cam-video ${p.yo ? 'espejo' : ''}`} />
        </div>
      ) : (
        <div className="llamada-persona-foto">
          <Avatar src={p.foto} name={p.nombre} size={88} />
        </div>
      )}
      <div className="llamada-persona-nombre">
        {p.nombre}
        {p.yo && <span className="muted small"> (vos)</span>}
      </div>
      <div className="llamada-persona-estado">
        {p.muteado ? <IconMicOff className="rojo" title="Micrófono apagado" /> : <IconMic title="Micrófono prendido" />}
        {p.ensordecido && <IconHeadphonesOff className="rojo" title="Ensordecido" />}
        {p.compartiendo && <span className="llamada-chip">EN VIVO</span>}
        {conectando && <span className="small muted">conectando…</span>}
      </div>
      {!p.yo && onVolumen && (
        <label className="llamada-volumen" title="Volumen de esta persona (solo para vos)">
          <IconHeadphones />
          <input type="range" min="0" max="1" step="0.05" value={volumen} onChange={(e) => onVolumen(Number(e.target.value))} />
        </label>
      )}
    </div>
  )
}

function ElegirMic() {
  const { micElegido, cambiarMic, enLlamada } = useLlamada()
  const [mics, setMics] = useState([])
  useEffect(() => {
    const leer = () =>
      navigator.mediaDevices
        ?.enumerateDevices()
        .then((d) => setMics(d.filter((x) => x.kind === 'audioinput' && x.deviceId)))
        .catch(() => {})
    leer()
    navigator.mediaDevices?.addEventListener?.('devicechange', leer)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', leer)
  }, [enLlamada])
  if (mics.length < 2) return null
  return (
    <label className="llamada-mic small">
      Micrófono
      <select className="input" value={micElegido} onChange={(e) => cambiarMic(e.target.value)}>
        <option value="">El de siempre (predeterminado)</option>
        {mics.map((m) => (
          <option key={m.deviceId} value={m.deviceId}>
            {m.label || 'Micrófono'}
          </option>
        ))}
      </select>
    </label>
  )
}

// ---------- Chat de texto de la sala (se lee y se escribe aunque no estés en la llamada) ----------
const horaCorta = (ms) => new Date(ms).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })

function ChatSala() {
  const { state, currentUser } = useApp()
  const { mensajes, enviarMensaje, setChatVisible } = useLlamada()
  const [texto, setTexto] = useState('')
  const lista = useRef(null)

  // Mientras ves el chat no se cuentan como no leídos.
  useEffect(() => {
    setChatVisible(true)
    return () => setChatVisible(false)
  }, [setChatVisible])

  useEffect(() => {
    const el = lista.current
    if (el) el.scrollTop = el.scrollHeight
  }, [mensajes.length])

  const mandar = (e) => {
    e?.preventDefault()
    if (!texto.trim()) return
    enviarMensaje(texto)
    setTexto('')
  }

  return (
    <div className="card llamada-chat">
      <div className="llamada-chat-titulo"># chat de la sala</div>
      <div className="llamada-chat-lista" ref={lista}>
        {mensajes.length === 0 && <div className="muted small llamada-chat-vacio">Todavía no hay mensajes. Lo que escribas acá lo ve el otro aunque no esté en la llamada.</div>}
        {mensajes.map((m, i) => {
          const ant = mensajes[i - 1]
          const nuevoDia = otroDia(ant, m)
          const seguido = !nuevoDia && ant.user === m.user && m.at - ant.at < 5 * 60 * 1000
          const nombre = state.partners[m.user]?.name || m.user
          return (
            <Fragment key={m.id}>
            {nuevoDia && <div className="chat-dia"><span>{nombreDelDia(m.at)}</span></div>}
            <div className={`llamada-msg ${seguido ? 'seguido' : ''} ${m.user === currentUser ? 'mio' : ''}`}>
              {!seguido && (
                <div className="llamada-msg-cabeza">
                  <Avatar src={state.partners[m.user]?.photo} name={nombre} size={28} />
                  <b>{nombre}</b>
                  <span className="muted small">{horaCorta(m.at)}</span>
                </div>
              )}
              <div className="llamada-msg-texto">{m.texto}</div>
            </div>
            </Fragment>
          )
        })}
      </div>
      <form className="llamada-chat-form" onSubmit={mandar}>
        <input className="input" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribí un mensaje…" maxLength={2000} />
        <button type="submit" className="btn btn-primary" disabled={!texto.trim()}>
          Enviar
        </button>
      </form>
    </div>
  )
}

export default function Llamada() {
  const { state, currentUser, activePartners } = useApp()
  const ll = useLlamada()
  const { enLlamada, conectando, participantes, entrar, salir, muteado, ensordecido, alternarMute, alternarEnsordecer, compartirPantalla, compartiendo, error, volumenes, setVolumen, alternarCamara, camaraPrendida } = ll
  const pantallas = participantes.filter((p) => p.pantalla)
  const afuera = activePartners.filter((u) => u !== currentUser && !participantes.some((p) => p.user === u))

  return (
    <div>
      <PageHeader eyebrow="Llamada" title={NOMBRE_SALA} subtitle="Como un canal de voz de Discord: entrás, hablás, te muteás y compartís pantalla. Podés seguir usando el búnker mientras hablan." />

      {pantallas.length > 0 && (
        <div className={`llamada-pantallas ${pantallas.length > 1 ? 'dos' : ''}`}>
          {pantallas.map((p) => (
            <Pantalla key={p.id} p={p} participantes={participantes} />
          ))}
        </div>
      )}

      <div className="llamada-cuerpo">
      <div className="card llamada-sala">
        <div className="llamada-sala-titulo">
          <span>
            🔊 {NOMBRE_SALA}
            {ll.salaDesde && (
              <>
                {' · '}
                <TimerLlamada desde={ll.salaDesde} />
              </>
            )}
          </span>
          <span className="muted small">{participantes.length === 0 ? 'No hay nadie' : participantes.length === 1 ? '1 persona' : `${participantes.length} personas`}</span>
        </div>

        {participantes.length === 0 ? (
          <div className="llamada-vacia">
            <div className="muted">La sala está vacía. Entrá y al otro le aparece “Unirme” abajo del menú.</div>
          </div>
        ) : (
          <div className="llamada-personas">
            {participantes.map((p) => (
              <Persona key={p.id} p={p} volumen={volumenes[p.user] ?? 1} onVolumen={enLlamada ? (v) => setVolumen(p.user, v) : null} />
            ))}
          </div>
        )}

        {afuera.length > 0 && (
          <div className="llamada-afuera small muted">
            En el búnker sin entrar:{' '}
            {afuera.map((u) => (
              <span key={u} className="llamada-afuera-quien">
                <Avatar src={state.partners[u]?.photo} name={state.partners[u]?.name || u} size={20} /> {state.partners[u]?.name || u}
              </span>
            ))}
          </div>
        )}

        {error && <div className="llamada-error small">{error}</div>}

        <div className="llamada-controles">
          {!enLlamada ? (
            <button type="button" className="btn btn-primary llamada-entrar" onClick={entrar} disabled={conectando}>
              <IconHeadphones /> {conectando ? 'Entrando…' : participantes.length ? 'Unirme a la llamada' : 'Entrar a la sala'}
            </button>
          ) : (
            <>
              <button type="button" className={`llamada-btn grande ${muteado ? 'apagado' : ''}`} onClick={alternarMute} title="Ctrl+Shift+M">
                {muteado ? <IconMicOff /> : <IconMic />}
                <span>{muteado ? 'Muteado' : 'Micrófono'}</span>
              </button>
              <button type="button" className={`llamada-btn grande ${ensordecido ? 'apagado' : ''}`} onClick={alternarEnsordecer}>
                {ensordecido ? <IconHeadphonesOff /> : <IconHeadphones />}
                <span>{ensordecido ? 'Ensordecido' : 'Audio'}</span>
              </button>
              <button type="button" className={`llamada-btn grande ${camaraPrendida ? 'activo' : ''}`} onClick={alternarCamara}>
                {camaraPrendida ? <IconCam /> : <IconCamOff />}
                <span>{camaraPrendida ? 'Apagar cámara' : 'Cámara'}</span>
              </button>
              <button type="button" className={`llamada-btn grande ${compartiendo ? 'activo' : ''}`} onClick={compartirPantalla}>
                <IconScreen />
                <span>{compartiendo ? 'Dejar de compartir' : 'Compartir pantalla'}</span>
              </button>
              <button type="button" className="llamada-btn grande colgar" onClick={salir}>
                <IconPhoneOff />
                <span>Salir</span>
              </button>
            </>
          )}
        </div>
        <div className="llamada-pie">
          <ElegirMic />
          <span className="small muted">Atajo para mutearte desde cualquier sección: Ctrl+Shift+M</span>
        </div>
      </div>
      <ChatSala />
      </div>
    </div>
  )
}
