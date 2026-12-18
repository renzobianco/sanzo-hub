// Agente de WhatsApp (Santino, 2026-12-14). Lo que pasa acá:
// - GET  ?hub.mode=subscribe…   Meta verifica el webhook (WHATSAPP_VERIFY_TOKEN).
// - GET  ?estado=1              qué está configurado (para la pantalla WhatsApp del hub).
// - POST de Meta                llega un mensaje: se guarda el chat en sanzo_notes (tipo 'wa-chat', id 'wa-<número>').
//                               Si lo contestamos desde el celu (coexistencia), el chat pasa a "lo atiende una persona".
// - POST { accion: 'borrador' } la IA arma la respuesta (necesita ANTHROPIC_API_KEY). El prompt lo arma el hub (src/lib/agenteWa.js).
// - POST { accion: 'enviar' }   manda la respuesta por WhatsApp (WHATSAPP_TOKEN + WHATSAPP_PHONE_ID). Solo a chats que
//                               nos escribieron en las últimas 24 h: es gratis y así nadie puede usarlo para mandar spam.
// En automático (settings.waAuto.on, botón en la pantalla WhatsApp): al llegar un mensaje espera unos segundos por si sigue
// escribiendo, decide con src/lib/autoWa.js y contesta o se lo pasa a una persona. Exige WHATSAPP_APP_SECRET (que sea Meta de verdad).
// Sin esas variables no hace nada y no cobra nada.
import crypto from 'node:crypto'
import Anthropic from '@anthropic-ai/sdk'
import { waitUntil } from '@vercel/functions'
import { decidir, sinContestar, hablaDePago } from '../src/lib/autoWa.js'
import { WEB } from '../src/lib/seguimiento.js'
import { clienteDe, promptAgente, contextoChat, ultimos8 } from '../src/lib/agenteWa.js'
import { situacionesStickers, stickerDe } from '../src/lib/situacionesWa.js'
import { armarCompras } from '../src/lib/compras.js'
import { conStockReal } from '../src/utils/calc.js'

const env = (k) => String(process.env[k] || '').trim()
const GRAPH = () => `https://graph.facebook.com/${env('WHATSAPP_GRAPH_VERSION') || 'v23.0'}`
const MODELO = 'claude-haiku-5-5' // el más barato: ~US$0,10 por millón de tokens de entrada
const VENTANA_MS = 24 * 3600 * 1000

// ---------- Supabase (misma base y llave pública que usa el Hub) ----------
const sbBase = () => env('VITE_SUPABASE_URL').replace(/\/+$/, '').replace(/\/rest\/v1$/, '')
async function supabase(path, { method = 'GET', body, prefer = 'return=minimal' } = {}) {
  const key = env('SUPABASE_SECRET_KEY') || env('VITE_SUPABASE_ANON_KEY')
  const res = await fetch(`${sbBase()}/rest/v1/${path}`, {
    method,
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', prefer },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`)
  const t = await res.text()
  return t ? JSON.parse(t) : null
}
const idChat = (tel) => `wa-${String(tel).replace(/\D/g, '')}`
async function leerChat(tel) {
  const filas = await supabase(`sanzo_notes?id=eq.${encodeURIComponent(idChat(tel))}&select=payload`)
  return filas?.[0]?.payload || null
}
async function guardarChat(chat) {
  const ahora = new Date().toISOString()
  await supabase('sanzo_notes?on_conflict=id', {
    method: 'POST',
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: { id: chat.id, payload: { ...chat, updatedAt: ahora }, updated_at: ahora },
  })
}

// ---------- Mensajes que llegan de Meta ----------
const textoDe = (m) =>
  m.text?.body ||
  m.button?.text ||
  m.interactive?.button_reply?.title ||
  m.interactive?.list_reply?.title ||
  m.image?.caption ||
  m.video?.caption ||
  m.document?.caption ||
  { image: '[Foto]', sticker: '[Sticker]', audio: '[Audio]', video: '[Video]', document: '[Archivo]', location: '[Ubicación]', reaction: m.reaction?.emoji || '[Reacción]' }[m.type] ||
  `[${m.type || 'mensaje'}]`

async function sumarMensaje(tel, nombre, msj, cambios = {}) {
  const ahora = new Date().toISOString()
  const chat = (await leerChat(tel)) || { id: idChat(tel), tipo: 'wa-chat', telefono: String(tel).replace(/\D/g, ''), nombre: '', mensajes: [], humano: false, motivo: '', borrador: null, createdAt: ahora }
  if (msj.id && chat.mensajes.some((x) => x.id === msj.id)) return false // Meta a veces manda el mismo dos veces
  chat.mensajes = [...chat.mensajes, msj].slice(-80)
  if (nombre && !chat.nombre) chat.nombre = nombre
  if (msj.de === 'cliente') {
    chat.ultimoCliente = msj.fecha
    chat.pendiente = true
    chat.borrador = null // el borrador viejo ya no contesta lo último
  }
  await guardarChat({ ...chat, ...cambios })
  return true
}

function firmaValida(req, crudo) {
  const secreto = env('WHATSAPP_APP_SECRET')
  if (!secreto) return true
  const firma = String(req.headers['x-hub-signature-256'] || '')
  const esperada = 'sha256=' + crypto.createHmac('sha256', secreto).update(crudo).digest('hex')
  return firma.length === esperada.length && crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))
}

