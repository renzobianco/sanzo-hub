// Comprobación de una sola vez (2026-12-17), antes de cerrar la base: ¿la clave secreta cargada en Vercel sirve?
// Responde solo sí o no; nunca la clave ni datos.
export default async function handler(req, res) {
  const clave = (process.env.SUPABASE_SECRET_KEY || '').trim()
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '')
  let funciona = false
  if (clave.startsWith('sb_secret_') && url) {
    const r = await fetch(`${url}/rest/v1/sanzo_products?select=id&limit=1`, { headers: { apikey: clave }, cache: 'no-store' }).catch(() => null)
    funciona = !!r?.ok
  }
  res.setHeader('Cache-Control', 'no-store')
  res.status(200).json({ cargada: !!clave, funciona })
}
