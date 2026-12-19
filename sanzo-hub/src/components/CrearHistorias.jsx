import { useEffect, useMemo, useRef, useState } from 'react'
import { IconCamera, IconDownload, IconSparkle, IconRefresh } from './ui/Icons.jsx'
import {
  ANCHO, ALTO, ESTILOS, MOVIMIENTOS, FILTROS, ANIM_TEXTO,
  cargarFuentes, cargarLogos, dibujarHistoria, grabarVideo, formatoVideo, sobrante,
} from '../lib/historias.js'
import { TIPOS, PRODUCTOS, EXTRAS_LINK, proponerFrases } from '../data/frasesHistorias.js'

// Editor de historias de IG (Contenido → Crear historias). Todo pasa en el navegador: no sube nada a ningún
// lado y no gasta tokens. Pedido de Santino (2026-12-18): "pro, fácil y con muchas opciones para que no salgan iguales".
const DUR_FOTO = 6
const DUR_MAX_VIDEO = 30
const GUARDADO = 'sanzo-historias-prefs'
const ENCUADRE_INICIAL = { fx: 0.5, fy: 0.5, z: 1 }
const DESP_INICIAL = { texto: { x: 0, y: 0 }, logo: { x: 0, y: 0 }, sticker: { x: 0, y: 0 } }
const MODOS = [
  { value: 'foto', label: '🖼️ Foto' },
  { value: 'texto', label: '🔤 Texto' },
  { value: 'logo', label: 'Logo' },
  { value: 'sticker', label: '⭐ Sticker' },
]
const MINI_W = 108
const MINI_H = 192
const azar = (lista) => lista[Math.floor(Math.random() * lista.length)]

function leerPrefs() {
  try {
    return JSON.parse(localStorage.getItem(GUARDADO)) || {}
  } catch {
    return {}
  }
}