async function recibirDeMeta(body) {
  const paraContestar = new Map() // teléfono → id de su último mensaje nuevo
  for (const entry of body.entry || [])
    for (const change of entry.changes || []) {
      const v = change.value || {}
      if (change.field === 'messages') {
        const nombres = new Map((v.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']))
        for (const m of v.messages || []) {
          const fecha = new Date(Number(m.timestamp) * 1000 || Date.now()).toISOString()
          const media = m.image || m.sticker || null // la foto se baja recién cuando la IA la necesita
          const nuevo = await sumarMensaje(m.from, nombres.get(m.from), { id: m.id, de: 'cliente', texto: textoDe(m), tipo: m.type, fecha, ...(media?.id ? { mediaId: media.id, mime: media.mime_type || 'image/jpeg' } : {}) })
          if (nuevo) paraContestar.set(m.from, m.id)
        }
      }
      // Coexistencia: lo que contestamos desde la app del celu. Si escribe una persona, el agente se calla en ese chat.
      if (change.field === 'smb_message_echoes')
        for (const m of v.message_echoes || []) {
          const fecha = new Date(Number(m.timestamp) * 1000 || Date.now()).toISOString()
          const media = m.image || m.sticker || null
          await sumarMensaje(m.to, '', { id: m.id, de: 'celu', texto: textoDe(m), tipo: m.type, fecha, ...(media?.id ? { mediaId: media.id, mime: media.mime_type || '' } : {}) }, { humano: true, motivo: 'Lo contestaron desde el celu', pendiente: false, borrador: null })
        }
    }
  return paraContestar
}

// ---------- Fotos ----------
const TIPOS_IMAGEN = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
const MAX_FOTO = 4.5 * 1024 * 1024
/** Foto de WhatsApp en base64 para la IA. Meta da una URL que dura 5 minutos y pide el mismo token. */
async function bajarFoto(mediaId) {
  const auth = { authorization: `Bearer ${env('WHATSAPP_TOKEN')}` }
  const info = await fetch(`${GRAPH()}/${encodeURIComponent(mediaId)}`, { headers: auth }).then((r) => (r.ok ? r.json() : null))
  if (!info?.url || !TIPOS_IMAGEN.has(info.mime_type) || Number(info.file_size) > MAX_FOTO) return null
  const r = await fetch(info.url, { headers: auth })
  if (!r.ok) return null
  return { media_type: info.mime_type, data: Buffer.from(await r.arrayBuffer()).toString('base64') }
}
/** Foto del simulador del hub: viene como data URL. */
function fotoDataUrl(u) {
  const m = String(u || '').match(/^data:(image\/(?:jpeg|png|gif|webp));base64,([A-Za-z0-9+/=]+)$/)
  if (!m || m[2].length * 0.75 > MAX_FOTO) return null
  return { media_type: m[1], data: m[2] }
}

// ---------- IA ----------
const ESQUEMA = {
  type: 'object',
  properties: { texto: { type: 'string' }, humano: { type: 'boolean' }, motivo: { type: 'string' }, sticker: { type: 'string' } },
  required: ['texto', 'humano', 'motivo', 'sticker'],
  additionalProperties: false,
}
async function borradorIA({ sistema, contexto, mensajes }) {
  // Conversación como la ve la IA: lo del cliente es "user", lo nuestro "assistant", juntando los seguidos.
  // Las fotos van como imagen, solo las de los últimos mensajes del cliente (las viejas, como texto).
  const lista = (mensajes || []).slice(-30)
  const conFoto = new Set(lista.map((m, i) => (m.de === 'cliente' && (m.mediaId || m.imagen) ? i : -1)).filter((i) => i >= 0).slice(-3))
  const turnos = []
  for (const [i, m] of lista.entries()) {
    const role = m.de === 'cliente' ? 'user' : 'assistant'
    const bloques = []
    if (conFoto.has(i)) {
      const foto = m.imagen ? fotoDataUrl(m.imagen) : env('WHATSAPP_TOKEN') ? await bajarFoto(m.mediaId).catch(() => null) : null
      if (foto) bloques.push({ type: 'image', source: { type: 'base64', ...foto } })
    }
    const t = String(m.texto || '').slice(0, 2000)
    if (t) bloques.push({ type: 'text', text: t })
    if (!bloques.length) continue
    if (turnos.at(-1)?.role === role) turnos.at(-1).content.push(...bloques)
    else turnos.push({ role, content: bloques })
  }
  // Lo nuestro va solo como texto (la API no acepta imágenes del lado del asistente).
  for (const tu of turnos) if (tu.role === 'assistant') tu.content = tu.content.filter((b) => b.type === 'text')
  while (turnos[0]?.role === 'assistant') turnos.shift()
  if (!turnos.length || turnos.at(-1).role !== 'user') throw new Error('No hay mensaje del cliente para contestar')

  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY') })
  const r = await client.messages.create({
    model: MODELO,
    max_tokens: 2000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
    system: [
      { type: 'text', text: String(sistema || ''), cache_control: { type: 'ephemeral' } }, // igual en todos los chats: se cachea
      { type: 'text', text: `DATOS DE ESTE CHAT\n${String(contexto || '')}` },
    ],
    messages: turnos,
  })
  if (r.stop_reason === 'refusal') return { texto: '', humano: true, motivo: 'La IA no quiso contestar', sticker: '' }
  const txt = r.content.find((b) => b.type === 'text')?.text || ''
  const out = JSON.parse(txt)
  return { texto: String(out.texto || ''), humano: !!out.humano, motivo: String(out.motivo || ''), sticker: String(out.sticker || ''), uso: r.usage }
}

// ---------- Enviar ----------
async function mandarGraphUna(cuerpo) {
  const r = await fetch(`${GRAPH()}/${env('WHATSAPP_PHONE_ID')}/messages`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env('WHATSAPP_TOKEN')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', ...cuerpo }),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(`WhatsApp respondió ${r.status}: ${data?.error?.message || ''}`), { status: 502, codigoMeta: data?.error?.code })
  return data
}
// Con el número de prueba de Meta, los celulares argentinos están en la lista como 54 + área + 15 + número (no 549...): si dice
// 131030 (no está en la lista) se prueba esa forma. Con un número real de producción no hace falta y no se usa.
async function mandarGraph(cuerpo) {
  try {
    return await mandarGraphUna(cuerpo)
  } catch (e) {
    const num = String(cuerpo.to || '')
    if (e.codigoMeta !== 131030 || !/^549\d{10}$/.test(num)) throw e
    const resto = num.slice(3)
    for (const largoArea of [4, 3, 2]) {
      try {
        return await mandarGraphUna({ ...cuerpo, to: `54${resto.slice(0, largoArea)}15${resto.slice(largoArea)}` })
      } catch (e2) {
        if (e2.codigoMeta !== 131030) throw e2
      }
    }
    throw e
  }
}

// Solo stickers subidos al bucket del hub (carpeta stickers/): así no se puede mandar cualquier link.
const esStickerNuestro = (u) => String(u || '').startsWith(`${sbBase()}/storage/v1/object/public/sanzo-content-media/stickers/`) && /\.webp$/.test(u)

async function enviar({ telefono, texto, stickerUrl, sticker }) {
  const chat = await leerChat(telefono)
  if (!chat) throw Object.assign(new Error('No hay un chat con ese número'), { status: 404 })
  if (!chat.ultimoCliente || Date.now() - new Date(chat.ultimoCliente).getTime() > VENTANA_MS)
    throw Object.assign(new Error('Pasaron más de 24 h desde su último mensaje: WhatsApp cobra por escribirle. Contestale desde el celu.'), { status: 409 })
  const cuerpo = String(texto || '').trim().slice(0, 4000)
  if (!cuerpo) throw Object.assign(new Error('Falta el texto'), { status: 400 })
  const data = await mandarGraph({ to: chat.telefono, type: 'text', text: { body: cuerpo, preview_url: true } })
  await sumarMensaje(chat.telefono, '', { id: data.messages?.[0]?.id || `out-${Date.now()}`, de: 'agente', texto: cuerpo, tipo: 'text', fecha: new Date().toISOString() }, { pendiente: false, borrador: null })
  // El sticker va después del texto (webp 512x512 del bucket del hub, como pide WhatsApp).
  if (esStickerNuestro(stickerUrl)) {
    const s = await mandarGraph({ to: chat.telefono, type: 'sticker', sticker: { link: stickerUrl } }).catch(() => null)
    if (s) await sumarMensaje(chat.telefono, '', { id: s.messages?.[0]?.id || `st-${Date.now()}`, de: 'agente', texto: '', sticker: String(sticker || ''), stickerUrl, tipo: 'sticker', fecha: new Date().toISOString() })
  }
  return { ok: true }
}

// ---------- Automático ----------
const ESPERA_MS = Number(process.env.WHATSAPP_ESPERA_MS) || 7000 // la gente escribe en varios mensajes: se contesta una vez a todo
const VIEJO_MS = 10 * 60000 // Meta reintenta durante días si algo se cayó: a un mensaje viejo no se le contesta solo
const listoAuto = () => !!(env('WHATSAPP_TOKEN') && env('WHATSAPP_PHONE_ID') && env('WHATSAPP_APP_SECRET'))
async function autoPrendido() {
  if (!listoAuto()) return false
  const f = await supabase("sanzo_state?id=eq.settings&select=auto:payload->waAuto")
  return f?.[0]?.auto?.on === true
}
/** Todas las filas, de a 1000 (el máximo que devuelve Supabase por vez). */
async function todas(path) {
  const out = []
  for (let desde = 0; ; desde += 1000) {
    const f = await supabase(`${path}&order=id&limit=1000&offset=${desde}`)
    out.push(...f)
    if (f.length < 1000) return out
  }
}
/** Los pedidos y compras de ese celular (guardado con espacios o guiones: se busca dígito a dígito). */
async function datosDe(telefono) {
  const k = ultimos8(telefono)
  if (k.length < 8) return { pedidos: [], compras: [] }
  const patron = `ilike.*${k.split('').join('*')}*`
  const filas = await supabase(`sanzo_web_orders?select=id,payload&payload->cliente->>celular=${encodeURIComponent(patron)}`)
  const pedidos = filas.map((f) => ({ ...f.payload, id: f.id })).filter((o) => ultimos8(o.cliente?.celular) === k)
  const ventas = await supabase(`sanzo_sales?select=id,payload&payload->>clientPhone=${encodeURIComponent(patron)}`)
  if (pedidos.length) ventas.push(...(await supabase(`sanzo_sales?select=id,payload&payload->>webOrderId=in.(${pedidos.map((o) => `"${o.id}"`).join(',')})`)))
  const unicas = [...new Map(ventas.map((f) => [f.id, { ...f.payload, id: f.id }])).values()]
  return { pedidos, compras: armarCompras(unicas, pedidos, () => '') }
}
async function productosConStock() {
  const campos = 'id,name:payload->>name,isKit:payload->isKit,stock:payload->stock,stockBase:payload->stockBase,stockBaseAt:payload->>stockBaseAt'
  const [productos, ventas] = await Promise.all([todas(`sanzo_products?select=${campos}`), todas('sanzo_sales?select=id,productId:payload->>productId,qty:payload->qty,createdAt:payload->>createdAt')])
  return conStockReal(productos, ventas, [])
}

const ultimoCliente = (chat) => [...(chat?.mensajes || [])].reverse().find((m) => m.de === 'cliente')
/** Contesta (o pasa a una persona) el mensaje `idMensaje`, si sigue siendo lo último que escribió. */
export async function contestarSolo(telefono, idMensaje) {
  const sigue = async () => {
    if (!(await autoPrendido())) return null
    const chat = await leerChat(telefono)
    if (!chat || chat.humano || ultimoCliente(chat)?.id !== idMensaje || !sinContestar(chat.mensajes).length) return null
    return Date.now() - Date.parse(chat.ultimoCliente) > VIEJO_MS ? null : chat
  }
  try {
    if (!(await autoPrendido())) return
    await new Promise((ok) => setTimeout(ok, ESPERA_MS))
    let chat = await sigue()
    if (!chat) return
    let { pedidos, compras } = await datosDe(telefono)
    let recienPagado = ''
    const esperan = pedidos.filter((o) => o.estado === 'transferencia' && !o.aplicado)
    if (esperan.length && hablaDePago(chat.mensajes)) {
      await fetch(`${WEB}/api/verificar-transferencias`, { method: 'POST', signal: AbortSignal.timeout(20000) }).catch(() => null)
      ;({ pedidos, compras } = await datosDe(telefono))
      recienPagado = esperan.find((o) => pedidos.some((p) => p.id === o.id && p.aplicado))?.id || ''
    }
    const cliente = clienteDe(telefono, { compras })
    const notas = await supabase('sanzo_notes?select=id,payload&payload->>tipo=in.(wa-sticker,wa-situacion)')
    const situaciones = situacionesStickers(notas.map((f) => ({ ...f.payload, id: f.id })))
    const productos = await productosConStock()
    const pensarIA = env('ANTHROPIC_API_KEY')
      ? (mensajes) => borradorIA({ sistema: promptAgente(situaciones), contexto: contextoChat({ cliente, productos }), mensajes })
      : null
    const r = await decidir({ mensajes: chat.mensajes, cliente, telefono, pedidos, compras, productos, pensarIA, recienPagado })
    // Mientras pensaba pudo escribir de nuevo, contestarle alguien o apagarse: en ese caso no se manda.
    chat = await sigue()
    if (!chat) return
    if (!r) return await guardarChat({ ...chat, pendiente: false })
    if (r.texto) await enviar({ telefono, texto: r.texto, sticker: r.sticker, stickerUrl: r.sticker ? stickerDe(situaciones, r.sticker)?.url : '' })
    if (r.humano) await guardarChat({ ...(await leerChat(telefono)), humano: true, motivo: r.motivo, pendiente: true, borrador: null })
  } catch (e) {
    // Si algo falla queda para una persona: mejor que alguien lo vea a que se pierda.
    console.error('[whatsapp] no pudo contestar solo', e.message)
    const chat = await leerChat(telefono).catch(() => null)
    if (chat) await guardarChat({ ...chat, humano: true, motivo: 'El agente falló al contestar', pendiente: true }).catch(() => {})
  }
}

// ---------- Handler ----------
// Primero el cuerpo crudo (hace falta para validar la firma de Meta); si la plataforma ya lo leyó, el que dejó parseado.
async function cuerpoCrudo(req) {
  const partes = []
  try {
    for await (const c of req) partes.push(Buffer.isBuffer(c) ? c : Buffer.from(c))
  } catch {
    /* ya consumido */
  }
  if (partes.length) return Buffer.concat(partes).toString('utf8')
  if (typeof req.body === 'string') return req.body
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8')
  return null
}

export const config = { api: { bodyParser: false } }

export default async function handler(req, res) {
  const q = new URL(req.url, 'http://x').searchParams
  try {
    if (req.method === 'GET') {
      if (q.get('hub.mode') === 'subscribe') {
        if (env('WHATSAPP_VERIFY_TOKEN') && q.get('hub.verify_token') === env('WHATSAPP_VERIFY_TOKEN')) return res.status(200).send(q.get('hub.challenge'))
        return res.status(403).send('no')
      }
      return res.status(200).json({ whatsapp: !!(env('WHATSAPP_TOKEN') && env('WHATSAPP_PHONE_ID')), ia: !!env('ANTHROPIC_API_KEY'), webhook: !!env('WHATSAPP_VERIFY_TOKEN'), auto: listoAuto() })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' })

    const crudo = await cuerpoCrudo(req)
    const body = crudo === null ? req.body || {} : JSON.parse(crudo || '{}')

    if (body.object === 'whatsapp_business_account') {
      if (env('WHATSAPP_APP_SECRET') && (crudo === null || !firmaValida(req, crudo))) { console.error('whatsapp: firma invalida'); return res.status(401).send('firma') }
      // Se le contesta a Meta enseguida; la respuesta al cliente sigue aparte.
      for (const [tel, id] of await recibirDeMeta(body)) waitUntil(contestarSolo(tel, id))
      return res.status(200).send('ok')
    }
    // Une la cuenta de WhatsApp a la app para que Meta mande los mensajes (activar:true) o solo consulta cómo está.
    if (body.accion === 'suscripcion') {
      const waba = String(body.waba || '').replace(/\D/g, '')
      if (!waba || !env('WHATSAPP_TOKEN')) return res.status(409).json({ error: 'Falta el ID de la cuenta o el token' })
      const url = `${GRAPH()}/${waba}/subscribed_apps`
      const r = await fetch(url, { method: body.activar ? 'POST' : 'GET', headers: { authorization: `Bearer ${env('WHATSAPP_TOKEN')}` } })
      return res.status(200).json({ status: r.status, respuesta: await r.json().catch(() => null) })
    }
    if (body.accion === 'borrador') {
      if (!env('ANTHROPIC_API_KEY')) return res.status(409).json({ error: 'Falta cargar ANTHROPIC_API_KEY' })
      return res.status(200).json(await borradorIA(body))
    }
    if (body.accion === 'enviar') {
      if (!env('WHATSAPP_TOKEN') || !env('WHATSAPP_PHONE_ID')) return res.status(409).json({ error: 'Falta conectar el número de WhatsApp' })
      return res.status(200).json(await enviar(body))
    }
    // Una foto o sticker que llegó por WhatsApp (para verla en el hub o guardar el sticker).
    if (body.accion === 'media') {
      if (!env('WHATSAPP_TOKEN')) return res.status(409).json({ error: 'Falta conectar el número de WhatsApp' })
      const f = await bajarFoto(String(body.mediaId || ''))
      if (!f) return res.status(404).json({ error: 'No se pudo bajar' })
      return res.status(200).json({ dataUrl: `data:${f.media_type};base64,${f.data}` })
    }
    return res.status(400).json({ error: 'Acción desconocida' })
  } catch (e) {
    console.error('whatsapp: error', e?.message)
    if (e instanceof Anthropic.RateLimitError) return res.status(429).json({ error: 'La IA está saturada, probá en un minuto' })
    if (e instanceof Anthropic.APIError) return res.status(502).json({ error: `La IA respondió ${e.status}` })
    return res.status(e.status || 500).json({ error: e.message || 'Error' })
  }
}
