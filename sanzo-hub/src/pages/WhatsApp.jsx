import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader, EmptyState } from '../components/ui/Primitives.jsx'
import { IconSend, IconRefresh, IconCheck, IconUsers, IconSparkle, IconCamera, IconX } from '../components/ui/Icons.jsx'
import { armarCompras } from '../lib/compras.js'
import { decidir } from '../lib/autoWa.js'
import { clienteDe, responderConReglas, promptAgente, contextoChat, ultimos8 } from '../lib/agenteWa.js'
import { situacionesStickers, stickerDe, aFormatoSticker, subirSticker, claveSituacion } from '../lib/stickersWa.js'

/**
 * Agente de WhatsApp (Santino, 2026-12-14). Arriba, un simulador para ver cómo contesta; abajo, los chats reales con el
 * borrador que armó el agente para mandar con un toque (modo borrador: nada sale sin que alguien lo apruebe).
 * Los chats se guardan en la tabla de notas (tipo 'wa-chat'), los escribe api/whatsapp.js cuando llega un mensaje.
 */

const hora = (iso) => (iso ? new Date(iso).toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '')

async function estadoApi() {
  try {
    const r = await fetch('/api/whatsapp?estado=1')
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return null
    return await r.json()
  } catch {
    return null
  }
}

/** Respuesta del agente: con IA si está cargada la llave, si no con las respuestas del hub. */
/** Achica la foto antes de mandarla (las funciones de Vercel aceptan hasta 4,5 MB y a la IA le alcanza con 1280 px). */
function achicarFoto(file, lado = 1280) {
  return new Promise((ok, mal) => {
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, lado / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      ok(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = mal
    img.src = URL.createObjectURL(file)
  })
}

async function responder(mensajes, base) {
  const r = await pensar(mensajes, base)
  const st = r.sticker ? stickerDe(base.situaciones, r.sticker) : null
  return { ...r, sticker: st ? r.sticker : '', stickerUrl: st?.url || '' }
}

/** Respuesta de la IA, o null si no está o falla. */
async function pedirIA(mensajes, { cliente, productos, situaciones }) {
  try {
    const r = await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ accion: 'borrador', sistema: promptAgente(situaciones), contexto: contextoChat({ cliente, productos }), mensajes }),
    })
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

async function pensar(mensajes, { ia, cliente, productos, pedidos, compras, situaciones }) {
  const ult = [...mensajes].reverse().find((m) => m.de === 'cliente')
  const ultimo = ult?.texto && !/^\[Foto\]$/.test(ult.texto) ? ult.texto : ''
  const foto = !!(ult?.imagen || ult?.mediaId || ult?.tipo === 'image')
  if (ia) {
    const d = await pedirIA(mensajes, { cliente, productos, situaciones })
    if (d) return { ...d, fuente: 'ia' } // si falla la IA, siguen las reglas
  }
  return responderConReglas(ultimo, { pedidos, compras, cliente, foto })
}

export default function WhatsApp() {
  const { state, updateItem, updateSettings, notify } = useApp()
  const [estado, setEstado] = useState(undefined)
  useEffect(() => {
    estadoApi().then(setEstado)
  }, [])
  const ia = !!estado?.ia

  const compras = useMemo(() => armarCompras(state.sales, state.webOrders || [], () => ''), [state.sales, state.webOrders])
  const datos = useMemo(() => ({ clients: state.clients || [], compras }), [state.clients, compras])
  const situaciones = useMemo(() => situacionesStickers(state.notes || []), [state.notes])
  const base = useMemo(() => ({ ia, productos: state.products || [], pedidos: state.webOrders || [], compras, situaciones }), [ia, state.products, state.webOrders, compras, situaciones])

  return (
    <div className="wa-agente">
      <PageHeader eyebrow="Agente" title="WhatsApp" subtitle="El agente contesta a los clientes con los datos del búnker: solo, o dejándote el borrador para que lo mandes vos." />

      <Automatico auto={state.settings.waAuto} listo={!!estado?.auto} onCambio={(on) => { updateSettings({ waAuto: { on, desde: new Date().toISOString(), por: state.settings.currentUser } }); notify(on ? 'El agente contesta solo' : 'Apagado: ahora deja borradores') }} />

      <Falta estado={estado} situaciones={situaciones} />

      <Simulador datos={datos} base={base} />

      <h2 className="wa-titulo">Chats</h2>
      <Bandeja datos={datos} base={base} conectado={!!estado?.whatsapp} auto={!!estado?.auto && state.settings.waAuto?.on === true} updateItem={updateItem} notify={notify} notes={state.notes || []} />

      <h2 className="wa-titulo">Stickers</h2>
      <Stickers situaciones={situaciones} />
    </div>
  )
}

