// Las funciones del búnker (/api) con la base cerrada solo responden a un socio con la sesión iniciada. Con la base abierta
// (antes de supabase/migrations/008_cerrar_base.sql) dejan pasar, como siempre. La pantalla de ingreso es
// src/components/Ingreso.jsx.
import { next } from '@vercel/functions'
import { claveValida } from './src/lib/claveContenido.js'

export const config = { runtime: 'nodejs', matcher: '/api/:path*' }

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const igual = (a, b) => a.length === b.length && [...a].reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0

/** ¿Con esta sesión (o sin ninguna) la base deja ver datos? */
async function ve(env, token) {
  const url = String(env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '')
  const anon = String(env.VITE_SUPABASE_ANON_KEY || '').trim()
  const r = await fetch(`${url}/rest/v1/sanzo_products?select=id&limit=1`, { headers: { apikey: anon, Authorization: `Bearer ${token || anon}` }, cache: 'no-store' }).catch(() => null)
  return !!r?.ok && (await r.json()).length > 0
}

/** Lo que manda Meta a /api/whatsapp: la verificación del webhook, o un mensaje firmado con el secreto de la app. */
async function esDeMeta(request, url, env) {
  if (url.pathname !== '/api/whatsapp') return false
  if (request.method === 'GET') return url.searchParams.has('hub.mode')
  const firma = request.headers.get('x-hub-signature-256')
  if (!firma || !env.WHATSAPP_APP_SECRET) return false
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.WHATSAPP_APP_SECRET.trim()), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return igual(firma, 'sha256=' + hex(await crypto.subtle.sign('HMAC', k, await request.clone().arrayBuffer())))
}

export default async function middleware(request, _ctx, env = process.env) {
  const url = new URL(request.url)
  if (await esDeMeta(request, url, env)) return next()
  if (url.pathname === '/api/whatsapp' && request.method === 'POST' && request.headers.has('x-hub-signature-256')) console.error('whatsapp: la firma de Meta no coincide con WHATSAPP_APP_SECRET', { secreto: !!env.WHATSAPP_APP_SECRET })
  // Claude, con la llave de Ajustes: solo a su puerta (api/contenido.js).
  if (url.pathname === '/api/contenido' && (await claveValida(request.headers.get('x-sanzo-contenido'), env))) return next()
  const token = request.headers.get('x-sanzo-sesion')
  if ((token && (await ve(env, token))) || (await ve(env))) return next()
  return Response.json({ error: 'sin_sesion' }, { status: 401 })
}