function Chips({ opciones, valor, onChange }) {
  return (
    <div className="hst-scroll">
      {opciones.map((o) => (
        <button key={o.value} type="button" className={`hst-pill ${valor === o.value ? 'on' : ''}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export default function CrearHistorias() {
  const [prefs] = useState(leerPrefs)
  const [archivo, setArchivo] = useState(null) // { url, esVideo, nombre }
  const [listo, setListo] = useState(0) // sube cuando la foto/video ya cargó (para redibujar miniaturas)
  const [tipo, setTipo] = useState(prefs.tipo || 'produccion')
  const [producto, setProducto] = useState(prefs.producto || 'chapitas')
  const [nombre, setNombre] = useState('')
  const [titulo, setTitulo] = useState('')
  const [subtitulo, setSubtitulo] = useState('')
  const [elegida, setElegida] = useState(0)
  const [desde, setDesde] = useState(0)
  const [estilo, setEstilo] = useState(prefs.estilo || 'clasico')
  const [posicion, setPosicion] = useState(prefs.posicion || 'arriba')
  const [mov, setMov] = useState(prefs.mov || 'zoomin')
  const [filtro, setFiltro] = useState(prefs.filtro || 'calido')
  const [animTexto, setAnimTexto] = useState(prefs.animTexto || 'sube')
  const [conLogo, setConLogo] = useState(prefs.conLogo ?? true)
  const [sticker, setSticker] = useState('')
  const [link, setLink] = useState('')
  const [encuadre, setEncuadre] = useState(ENCUADRE_INICIAL)
  const [desp, setDesp] = useState(DESP_INICIAL)
  const [modoElegido, setModo] = useState('foto')
  const [editando, setEditando] = useState(false)
  const [arrastrando, setArrastrando] = useState(false)
  const [estado, setEstado] = useState({ trabajando: false, progreso: 0, error: '' })
  const [salida, setSalida] = useState(null) // { url, blob, nombre, esVideo }
  const [masOpciones, setMasOpciones] = useState(false)

  const canvasRef = useRef(null)
  const inputRef = useRef(null)
  const mediaRef = useRef(null)
  const logosRef = useRef(null)
  const inicioRef = useRef(0)
  const miniRefs = useRef({})
  const dragRef = useRef(null)

  // Si sacan el sticker o el logo mientras lo estaban moviendo, se vuelve a mover la foto.
  const modo = (modoElegido === 'sticker' && !sticker) || (modoElegido === 'logo' && !conLogo) ? 'foto' : modoElegido
  const tipoInfo = TIPOS.find((t) => t.value === tipo) || TIPOS[0]
  const estiloInfo = ESTILOS.find((e) => e.value === estilo) || ESTILOS[0]
  const propuestas = useMemo(() => proponerFrases(tipo, producto, nombre), [tipo, producto, nombre])
  const visibles = useMemo(() => {
    const n = Math.min(4, propuestas.length)
    return Array.from({ length: n }, (_, i) => {
      const k = (desde + i) % propuestas.length
      return { ...propuestas[k], i: k }
    })
  }, [propuestas, desde])

  const propuesta = elegida >= 0 ? propuestas[elegida] || propuestas[0] : null
  const tituloFinal = propuesta ? propuesta.titulo : titulo
  const subtituloFinal = propuesta ? propuesta.subtitulo : subtitulo
  const opciones = { estilo, titulo: tituloFinal, subtitulo: subtituloFinal, posicion, mov, filtro, animTexto, conLogo, sticker, link, encuadre, desp }
  const opcionesRef = useRef(opciones)
  useEffect(() => {
    opcionesRef.current = opciones
  })

  useEffect(() => {
    try {
      localStorage.setItem(GUARDADO, JSON.stringify({ tipo, producto, estilo, posicion, mov, filtro, animTexto, conLogo }))
    } catch {
      /* sin localStorage */
    }
  }, [tipo, producto, estilo, posicion, mov, filtro, animTexto, conLogo])

  useEffect(() => {
    cargarFuentes().then(() => setListo((n) => n + 1))
    cargarLogos().then((l) => {
      logosRef.current = l
      setListo((n) => n + 1)
    })
  }, [])

  // Carga la foto o el video.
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
        setListo((n) => n + 1)
      }
      v.onerror = () => setEstado((e) => ({ ...e, error: 'No se pudo abrir ese video.' }))
    } else {
      const img = new Image()
      img.onload = () => {
        mediaRef.current = img
        setListo((n) => n + 1)
      }
      img.onerror = () => setEstado((e) => ({ ...e, error: 'No se pudo abrir esa foto. Si es HEIC del iPhone, probá desde Safari o mandala como JPG.' }))
      img.src = archivo.url
    }
    inicioRef.current = performance.now()
  }, [archivo])

  // Vista previa en vivo.
  useEffect(() => {
    let raf
    const loop = () => {
      const c = canvasRef.current
      const v = mediaRef.current
      if (c && v && !estado.trabajando) {
        const esVideo = v instanceof HTMLVideoElement
        const dur = esVideo ? Math.min(v.duration || DUR_FOTO, DUR_MAX_VIDEO) : DUR_FOTO
        const enDrag = !!dragRef.current
        const t = enDrag ? 0 : esVideo ? v.currentTime : ((performance.now() - inicioRef.current) / 1000) % DUR_FOTO
        dibujarHistoria(c.getContext('2d'), { ...opcionesRef.current, mov: enDrag ? 'quieto' : opcionesRef.current.mov, media: v, logos: logosRef.current, t, dur, animarTexto: !enDrag })
      }
      raf = requestAnimationFrame(loop)
    }
    loop()
    return () => cancelAnimationFrame(raf)
  }, [estado.trabajando])

  // Miniaturas de los estilos con la foto real.
  useEffect(() => {
    const media = mediaRef.current
    if (!media) return
    const id = requestAnimationFrame(() => {
      ESTILOS.forEach((e) => {
        const c = miniRefs.current[e.value]
        if (!c) return
        const ctx = c.getContext('2d')
        ctx.save()
        ctx.scale(MINI_W / ANCHO, MINI_H / ALTO)
        dibujarHistoria(ctx, { ...opcionesRef.current, estilo: e.value, mov: 'quieto', media, logos: logosRef.current, t: 2, animarTexto: false })
        ctx.restore()
      })
    })
    return () => cancelAnimationFrame(id)
  }, [listo, tituloFinal, subtituloFinal, posicion, filtro, conLogo, sticker, link, encuadre, desp])

  // ---------- acciones ----------
  const cargarArchivo = (f) => {
    if (!f) return
    if (!f.type.startsWith('image/') && !f.type.startsWith('video/')) {
      setEstado({ trabajando: false, progreso: 0, error: 'Tiene que ser una foto o un video.' })
      return
    }
    if (archivo?.url) URL.revokeObjectURL(archivo.url)
    if (salida?.url) URL.revokeObjectURL(salida.url)
    setSalida(null)
    setEncuadre(ENCUADRE_INICIAL)
    setDesp(DESP_INICIAL)
    setModo('foto')
    setEstado({ trabajando: false, progreso: 0, error: '' })
    setArchivo({ url: URL.createObjectURL(f), esVideo: f.type.startsWith('video/'), nombre: f.name })
  }

  const elegirTipo = (t) => {
    const info = TIPOS.find((x) => x.value === t)
    setTipo(t)
    setDesde(0)
    setElegida(0)
    setEditando(false)
    if (info?.estilos?.length) setEstilo(info.estilos[0])
    setSticker(info?.sticker || '')
  }

  const sorprendeme = () => {
    const todos = ESTILOS.map((e) => e.value)
    setEstilo(Math.random() < 0.7 ? azar(tipoInfo.estilos || todos) : azar(todos))
    setMov(azar(MOVIMIENTOS.filter((m) => m.value !== 'quieto')).value)
    setFiltro(azar(['calido', 'calido', 'natural', 'suave', 'vivo', 'byn']))
    setAnimTexto(azar(['sube', 'sube', 'aparece', 'letras']))
    setPosicion(azar(['arriba', 'abajo']))
    setElegida(Math.floor(Math.random() * propuestas.length))
    setEditando(false)
    setLink(Math.random() < 0.35 ? azar(EXTRAS_LINK) : '')
  }

  const otrasIdeas = () => setDesde((d) => (d + 4) % Math.max(1, propuestas.length))

  const nombreSalida = (ext) => {
    const base = (tituloFinal || 'historia').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
    return `sanzo-${base || 'historia'}.${ext}`
  }

  const sinVideo = !formatoVideo()
  const generaVideo = !!archivo && (archivo.esVideo || (!sinVideo && (mov !== 'quieto' || animTexto !== 'ninguna')))

  const armar = async () => {
    const media = mediaRef.current
    if (!media) return
    if (salida?.url) URL.revokeObjectURL(salida.url)
    setSalida(null)
    const c = document.createElement('canvas')
    c.width = ANCHO
    c.height = ALTO
    const ctx = c.getContext('2d')
    const base = { ...opcionesRef.current, media, logos: logosRef.current }
    if (!generaVideo) {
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

  // ---------- acomodar la foto con el dedo / el mouse ----------
  const empezarDrag = (e) => {
    if (!archivo || !mediaRef.current) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    dragRef.current = { x: e.clientX, y: e.clientY, enc: encuadre, desp, ancho: e.currentTarget.getBoundingClientRect().width }
  }
  const moverDrag = (e) => {
    const d = dragRef.current
    if (!d) return
    const escala = ANCHO / d.ancho
    const dx = (e.clientX - d.x) * escala
    const dy = (e.clientY - d.y) * escala
    if (modo === 'foto') {
      const s = sobrante(mediaRef.current, estilo, d.enc.z)
      setEncuadre({
        ...d.enc,
        fx: s.x > 0 ? Math.min(1, Math.max(0, d.enc.fx - dx / s.x)) : 0.5,
        fy: s.y > 0 ? Math.min(1, Math.max(0, d.enc.fy - dy / s.y)) : 0.5,
      })
    } else {
      const lim = (v, m) => Math.min(m, Math.max(-m, v))
      const base = d.desp[modo]
      setDesp({ ...d.desp, [modo]: { x: lim(base.x + dx, ANCHO * 0.45), y: lim(base.y + dy, ALTO * 0.45) } })
    }
  }
  const terminarDrag = () => {
    dragRef.current = null
  }
  const ruedita = (e) => {
    if (!archivo) return
    setEncuadre((enc) => ({ ...enc, z: Math.min(3, Math.max(1, enc.z - e.deltaY * 0.0015)) }))
  }

  const onDrop = (e) => {
    e.preventDefault()
    setArrastrando(false)
    cargarArchivo(e.dataTransfer.files?.[0])
  }

  const etiquetaBoton = estado.trabajando ? `Armando… ${Math.round(estado.progreso * 100)}%` : generaVideo ? 'Armar historia (video)' : 'Armar historia (foto)'

  return (
    <div className="hst">
      <input ref={inputRef} type="file" accept="image/*,video/*" hidden onChange={(e) => { cargarArchivo(e.target.files?.[0]); e.target.value = '' }} />

      {/* ---------- Vista previa ---------- */}
      <div className="hst-vista">
        <div
          className={`hst-tel ${!archivo ? 'vacio' : 'con-foto'} ${arrastrando ? 'arrastrando' : ''}`}
          onClick={() => !archivo && inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setArrastrando(true) }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={onDrop}
          role={!archivo ? 'button' : undefined}
          tabIndex={!archivo ? 0 : undefined}
          onKeyDown={(e) => !archivo && (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()}
        >
          <canvas
            ref={canvasRef}
            width={ANCHO}
            height={ALTO}
            style={{ opacity: archivo ? 1 : 0 }}
            onPointerDown={empezarDrag}
            onPointerMove={moverDrag}
            onPointerUp={terminarDrag}
            onPointerCancel={terminarDrag}
            onWheel={ruedita}
          />
          {!archivo && (
            <div className="hst-subir">
              <span className="hst-subir-icono"><IconCamera /></span>
              <strong>Subí una foto o un video</strong>
              <span>Tocá acá o arrastralo</span>
            </div>
          )}
          {archivo && !estado.trabajando && <div className="hst-pista">✋ Arrastrá para mover {MODOS.find((m) => m.value === modo)?.label.replace(/^\S+ /, '').toLowerCase()}</div>}
          {estado.trabajando && (
            <div className="hst-armando">
              <div className="hst-barra"><span style={{ width: `${Math.round(estado.progreso * 100)}%` }} /></div>
              <span>Armando tu historia…</span>
            </div>
          )}
        </div>
        {archivo && !estado.trabajando && (
          <>
            <div className="hst-modos" role="group" aria-label="Qué mover">
              <span>Mover:</span>
              {MODOS.filter((m) => (m.value !== 'logo' || conLogo) && (m.value !== 'sticker' || sticker)).map((m) => (
                <button key={m.value} type="button" className={modo === m.value ? 'on' : ''} onClick={() => setModo(m.value)}>
                  {m.label}
                </button>
              ))}
            </div>
            <div className="hst-encuadre">
              {modo === 'foto' ? (
                <>
                  <span>➖</span>
                  <input type="range" min="1" max="3" step="0.01" value={encuadre.z} onChange={(e) => setEncuadre((enc) => ({ ...enc, z: Number(e.target.value) }))} aria-label="Acercar o alejar la foto" />
                  <span>➕</span>
                  <button type="button" className="hst-link" onClick={() => setEncuadre(ENCUADRE_INICIAL)}>Centrar</button>
                </>
              ) : (
                <button type="button" className="hst-link" onClick={() => setDesp((d) => ({ ...d, [modo]: { x: 0, y: 0 } }))}>
                  ↺ Volver a su lugar
                </button>
              )}
              <button type="button" className="hst-link" onClick={() => inputRef.current?.click()}>Cambiar foto</button>
            </div>
          </>
        )}
      </div>

      {/* ---------- Controles ---------- */}
      <div className="hst-panel">
        <button type="button" className="hst-sorpresa" onClick={sorprendeme} disabled={!archivo}>
          🎲 Sorprendeme <span>combina estilo, texto, movimiento y filtro al azar</span>
        </button>

        <section className="hst-bloque">
          <div className="hst-titulo">¿Qué querés mostrar?</div>
          <div className="hst-tipos">
            {TIPOS.map((t) => (
              <button key={t.value} type="button" className={`hst-tipo ${tipo === t.value ? 'on' : ''}`} onClick={() => elegirTipo(t.value)}>
                <span className="hst-emoji">{t.emoji}</span>
                {t.label}
              </button>
            ))}
          </div>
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
            <span><IconSparkle style={{ width: 14, height: 14 }} /> Texto</span>
            {propuestas.length > 4 && (
              <button type="button" className="hst-link" onClick={otrasIdeas}>
                <IconRefresh style={{ width: 13, height: 13 }} /> Otras ideas ({propuestas.length})
              </button>
            )}
          </div>
          <div className="hst-props">
            {visibles.map((p) => (
              <button key={p.i} type="button" className={`hst-prop ${elegida === p.i && !editando ? 'on' : ''}`} onClick={() => { setElegida(p.i); setEditando(false) }}>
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
          <div className="hst-titulo">Estilo</div>
          <div className="hst-estilos">
            {ESTILOS.map((e) => (
              <button key={e.value} type="button" className={`hst-estilo ${estilo === e.value ? 'on' : ''}`} onClick={() => setEstilo(e.value)}>
                <canvas ref={(el) => (miniRefs.current[e.value] = el)} width={MINI_W} height={MINI_H} />
                <span>{e.label}</span>
              </button>
            ))}
          </div>
          {estiloInfo.posicion && (
            <div className="hst-seg">
              <button type="button" className={posicion === 'arriba' ? 'on' : ''} onClick={() => setPosicion('arriba')}>Texto arriba</button>
              <button type="button" className={posicion === 'abajo' ? 'on' : ''} onClick={() => setPosicion('abajo')}>Texto abajo</button>
            </div>
          )}
        </section>

        <section className="hst-bloque">
          <div className="hst-titulo">Movimiento</div>
          <Chips opciones={MOVIMIENTOS} valor={mov} onChange={setMov} />
          <div className="hst-titulo">Filtro</div>
          <Chips opciones={FILTROS} valor={filtro} onChange={setFiltro} />
        </section>

        <button type="button" className="hst-link hst-mas" onClick={() => setMasOpciones((m) => !m)}>
          {masOpciones ? '▲ Menos opciones' : '▼ Más opciones (animación del texto, sticker, cartelito, logo)'}
        </button>
        {masOpciones && (
          <section className="hst-bloque">
            <div className="hst-titulo">Animación del texto</div>
            <Chips opciones={ANIM_TEXTO} valor={animTexto} onChange={setAnimTexto} />
            <div className="hst-titulo">Sticker</div>
            <div className="hst-scroll">
              {['', '3x2', 'NUEVO', 'HOY', '🐾'].map((s) => (
                <button key={s || 'no'} type="button" className={`hst-pill ${sticker === s ? 'on' : ''}`} onClick={() => setSticker(s)}>
                  {s || 'Sin sticker'}
                </button>
              ))}
            </div>
            <div className="hst-titulo">Cartelito abajo</div>
            <div className="hst-scroll">
              {['', ...EXTRAS_LINK].map((l) => (
                <button key={l || 'no'} type="button" className={`hst-pill ${link === l ? 'on' : ''}`} onClick={() => setLink(l)}>
                  {l || 'Ninguno'}
                </button>
              ))}
            </div>
            <button type="button" className={`hst-toggle ${conLogo ? 'on' : ''}`} onClick={() => setConLogo((v) => !v)}>
              {conLogo ? '✓ Con logo Sanzo' : 'Sin logo'}
            </button>
          </section>
        )}

        {estado.error && <div className="hst-error">{estado.error}</div>}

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
                    : generaVideo
                      ? `Sale un video MP4 9:16 de ${archivo.esVideo ? 'la duración del video (máx. 30 s)' : '6 segundos'}.`
                      : 'Sale una foto JPG 9:16 (para video, elegí un movimiento o una animación).'}
              </div>
            </>
          ) : (
            <div className="hst-listo">
              <div className="hst-listo-cab">✅ ¡Lista!</div>
              <button type="button" className="btn btn-primary hst-cta" onClick={compartir}>
                <IconDownload style={{ width: 16, height: 16 }} /> Compartir a IG / bajar
              </button>
              <div className="hst-listo-acciones">
                <button type="button" className="hst-link" onClick={() => setSalida(null)}>Seguir editando</button>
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
