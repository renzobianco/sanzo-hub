// La llave con la que Claude carga piezas en «Para tu OK» y lee las métricas (api/contenido.js). Se crea en Ajustes: en la base
// queda solo su huella (settings.contenidoClave), así que con un backup no se puede entrar. La usan el búnker, middleware.js y
// api/contenido.js.
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

export const huella = async (clave) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(clave)))
export const nuevaClave = () => hex(crypto.getRandomValues(new Uint8Array(32)))

/** En el servidor: ¿esta llave es la que está vigente? */
export async function claveValida(clave, env = process.env) {
  if (!/^[0-9a-f]{64}$/.test(clave || '')) return false
  const url = String(env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '')
  const secreta = String(env.SUPABASE_SECRET_KEY || '').trim()
  if (!secreta) return false
  const r = await fetch(`${url}/rest/v1/sanzo_state?id=eq.settings&select=huella:payload->>contenidoClave`, { headers: { apikey: secreta, Authorization: `Bearer ${secreta}` }, cache: 'no-store' }).catch(() => null)
  const vigente = r?.ok ? (await r.json())[0]?.huella : null
  return !!vigente && vigente === (await huella(clave))
}
