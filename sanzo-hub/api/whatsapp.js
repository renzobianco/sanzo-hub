// Agente de WhatsApp (Santino, 2026-12-14). Lo que pasa acá:
// - GET  ?hub.mode=subscribe…   Meta verifica el webhook (WHATSAPP_VERIFY_TOKEN).
// - GET  ?estado=1              qué está configurado (para la pantalla WhatsApp del hub).
// - POST de Meta                llega un mensaje: se guarda el chat en sanzo_notes (tipo 'wa-chat', id 'wa-<número>').
//                               Si lo contestamos desde el celu (coexistencia), el chat pasa a "lo atiende una persona".
// - POST { accion: 'borrador' } la IA arma la respuesta (necesita ANTHROPIC_API_KEY). El prompt lo arma el hub (src/lib/agenteWa.js).
// - POST { accion: 'enviar' }   manda la respuesta por WhatsApp (WHATSAPP_TOKEN + WHATSAPP_PHONE_ID). Solo a chats que
//                               nos escribieron en las últimas 24 h: es gratis y así nadie puede usarlo para mandar spam.
// Sin esas variables no hace nada y no cobra nada.
import crypto from 'node:crypto'
import Anthropic from '@anthropic-ai/sdk'

const env = (k) => String(process.env[k] || '').trim()
const GRAPH = () => `https://graph.facebook.com/${env('WHATSAPP_GRAPH_VERSION') || 'v23.0'}`
const MODELO = 'claude-haiku-5-5' // el más barato: ~US$0,10 por millón de tokens de entrada
const VENTANA_MS = 24 * 3600 * 1000

// ---------- Supabase (misma base y llave pública que usa el Hub) ----------
const sbBase = () => env('VITE_SUPABASE_URL').replace(/\/+$/, '').replace(/\/rest\/v1$/, '')
async function supabase(path, { method = 'GET', body, prefer = 'return=minimal' } = {}) {
  const key = env('VITE_SUPABASE_ANON_KEY')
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
  if (msj.id && chat.mensajes.some((x) => x.id === msj.id)) return // Meta a veces manda el mismo dos veces
  chat.mensajes = [...chat.mensajes, msj].slice(-80)
  if (nombre && !chat.nombre) chat.nombre = nombre
  if (msj.de === 'cliente') {
    chat.ultimoCliente = msj.fecha
    chat.pendiente = true
    chat.borrador = null // el borrador viejo ya no contesta lo último
  }
  await guardarChat({ ...chat, ...cambios })
}

function firmaValida(req, crudo) {
  const secreto = env('WHATSAPP_APP_SECRET')
  if (!secreto) return true
  const firma = String(req.headers['x-hub-signature-256'] || '')
  const esperada = 'sha256=' + crypto.createHmac('sha256', secreto).update(crudo).digest('hex')
  return firma.length === esperada.length && crypto.timingSafeEqual(Buffer.from(firma), Buffer.from(esperada))
}

async function recibirDeMeta(body) {
  for (const entry of body.entry || [])
    for (const change of entry.changes || []) {
      const v = change.value || {}
      if (change.field === 'messages') {
        const nombres = new Map((v.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']))
        for (const m of v.messages || []) {
          const fecha = new Date(Number(m.timestamp) * 1000 || Date.now()).toISOString()
          await sumarMensaje(m.from, nombres.get(m.from), { id: m.id, de: 'cliente', texto: textoDe(m), tipo: m.type, fecha })
        }
      }
      // Coexistencia: lo que contestamos desde la app del celu. Si escribe una persona, el agente se calla en ese chat.
      if (change.field === 'smb_message_echoes')
        for (const m of v.message_echoes || []) {
          const fecha = new Date(Number(m.timestamp) * 1000 || Date.now()).toISOString()
          await sumarMensaje(m.to, '', { id: m.id, de: 'celu', texto: textoDe(m), tipo: m.type, fecha }, { humano: true, motivo: 'Lo contestaron desde el celu', pendiente: false, borrador: null })
        }
    }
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
  const turnos = []
  for (const m of (mensajes || []).slice(-30)) {
    const role = m.de === 'cliente' ? 'user' : 'assistant'
    const t = String(m.texto || '').slice(0, 2000)
    if (!t) continue
    if (turnos.at(-1)?.role === role) turnos.at(-1).content += `\n${t}`
    else turnos.push({ role, content: t })
  }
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
async function enviar({ telefono, texto }) {
  const chat = await leerChat(telefono)
  if (!chat) throw Object.assign(new Error('No hay un chat con ese número'), { status: 404 })
  if (!chat.ultimoCliente || Date.now() - new Date(chat.ultimoCliente).getTime() > VENTANA_MS)
    throw Object.assign(new Error('Pasaron más de 24 h desde su último mensaje: WhatsApp cobra por escribirle. Contestale desde el celu.'), { status: 409 })
  const cuerpo = String(texto || '').trim().slice(0, 4000)
  if (!cuerpo) throw Object.assign(new Error('Falta el texto'), { status: 400 })
  const r = await fetch(`${GRAPH()}/${env('WHATSAPP_PHONE_ID')}/messages`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env('WHATSAPP_TOKEN')}`, 'content-type': 'application/json' },
    body: JSON.stringify({ messaging_product: 'whatsapp', to: chat.telefono, type: 'text', text: { body: cuerpo, preview_url: true } }),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok) throw Object.assign(new Error(`WhatsApp respondió ${r.status}: ${data?.error?.message || ''}`), { status: 502 })
  await sumarMensaje(chat.telefono, '', { id: data.messages?.[0]?.id || `out-${Date.now()}`, de: 'agente', texto: cuerpo, tipo: 'text', fecha: new Date().toISOString() }, { pendiente: false, borrador: null })
  return { ok: true }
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
      return res.status(200).json({ whatsapp: !!(env('WHATSAPP_TOKEN') && env('WHATSAPP_PHONE_ID')), ia: !!env('ANTHROPIC_API_KEY'), webhook: !!env('WHATSAPP_VERIFY_TOKEN') })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' })

    const crudo = await cuerpoCrudo(req)
    const body = crudo === null ? req.body || {} : JSON.parse(crudo || '{}')

    if (body.object === 'whatsapp_business_account') {
      if (env('WHATSAPP_APP_SECRET') && (crudo === null || !firmaValida(req, crudo))) return res.status(401).send('firma')
      await recibirDeMeta(body)
      return res.status(200).send('ok')
    }
    if (body.accion === 'borrador') {
      if (!env('ANTHROPIC_API_KEY')) return res.status(409).json({ error: 'Falta cargar ANTHROPIC_API_KEY' })
      return res.status(200).json(await borradorIA(body))
    }
    if (body.accion === 'enviar') {
      if (!env('WHATSAPP_TOKEN') || !env('WHATSAPP_PHONE_ID')) return res.status(409).json({ error: 'Falta conectar el número de WhatsApp' })
      return res.status(200).json(await enviar(body))
    }
    return res.status(400).json({ error: 'Acción desconocida' })
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return res.status(429).json({ error: 'La IA está saturada, probá en un minuto' })
    if (e instanceof Anthropic.APIError) return res.status(502).json({ error: `La IA respondió ${e.status}` })
    return res.status(e.status || 500).json({ error: e.message || 'Error' })
  }
}
