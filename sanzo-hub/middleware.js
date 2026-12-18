// Ingreso al búnker: nombre + contraseña + código de Google Authenticator. Se entra una vez por navegador y queda abierto
// (la cookie dura 400 días, lo máximo que permiten, y se renueva en cada visita).
//
// Se prende cargando en Vercel (proyecto sanzo-hub): HUB_SECRETO y un HUB_ACCESO_<NOMBRE> por persona (se arman con
// scripts/crear-acceso.html). Sin esas variables deja pasar todo, para no dejar a nadie afuera al publicar.
// Protege la página y /api. NO protege la base de datos: eso se arregla en Supabase.
import { next } from '@vercel/functions'

export const config = { runtime: 'nodejs', matcher: '/((?!favicon.svg).*)' }

const COOKIE = 'bunker'
const DIAS = 400
const texto = new TextEncoder()
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const igual = (a, b) => a.length === b.length && [...a].reduce((d, c, i) => d | (c.charCodeAt(0) ^ b.charCodeAt(i)), 0) === 0
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms))

async function hmac(clave, datos, algo = 'SHA-256') {
  const k = await crypto.subtle.importKey('raw', typeof clave === 'string' ? texto.encode(clave) : clave, { name: 'HMAC', hash: algo }, false, ['sign'])
  return crypto.subtle.sign('HMAC', k, typeof datos === 'string' ? texto.encode(datos) : datos)
}

/** HUB_ACCESO_SANTINO="sal:hash:secreto" → { santino: { sal, hash, totp } } */
function accesos(env) {
  const out = {}
  for (const [k, v] of Object.entries(env)) {
    const m = k.match(/^HUB_ACCESO_(\w+)$/)
    const [sal, hash, totp] = String(v || '').trim().split(':')
    if (m && sal && hash && totp) out[m[1].toLowerCase()] = { sal, hash, totp }
  }
  return out
}

export async function hashClave(clave, sal) {
  const k = await crypto.subtle.importKey('raw', texto.encode(clave), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: texto.encode(sal), iterations: 210000 }, k, 256))
}

function base32(s) {
  let bits = ''
  for (const c of s.toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')
  return new Uint8Array((bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)))
}

/** Código de 6 dígitos de Google Authenticator para el tramo de 30 s `paso`. */
export async function codigoTotp(secreto, paso) {
  const contador = new Uint8Array(8)
  new DataView(contador.buffer).setUint32(4, paso)
  const h = new Uint8Array(await hmac(base32(secreto), contador, 'SHA-1'))
  const i = h[h.length - 1] & 15
  const n = ((h[i] & 127) << 24) | (h[i + 1] << 16) | (h[i + 2] << 8) | h[i + 3]
  return String(n % 1e6).padStart(6, '0')
}

// La firma incluye el hash de la contraseña: cambiando o borrando la variable se cierran las sesiones de esa persona.
const firmar = async (env, nombre, vence, a) => hex(await hmac(env.HUB_SECRETO, `${nombre}|${vence}|${a.hash}|${a.totp}`))
const cookie = (valor, seg) => `${COOKIE}=${valor}; Path=/; Max-Age=${seg}; HttpOnly; Secure; SameSite=Lax`

async function sesionNueva(env, nombre, a) {
  const vence = Date.now() + DIAS * 864e5
  return cookie(`${nombre}.${vence}.${await firmar(env, nombre, vence, a)}`, DIAS * 86400)
}

async function quien(request, env, lista) {
  const v = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`))?.[1]
  const [nombre, vence, firma] = (v || '').split('.')
  if (!lista[nombre] || !(Number(vence) > Date.now())) return null
  return igual(firma || '', await firmar(env, nombre, vence, lista[nombre])) ? nombre : null
}

/** Lo que manda Meta a /api/whatsapp: la verificación del webhook, o un mensaje firmado con el secreto de la app. */
async function esDeMeta(request, url, env) {
  if (url.pathname !== '/api/whatsapp') return false
  if (request.method === 'GET') return url.searchParams.has('hub.mode')
  const firma = request.headers.get('x-hub-signature-256')
  if (!firma || !env.WHATSAPP_APP_SECRET) return false
  return igual(firma, 'sha256=' + hex(await hmac(env.WHATSAPP_APP_SECRET.trim(), await request.clone().arrayBuffer())))
}

function pantalla(error = '') {
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sanzo · Ingresar</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4ede2;color:#251d16;font-family:system-ui,sans-serif}
form{width:min(320px,86vw);display:grid;gap:12px}h1{font-weight:300;letter-spacing:.2em;text-transform:uppercase;text-align:center}
label{display:grid;gap:4px;font-size:13px}input,button{font:inherit;font-size:16px;padding:11px 12px;border:1px solid #c9b79c;border-radius:8px}
button{background:#251d16;color:#f4ede2;cursor:pointer}p{margin:0;color:#a4361f;text-align:center;font-size:14px}</style>
<form method="post" action="/ingresar"><h1>Sanzo</h1>${error ? `<p>${error}</p>` : ''}
<label>Nombre<input name="nombre" autocomplete="username" required></label>
<label>Contraseña<input name="clave" type="password" autocomplete="current-password" required></label>
<label>Código de Google Authenticator<input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]*" required></label>
<button>Entrar</button></form></html>`
  return new Response(html, { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })
}

const ir = (a, galleta) => new Response(null, { status: 303, headers: { Location: a, ...(galleta ? { 'Set-Cookie': galleta } : {}), 'Cache-Control': 'no-store' } })

export default async function middleware(request, _ctx, env = process.env) {
  const lista = accesos(env)
  if (!env.HUB_SECRETO || !Object.keys(lista).length) return next()
  const url = new URL(request.url)

  if (url.pathname === '/ingresar' && request.method === 'POST') {
    const f = await request.formData()
    const nombre = String(f.get('nombre') || '').trim().toLowerCase()
    const a = Object.hasOwn(lista, nombre) ? lista[nombre] : null
    // Se calcula igual aunque el nombre no exista, para no revelar cuáles hay.
    const hash = await hashClave(String(f.get('clave') || ''), a?.sal || 'nadie')
    const codigo = String(f.get('codigo') || '').replace(/\D/g, '')
    const paso = Math.floor(Date.now() / 30000)
    let codigoOk = false
    if (a) for (const p of [paso - 1, paso, paso + 1]) codigoOk = igual(codigo, await codigoTotp(a.totp, p)) || codigoOk
    if (a && codigoOk && igual(hash, a.hash)) return ir('/', await sesionNueva(env, nombre, a))
    await espera(1500) // frena los intentos a repetición
    return pantalla('Alguno de los datos no coincide.')
  }
  if (url.pathname === '/salir') return ir('/', cookie('', 0))
  if (await esDeMeta(request, url, env)) return next()

  const nombre = await quien(request, env, lista)
  if (nombre) {
    // Al abrir la página se renueva la cookie: usándolo no vence nunca.
    const pagina = (request.headers.get('accept') || '').includes('text/html')
    return pagina ? next({ headers: { 'Set-Cookie': await sesionNueva(env, nombre, lista[nombre]) } }) : next()
  }
  if (url.pathname.startsWith('/api/')) return Response.json({ error: 'sin_sesion' }, { status: 401 })
  return pantalla()
}
