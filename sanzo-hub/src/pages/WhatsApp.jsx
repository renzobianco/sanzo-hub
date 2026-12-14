import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader, EmptyState } from '../components/ui/Primitives.jsx'
import { IconSend, IconRefresh, IconCheck, IconUsers, IconSparkle, IconCamera, IconX } from '../components/ui/Icons.jsx'
import { armarCompras } from './Ventas.jsx'
import { clienteDe, responderConReglas, promptAgente, contextoChat, STICKERS, ultimos8 } from '../lib/agenteWa.js'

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

async function responder(mensajes, { ia, cliente, productos, pedidos, compras }) {
  const ult = [...mensajes].reverse().find((m) => m.de === 'cliente')
  const ultimo = ult?.texto && !/^\[Foto\]$/.test(ult.texto) ? ult.texto : ''
  const foto = !!(ult?.imagen || ult?.mediaId || ult?.tipo === 'image')
  if (ia) {
    try {
      const r = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ accion: 'borrador', sistema: promptAgente(), contexto: contextoChat({ cliente, productos }), mensajes }),
      })
      const d = await r.json()
      if (r.ok) return { ...d, fuente: 'ia' }
    } catch {
      /* si falla la IA, siguen las reglas */
    }
  }
  return responderConReglas(ultimo, { pedidos, compras, cliente, foto })
}

export default function WhatsApp() {
  const { state, updateItem, notify } = useApp()
  const [estado, setEstado] = useState(undefined)
  useEffect(() => {
    estadoApi().then(setEstado)
  }, [])
  const ia = !!estado?.ia

  const compras = useMemo(() => armarCompras(state.sales, state.webOrders || [], () => ''), [state.sales, state.webOrders])
  const datos = useMemo(() => ({ clients: state.clients || [], compras }), [state.clients, compras])
  const base = useMemo(() => ({ ia, productos: state.products || [], pedidos: state.webOrders || [], compras }), [ia, state.products, state.webOrders, compras])

  return (
    <div className="wa-agente">
      <PageHeader eyebrow="Agente" title="WhatsApp" subtitle="El agente contesta a los clientes con los datos del hub. Por ahora arma el borrador y vos lo mandás." />

      <div className="wa-estado">
        <Estado ok={estado?.whatsapp} titulo="Número de WhatsApp" si="Conectado" no="Todavía sin conectar" />
        <Estado ok={ia} titulo="Inteligencia artificial" si="Activa (Claude)" no="Sin crédito: contesta con las respuestas del hub (gratis)" />
        <Estado ok titulo="Modo" si="Borrador: vos aprobás cada respuesta" />
      </div>

      <Simulador datos={datos} base={base} />

      <h2 className="wa-titulo">Chats</h2>
      <Bandeja datos={datos} base={base} conectado={!!estado?.whatsapp} updateItem={updateItem} notify={notify} notes={state.notes || []} />
    </div>
  )
}

function Estado({ ok, titulo, si, no }) {
  return (
    <div className={`wa-estado-item ${ok ? 'ok' : 'falta'}`}>
      <span className="wa-punto" />
      <div>
        <div className="wa-estado-titulo">{titulo}</div>
        <div className="muted small">{ok ? si : no}</div>
      </div>
    </div>
  )
}

function Burbuja({ m }) {
  const nuestro = m.de !== 'cliente'
  return (
    <div className={`wa-burbuja ${nuestro ? 'nuestra' : 'cliente'} ${m.de === 'celu' ? 'celu' : ''}`}>
      {m.imagen ? <img className="wa-foto" src={m.imagen} alt="Foto que mandó" /> : m.mediaId ? <div className="wa-foto-sin">📷 Foto</div> : null}
      {m.texto && !((m.imagen || m.mediaId || m.tipo === 'image') && /^\[Foto\]$/.test(m.texto)) ? <div className="wa-texto">{m.texto}</div> : null}
      {m.sticker && (STICKERS[m.sticker]?.archivo ? <img className="wa-sticker-img" src={STICKERS[m.sticker].archivo} alt={STICKERS[m.sticker].nombre} /> : <div className="wa-sticker">🖼️ Sticker: {STICKERS[m.sticker]?.nombre || m.sticker}</div>)}
      {m.humano && <div className="wa-humano">👤 Pasa a una persona{m.motivo ? `: ${m.motivo}` : ''}</div>}
      <div className="wa-meta">
        {m.de === 'celu' ? 'Desde el celu · ' : ''}
        {m.fuente === 'ia' ? 'IA · ' : m.fuente === 'reglas' ? 'Respuestas del hub · ' : ''}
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
    const r = await responder(nuevos, { ...base, cliente })
    setMensajes((ms) => [...ms, { de: 'agente', ...r, fecha: new Date().toISOString() }])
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
function Bandeja({ datos, base, conectado, updateItem, notify, notes }) {
  const chats = useMemo(() => notes.filter((n) => n.tipo === 'wa-chat').sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')), [notes])
  const armando = useRef(new Set())

  // Cada mensaje nuevo de un cliente: el agente arma el borrador (si el chat no lo atiende una persona).
  useEffect(() => {
    for (const c of chats) {
      if (!c.pendiente || c.humano || c.borrador || armando.current.has(c.id)) continue
      armando.current.add(c.id)
      const cliente = clienteDe(c.telefono, datos)
      responder(c.mensajes || [], { ...base, cliente })
        .then((r) => updateItem('notes', c.id, { borrador: { texto: r.texto, sticker: r.sticker || '', fuente: r.fuente }, ...(r.humano ? { humano: true, motivo: r.motivo } : {}) }))
        .finally(() => armando.current.delete(c.id))
    }
  }, [chats, datos, base, updateItem])

  if (!chats.length)
    return <EmptyState compact title={conectado ? 'Todavía no escribió nadie' : 'Cuando conectemos el número, acá aparecen los chats'} text="Cada mensaje nuevo trae el borrador que armó el agente, listo para mandar o corregir." />

  return (
    <div className="wa-bandeja">
      {chats.map((c) => (
        <Chat key={`${c.id}-${c.borrador?.texto || ''}`} c={c} datos={datos} conectado={conectado} updateItem={updateItem} notify={notify} />
      ))}
    </div>
  )
}

function Chat({ c, datos, conectado, updateItem, notify }) {
  const cliente = useMemo(() => clienteDe(c.telefono, datos), [c.telefono, datos])
  const [texto, setTexto] = useState(c.borrador?.texto || '')
  const [mandando, setMandando] = useState(false)
  const ultimos = (c.mensajes || []).slice(-6)

  const mandar = async () => {
    setMandando(true)
    try {
      const r = await fetch('/api/whatsapp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ accion: 'enviar', telefono: c.telefono, texto, sticker: STICKERS[c.borrador?.sticker]?.archivo ? c.borrador.sticker : '' }) })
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
          <Burbuja key={m.id || m.fecha} m={m} />
        ))}
      </div>
      {c.pendiente && c.borrador && (
        <div className="wa-borrador">
          <div className="muted small">
            Borrador del agente{c.borrador.fuente === 'ia' ? ' (IA)' : ' (respuestas del hub)'}
            {c.borrador.sticker ? ` · iría con el sticker «${STICKERS[c.borrador.sticker]?.nombre || c.borrador.sticker}»` : ''}
          </div>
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
