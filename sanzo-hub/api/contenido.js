// La puerta de Claude al contenido (Santino, 2026-12-24): con el material que le pasan arma piezas y las deja en Contenido →
// «Para tu OK». Entra con la llave de Ajustes (header x-sanzo-contenido, ver src/lib/claveContenido.js).
// - GET                        las publicaciones de los últimos 60 días y las que vienen, con las correcciones pedidas.
// - GET  ?metricas=<marca>     cómo le fue a cada publicación en el Instagram de esa marca.
// - POST { accion: 'subir', nombre }  dónde subir un archivo: { subirA (PUT), url (la pública) }.
// - POST { accion: 'pieza', pieza }   deja una pieza para aprobar; con `id`, corrige una que todavía no tiene el OK.
// Desde acá no se puede dar el OK, ni programar, ni tocar algo aprobado: eso lo hace un socio en el búnker.
import crypto from 'node:crypto'
import { claveValida } from '../src/lib/claveContenido.js'
import { CONTENT_FORMATS, NETWORKS } from '../src/data/defaults.js'
import { nextContentSeq } from '../src/utils/calc.js'
import { readInstagram } from './meta.js'

const BUCKET = 'sanzo-content-media'
const MARCAS = ['madre', 'pets', 'grabados']
const SIN_OK = ['En revisión', 'En edición']
const EXTENSIONES = ['mp4', 'mov', 'jpg', 'jpeg', 'png', 'webp']

const env = (k) => String(process.env[k] || '').trim()
const base = () => env('VITE_SUPABASE_URL').replace(/\/+$/, '').replace(/\/rest\/v1$/, '')
async function supabase(path, { method = 'GET', body, prefer } = {}) {
  const key = env('SUPABASE_SECRET_KEY')
  const res = await fetch(`${base()}/${path}`, {
    method,
    headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', ...(prefer ? { prefer } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`)
  const t = await res.text()
  return t ? JSON.parse(t) : null
}

const publica = (ruta) => `${base()}/storage/v1/object/public/${BUCKET}/${ruta}`
const texto = (v, max) => String(v ?? '').trim().slice(0, max)

/** La pieza limpia, o el motivo por el que no se puede cargar. */
export function revisarPieza(p, urlBucket) {
  if (!p || typeof p !== 'object') return { error: 'Falta la pieza' }
  if (!MARCAS.includes(p.marca)) return { error: `marca tiene que ser ${MARCAS.join(', ')}` }
  if (!CONTENT_FORMATS.includes(p.format)) return { error: `format tiene que ser ${CONTENT_FORMATS.join(', ')}` }
  if (!texto(p.title, 2200)) return { error: 'Falta title (el texto que se publica)' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '') || Number.isNaN(Date.parse(p.date))) return { error: 'date va como AAAA-MM-DD' }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time || '')) return { error: 'time va como HH:MM' }
  const redes = Array.isArray(p.networks) && p.networks.length ? p.networks : ['instagram']
  if (!redes.every((r) => NETWORKS.some((n) => n.key === r))) return { error: `networks tiene que ser de ${NETWORKS.map((n) => n.key).join(', ')}` }
  const carrusel = p.format === 'Carrusel'
  const archivos = carrusel ? p.assetUrls : [p.assetUrl]
  if (!Array.isArray(archivos) || archivos.length < (carrusel ? 2 : 1) || archivos.length > 10) return { error: carrusel ? 'Un carrusel lleva de 2 a 10 archivos en assetUrls' : 'Falta assetUrl' }
  if (![...archivos, ...(p.thumbnailUrl ? [p.thumbnailUrl] : [])].every((u) => typeof u === 'string' && u.startsWith(urlBucket))) return { error: 'Los archivos se suben antes con accion "subir"' }
  return {
    pieza: {
      marca: p.marca,
      format: p.format,
      title: texto(p.title, 2200),
      hashtags: texto(p.hashtags, 500),
      date: p.date,
      time: p.time,
      networks: [...new Set(redes)],
      assetUrl: carrusel ? '' : archivos[0],
      assetUrls: carrusel ? archivos : [],
      thumbnailUrl: p.thumbnailUrl || '',
      reminder: p.reminder === true,
      porQue: texto(p.porQue, 600),
      material: texto(p.material, 300),
    },
  }
}