const SOLO = ['Precios, combos, talles y envíos', 'Formas de pago y retiro', 'En qué anda su pedido, si escribe desde el celular con el que compró', '«Me descontaron y dice que no pagué»: mira si el pago entró', 'Saludos y agradecimientos']
// En estos casos no le manda nada al cliente: el chat queda marcado acá con el motivo.
const PERSONA = ['Reclamos, enojos y pedidos que llegaron mal', 'Comprobantes, audios y archivos', 'Mayoristas, canjes y propuestas', 'Cambios en un pedido y devoluciones', 'Todo lo que no sepa']
/** El interruptor: contesta solo o deja borradores. Solo se puede prender con WhatsApp conectado y verificado. */
function Automatico({ auto, listo, onCambio }) {
  const on = listo && auto?.on === true
  return (
    <section className={`card wa-auto ${on ? 'on' : ''}`}>
      <div className="wa-auto-cabeza">
        <div>
          <h2>{on ? '🟢 Contesta solo' : '⚪ No contesta solo'}</h2>
          <div className="muted small">
            {on ? 'Responde aunque el búnker esté cerrado. Si alguno escribe desde el celu o toca «Lo atiendo yo», se calla en ese chat.' : listo ? 'Deja el borrador de cada mensaje y vos lo mandás.' : 'Se puede prender cuando WhatsApp esté conectado (abajo está lo que falta).'}
          </div>
        </div>
        <button type="button" className={`btn ${on ? '' : 'btn-primary'}`} disabled={!listo} onClick={() => onCambio(!on)}>
          {on ? 'Apagar' : 'Prender'}
        </button>
      </div>
      <div className="wa-auto-listas">
        <div>
          <b>Contesta solo</b>
          <ul>{SOLO.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <div>
          <b>Se calla y te lo deja a vos</b>
          <ul>{PERSONA.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
      </div>
    </section>
  )
}

/** Qué falta para que el agente les conteste a los clientes de verdad (Santino, 2026-12-14). */
function Falta({ estado, situaciones }) {
  const conStickers = situaciones.filter((x) => x.stickers.length).length
  const pasos = [
    { ok: !!estado?.whatsapp, titulo: 'Conectar WhatsApp a la app de Meta "sanzo"', detalle: 'Primero con el número de prueba gratis de Meta, para probarlo escribiéndole desde el celu.' },
    { ok: !!estado?.webhook, titulo: 'Que los mensajes lleguen al búnker', detalle: 'Conectar el webhook de Meta con el búnker (lo hace Claude).' },
    { ok: false, titulo: 'Que Meta apruebe usar el número de siempre (+54 9 11 5969-4816)', detalle: 'Verificar el negocio y mandar 2 videos. Gratis, puede tardar semanas. Mientras, se sigue usando la app del celu igual que hoy.' },
    { ok: conStickers > 0, titulo: 'Cargar los stickers de Sanzo', detalle: conStickers ? `${conStickers} situaciones con stickers.` : 'Bajarlos del WhatsApp Web y subirlos abajo, en Stickers.' },
    { ok: !!estado?.ia, titulo: 'Activar la IA (opcional)', detalle: 'Unos US$5 de crédito alcanzan para meses. Sin eso contesta con las respuestas del búnker y las fotos las ve una persona.' },
  ]
  const hechos = pasos.filter((p) => p.ok).length
  return (
    <section className="card wa-falta">
      <div className="wa-falta-cabeza">
        <h2>Qué falta para que ande</h2>
        <span className="muted small">
          {hechos} de {pasos.length}
        </span>
      </div>
      <ol className="wa-pasos">
        {pasos.map((p) => (
          <li key={p.titulo} className={p.ok ? 'ok' : ''}>
            <span className="wa-paso-marca">{p.ok ? <IconCheck /> : null}</span>
            <div>
              <div className="wa-paso-titulo">{p.titulo}</div>
              <div className="muted small">{p.detalle}</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

function Burbuja({ m, onGuardarSticker }) {
  const nuestro = m.de !== 'cliente'
  return (
    <div className={`wa-burbuja ${nuestro ? 'nuestra' : 'cliente'} ${m.de === 'celu' ? 'celu' : ''}`}>
      {m.imagen ? <img className="wa-foto" src={m.imagen} alt="Foto que mandó" /> : m.mediaId ? <div className="wa-foto-sin">📷 Foto</div> : null}
      {m.texto && !/^\[(Foto|Sticker)\]$/.test(m.texto) ? <div className="wa-texto">{m.texto}</div> : null}
      {m.stickerUrl ? <img className="wa-sticker-img" src={m.stickerUrl} alt="Sticker" /> : null}
      {m.tipo === 'sticker' && m.mediaId && !m.stickerUrl && (
        <div className="wa-sticker">
          Sticker{' '}
          {onGuardarSticker && (
            <button type="button" className="venta-rotulo-link" onClick={() => onGuardarSticker(m)}>
              Guardarlo para el agente
            </button>
          )}
        </div>
      )}
      {m.nada && <div className="muted small">No contesta nada (un sticker o una reacción)</div>}
      {m.humano && <div className="wa-humano">{m.texto ? '👤 Lo ven ustedes' : '🤫 No le manda nada y se los deja a ustedes'}{m.motivo ? `: ${m.motivo}` : ''}</div>}
      <div className="wa-meta">
        {m.de === 'celu' ? 'Desde el celu · ' : ''}
        {m.fuente === 'ia' ? 'IA · ' : m.fuente === 'reglas' ? 'Respuestas del búnker · ' : ''}
        {hora(m.fecha)}
      </div>
    </div>
  )
}

// ---------- Simulador ----------
function Simulador({ datos, base }) {
  // Para probar como si escribiera un cliente que ya compró (con su celular).
  const conocidos = useMemo(() => {
    const vistos = new Set()
    const out = []
    for (const g of [...datos.compras].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))) {
      const k = ultimos8(g.celular)
      if (k.length < 8 || vistos.has(k)) continue
      vistos.add(k)
      out.push({ tel: g.celular, nombre: g.nombre || g.celular })
      if (out.length >= 60) break
    }
    return out
  }, [datos.compras])
  const [tel, setTel] = useState('')
  const [mensajes, setMensajes] = useState([])
  const [texto, setTexto] = useState('')
  const [pensando, setPensando] = useState(false)
  const [foto, setFoto] = useState('')
  const elegir = useRef(null)
  const fin = useRef(null)
  useEffect(() => {
    const el = fin.current
    if (el) el.scrollTop = el.scrollHeight // solo el chat, sin mover la página
  }, [mensajes, pensando])
  const cliente = useMemo(() => clienteDe(tel, datos), [tel, datos])

  const mandar = async () => {
    const t = texto.trim()
    if ((!t && !foto) || pensando) return
    const nuevos = [...mensajes, { de: 'cliente', texto: t || '[Foto]', ...(foto ? { imagen: foto, tipo: 'image' } : {}), fecha: new Date().toISOString() }]
    setMensajes(nuevos)
    setTexto('')
    setFoto('')
    setPensando(true)
    // La misma decisión que toma el servidor en automático.
    const r = await decidir({ mensajes: nuevos, cliente, telefono: tel, pedidos: base.pedidos, compras: base.compras, productos: base.productos, pensarIA: base.ia ? (ms) => pedirIA(ms, { ...base, cliente }) : null })
    const st = r?.sticker ? stickerDe(base.situaciones, r.sticker) : null
    setMensajes((ms) => [...ms, { de: 'agente', ...(r || { texto: '', humano: false }), ...(r ? {} : { nada: true }), sticker: st ? r.sticker : '', stickerUrl: st?.url || '', fecha: new Date().toISOString() }])
    setPensando(false)
  }

  return (
    <section className="card wa-sim">
      <div className="wa-sim-cabeza">
        <div>
          <h2>Probalo</h2>
          <div className="muted small">Escribí como si fueras un cliente. No se manda nada a nadie.</div>
        </div>
        <div className="wa-sim-opciones">
          <select className="select" value={tel} onChange={(e) => { setTel(e.target.value); setMensajes([]) }} aria-label="Quién escribe">
            <option value="">Escribe alguien nuevo</option>
            {conocidos.map((c) => (
              <option key={c.tel} value={c.tel}>
                Escribe {c.nombre}
              </option>
            ))}
          </select>
          <button type="button" className="btn" onClick={() => setMensajes([])} disabled={!mensajes.length}>
            <IconRefresh /> Empezar de nuevo
          </button>
        </div>
      </div>
      {tel && (
        <div className="wa-cliente-dato muted small">
          <IconUsers /> {cliente.esCliente ? `Ya compró ${cliente.compras.length} ${cliente.compras.length === 1 ? 'vez' : 'veces'}. El agente ve sus pedidos.` : 'No figura como cliente.'}
        </div>
      )}
      <div className="wa-chat" ref={fin}>
        {!mensajes.length && <div className="wa-vacio muted small">Probá con «Hola, cuánto sale el envío a Rosario?», «¿Qué talle le va a un beagle?» o «¿Dónde está mi pedido?»</div>}
        {mensajes.map((m, i) => (
          <Burbuja key={i} m={m} />
        ))}
        {pensando && <div className="wa-burbuja nuestra wa-escribiendo">escribiendo…</div>}
      </div>
 {foto && (
        <div className="wa-foto-lista">
          <img src={foto} alt="Foto para mandar" />
          <button type="button" className="btn btn-icon" onClick={() => setFoto('')} aria-label="Sacar la foto">
            <IconX />
          </button>
        </div>
      )}
      <div className="wa-escribir">
        <input
          ref={elegir}
          type="file"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) setFoto(await achicarFoto(f).catch(() => ''))
          }}
        />
        <button type="button" className="btn btn-icon" onClick={() => elegir.current?.click()} aria-label="Mandar una foto" title="Mandar una foto">
          <IconCamera />
        </button>
        <input className="input" value={texto} placeholder={foto ? 'Agregale un texto (opcional)' : 'Escribí un mensaje'} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && mandar()} aria-label="Mensaje del cliente" />
        <button type="button" className="btn btn-primary" onClick={mandar} disabled={(!texto.trim() && !foto) || pensando}>
          <IconSend /> Enviar
        </button>
      </div>
    </section>
  )
}

// ---------- Chats reales ----------
function Bandeja({ datos, base, conectado, auto, updateItem, notify, notes }) {
  const chats = useMemo(() => notes.filter((n) => n.tipo === 'wa-chat').sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')), [notes])
  const armando = useRef(new Set())
  // En automático contesta el servidor: acá solo se arma borrador de lo que quedó sin contestar hace más de 2 minutos.
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => {
    if (!auto) return
    const t = setInterval(() => setAhora(Date.now()), 30000)
    return () => clearInterval(t)
  }, [auto])

  // Cada mensaje nuevo de un cliente: el agente arma el borrador (si el chat no lo atiende una persona).
  useEffect(() => {
    for (const c of chats) {
      if (!c.pendiente || c.humano || c.borrador || armando.current.has(c.id)) continue
      if (auto && ahora - Date.parse(c.ultimoCliente || 0) < 120000) continue
      armando.current.add(c.id)
      const cliente = clienteDe(c.telefono, datos)
      responder(c.mensajes || [], { ...base, cliente })
        .then((r) => updateItem('notes', c.id, { borrador: { texto: r.texto, sticker: r.sticker || '', stickerUrl: r.stickerUrl || '', fuente: r.fuente }, ...(r.humano ? { humano: true, motivo: r.motivo } : {}) }))
        .finally(() => armando.current.delete(c.id))
    }
  }, [chats, datos, base, updateItem, auto, ahora])

  if (!chats.length)
    return <EmptyState compact title={conectado ? 'Todavía no escribió nadie' : 'Cuando conectemos el número, acá aparecen los chats'} text="Cada mensaje nuevo trae el borrador que armó el agente, listo para mandar o corregir." />

  return (
    <div className="wa-bandeja">
      {chats.map((c) => (
        <Chat key={`${c.id}-${c.borrador?.texto || ''}`} c={c} situaciones={base.situaciones} datos={datos} conectado={conectado} updateItem={updateItem} notify={notify} />
      ))}
    </div>
  )
}

function Chat({ c, situaciones, datos, conectado, updateItem, notify }) {
  const cliente = useMemo(() => clienteDe(c.telefono, datos), [c.telefono, datos])
  const [texto, setTexto] = useState(c.borrador?.texto || '')
  const [mandando, setMandando] = useState(false)
  const [guardando, setGuardando] = useState(null) // sticker que llegó por WhatsApp y lo queremos guardar
  const ultimos = (c.mensajes || []).slice(-6)

  const mandar = async () => {
    setMandando(true)
    try {
      const r = await fetch('/api/whatsapp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accion: 'enviar', telefono: c.telefono, texto, sticker: c.borrador?.sticker || '', stickerUrl: c.borrador?.stickerUrl || '' }) })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.error || `Error ${r.status}`)
      notify('Mandado')
    } catch (e) {
      notify(e.message, 'error')
    }
    setMandando(false)
  }

  return (
    <section className={`card wa-conv ${c.humano ? 'humano' : ''} ${c.pendiente ? 'pendiente' : ''}`}>
      <div className="wa-conv-cabeza">
        <div>
          <strong>{cliente.nombre || c.nombre || `+${c.telefono}`}</strong>
          <span className="muted small"> · +{c.telefono}</span>
          {cliente.esCliente && <span className="wa-es-cliente"><IconCheck /> Cliente · {cliente.compras.length} {cliente.compras.length === 1 ? 'compra' : 'compras'}</span>}
        </div>
        {c.humano ? (
          <button type="button" className="btn" onClick={() => updateItem('notes', c.id, { humano: false, motivo: '', borrador: null })}>
            <IconSparkle /> Devolvérselo al agente
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => updateItem('notes', c.id, { humano: true, motivo: 'Lo atiende una persona' })}>
            <IconUsers /> Lo atiendo yo
          </button>
        )}
      </div>
      {c.humano && <div className="wa-humano-banda">👤 Lo atiende una persona{c.motivo ? `: ${c.motivo}` : ''}. El agente no contesta en este chat.</div>}
      <div className="wa-chat wa-chat-corto">
        {ultimos.map((m) => (
          <Burbuja key={m.id || m.fecha} m={m} onGuardarSticker={conectado ? setGuardando : null} />
        ))}
      </div>
      {guardando && <GuardarSticker mediaId={guardando.mediaId} situaciones={situaciones} onClose={() => setGuardando(null)} />}
      {c.pendiente && c.borrador && (
        <div className="wa-borrador">
          <div className="muted small">
            Borrador del agente{c.borrador.fuente === 'ia' ? ' (IA)' : ' (respuestas del búnker)'}
            {c.borrador.stickerUrl ? ' · va con este sticker:' : ''}
          </div>
          {c.borrador.stickerUrl && <img className="wa-sticker-img" src={c.borrador.stickerUrl} alt="Sticker" />}
          <textarea className="textarea" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="wa-borrador-botones">
            <button type="button" className="btn btn-primary" onClick={mandar} disabled={!conectado || mandando || !texto.trim()}>
              <IconSend /> {mandando ? 'Mandando…' : 'Mandar'}
            </button>
            <button type="button" className="btn" onClick={() => updateItem('notes', c.id, { borrador: null })}>
              <IconRefresh /> Que lo arme de nuevo
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

// ---------- Stickers ----------
function Stickers({ situaciones }) {
  const { addItem, removeItem, notify } = useApp()
  const [nueva, setNueva] = useState(null)
  const [subiendo, setSubiendo] = useState('')
  const elegir = useRef(null)
  const para = useRef('')

  const subir = async (files) => {
    const clave = para.current
    setSubiendo(clave)
    try {
      for (const f of files) {
        const url = await subirSticker(await aFormatoSticker(f))
        addItem('notes', { tipo: 'wa-sticker', situacion: clave, url })
      }
      notify('Sticker guardado')
    } catch (e) {
      notify(e.message || 'No se pudo guardar', 'error')
    }
    setSubiendo('')
  }
  const crear = () => {
    const clave = claveSituacion(nueva.nombre)
    if (!clave || !nueva.cuando.trim()) return
    if (situaciones.some((x) => x.clave === clave)) return notify('Esa situación ya existe', 'error')
    addItem('notes', { tipo: 'wa-situacion', clave, nombre: nueva.nombre.trim(), cuando: nueva.cuando.trim() })
    setNueva(null)
  }

  return (
    <section className="card wa-stickers">
      <div className="muted small">Los stickers que ya mandan desde el celu. El agente elige uno de la situación que corresponde; si hay varios, va cambiando. Las situaciones sin stickers no se usan.</div>
      <input
        ref={elegir}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const fs = [...(e.target.files || [])]
          e.target.value = ''
          if (fs.length) subir(fs)
        }}
      />
      <div className="wa-situaciones">
        {situaciones.map((s) => (
          <div key={s.clave} className="wa-situacion">
            <div className="wa-situacion-cabeza">
              <div>
                <strong>{s.nombre}</strong>
                <div className="muted small">{s.cuando}</div>
              </div>
              {!s.base && !s.stickers.length && (
                <button type="button" className="btn btn-icon" onClick={() => removeItem('notes', s.id)} aria-label="Sacar la situación" title="Sacar la situación">
                  <IconX />
                </button>
              )}
            </div>
            <div className="wa-situacion-stickers">
              {s.stickers.map((x) => (
                <div key={x.id} className="wa-sticker-mini">
                  <img src={x.url} alt="Sticker" />
                  <button type="button" onClick={() => removeItem('notes', x.id)} aria-label="Sacar el sticker" title="Sacar">
                    <IconX />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="wa-sticker-sumar"
                disabled={subiendo === s.clave}
                onClick={() => {
                  para.current = s.clave
                  elegir.current?.click()
                }}
              >
                {subiendo === s.clave ? '…' : '+'}
              </button>
            </div>
          </div>
        ))}
      </div>
      {nueva ? (
        <div className="wa-nueva-situacion">
          <input className="input" placeholder="Nombre (ej: Feliz cumple)" value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} />
          <input className="input" placeholder="Cuándo se manda (ej: el cliente cuenta que su perro cumple años)" value={nueva.cuando} onChange={(e) => setNueva({ ...nueva, cuando: e.target.value })} />
          <button type="button" className="btn btn-primary" onClick={crear}>
            <IconCheck /> Agregar
          </button>
          <button type="button" className="btn" onClick={() => setNueva(null)}>
            Cancelar
          </button>
        </div>
      ) : (
        <button type="button" className="btn" onClick={() => setNueva({ nombre: '', cuando: '' })}>
          + Nueva situación
        </button>
      )}
    </section>
  )
}

/** Guarda en una situación un sticker que llegó por WhatsApp (de un cliente o mandado desde el celu). */
function GuardarSticker({ mediaId, situaciones, onClose }) {
  const { addItem, notify } = useApp()
  const [img, setImg] = useState('')
  const [clave, setClave] = useState('')
  useEffect(() => {
    fetch('/api/whatsapp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accion: 'media', mediaId }) })
      .then((r) => r.json())
      .then((d) => (d.dataUrl ? setImg(d.dataUrl) : notify(d.error || 'No se pudo bajar el sticker', 'error')))
      .catch(() => notify('No se pudo bajar el sticker', 'error'))
  }, [mediaId, notify])
  const guardar = async () => {
    try {
      const url = await subirSticker(await aFormatoSticker(img))
      addItem('notes', { tipo: 'wa-sticker', situacion: clave, url })
      notify('Sticker guardado')
      onClose()
    } catch (e) {
      notify(e.message || 'No se pudo guardar', 'error')
    }
  }
  return (
    <div className="wa-guardar-sticker">
      {img ? <img className="wa-sticker-img" src={img} alt="Sticker" /> : <span className="muted small">Bajando…</span>}
      <select className="select" value={clave} onChange={(e) => setClave(e.target.value)} aria-label="Situación">
        <option value="">¿Para qué situación?</option>
        {situaciones.map((s) => (
          <option key={s.clave} value={s.clave}>
            {s.nombre}
          </option>
        ))}
      </select>
      <button type="button" className="btn btn-primary" disabled={!img || !clave} onClick={guardar}>
        <IconCheck /> Guardar
      </button>
      <button type="button" className="btn" onClick={onClose}>
        Cancelar
      </button>
    </div>
  )
}