async function guardarPieza(p) {
  const { pieza, error } = revisarPieza(p, publica(''))
  if (error) return [400, { error }]
  const ahora = new Date().toISOString()
  if (p.id) {
    const id = encodeURIComponent(String(p.id))
    const [fila] = await supabase(`rest/v1/sanzo_content_posts?id=eq.${id}&select=payload`)
    if (!fila?.payload?.porClaude) return [404, { error: 'No hay una pieza tuya con ese id (puede que la hayan descartado)' }]
    const payload = { ...fila.payload, ...pieza, status: 'En revisión', correccion: '', updatedAt: ahora }
    // El filtro por estado va en la misma escritura: si justo le dieron el OK, no se pisa.
    const cambiadas = await supabase(`rest/v1/sanzo_content_posts?id=eq.${id}&payload->>status=in.(${SIN_OK.map((s) => encodeURIComponent(`"${s}"`)).join(',')})`, { method: 'PATCH', prefer: 'return=representation', body: { payload, updated_at: ahora } })
    if (!cambiadas?.length) return [409, { error: 'Esa pieza ya tiene el OK: no se puede cambiar desde acá' }]
    return [200, { id: p.id, seq: payload.seq }]
  }
  const seqs = await supabase('rest/v1/sanzo_content_posts?select=seq:payload->>seq')
  const id = crypto.randomUUID()
  const seq = nextContentSeq(seqs || [])
  await supabase('rest/v1/sanzo_content_posts', {
    method: 'POST',
    prefer: 'return=minimal',
    body: { id, payload: { id, seq, createdAt: ahora, responsible: 'santino', bufferPostIds: [], ...pieza, porClaude: true, status: 'En revisión' } },
  })
  return [201, { id, seq }]
}

async function lugarParaSubir(nombre) {
  const ext = String(nombre || '').split('.').pop().toLowerCase()
  if (!EXTENSIONES.includes(ext)) return [400, { error: `El archivo tiene que ser ${EXTENSIONES.join(', ')}` }]
  const ruta = `claude/${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`
  const r = await supabase(`storage/v1/object/upload/sign/${BUCKET}/${ruta}`, { method: 'POST', body: {} })
  return [200, { subirA: `${base()}/storage/v1${r.url}`, url: publica(ruta) }]
}

const CAMPOS = ['id', 'seq', 'marca', 'status', 'format', 'title', 'hashtags', 'date', 'time', 'networks', 'pillar', 'assetUrl', 'assetUrls', 'porClaude', 'porQue', 'material', 'correccion']
async function publicaciones() {
  const desde = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10)
  const filas = await supabase(`rest/v1/sanzo_content_posts?payload->>date=gte.${desde}&select=id,payload`)
  return (filas || []).map((f) => Object.fromEntries(CAMPOS.map((c) => [c, { marca: 'pets', ...f.payload, id: f.id }[c]])))
}

export default async function handler(req, res) {
  const send = (status, body) => {
    res.statusCode = status
    res.setHeader('content-type', 'application/json')
    res.setHeader('cache-control', 'no-store')
    res.end(JSON.stringify(body))
  }
  if (!(await claveValida(req.headers['x-sanzo-contenido']))) return send(401, { error: 'Llave inválida' })
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams
      const marca = q.get('metricas')
      if (marca === null) return send(200, { publicaciones: await publicaciones() })
      if (!MARCAS.includes(marca)) return send(400, { error: `metricas tiene que ser ${MARCAS.join(', ')}` })
      q.set('marca', marca)
      return send(200, await readInstagram(q))
    }
    if (req.method !== 'POST') return send(405, { error: 'Método no permitido' })
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {}
    if (body.accion === 'subir') return send(...(await lugarParaSubir(body.nombre)))
    if (body.accion === 'pieza') return send(...(await guardarPieza(body.pieza)))
    return send(400, { error: 'accion tiene que ser subir o pieza' })
  } catch (e) {
    console.error('contenido:', e.message)
    return send(e.code === 'cuenta_sin_conectar' ? 404 : 502, { error: e.message, code: e.code || 'error' })
  }
}
