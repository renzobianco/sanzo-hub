// Modo prueba del localhost (npm run dev): se ven los datos reales, pero NADA se guarda ni se manda.
// Todo pedido que escribe (POST, PATCH, PUT, DELETE: base, fotos, mails a clientes, Meta, Buffer, ML)
// devuelve "ok" sin salir de la compu. Los cambios quedan solo en la pantalla; con F5 vuelve todo a lo real.
// En el hub publicado esto no existe (import.meta.env.DEV es false en el build).
// Para guardar de verdad desde el localhost: en la consola, localStorage.setItem('sanzo_guardar_real', '1') y F5.
const real = (() => {
  try {
    return localStorage.getItem('sanzo_guardar_real') === '1'
  } catch {
    return false
  }
})()

export const modoPrueba = import.meta.env.DEV && !real

if (modoPrueba) {
  const fetchReal = window.fetch.bind(window)
  window.fetch = (input, init = {}) => {
    const metodo = String(init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase()
    if (metodo === 'GET' || metodo === 'HEAD' || metodo === 'OPTIONS') return fetchReal(input, init)
    const url = typeof input === 'string' ? input : input.url || String(input)
    // Ingresar (contraseña y código) no cambia datos del negocio: tiene que salir.
    if (url.includes('/auth/v1/')) return fetchReal(input, init)
    console.info('[modo prueba] no se mandó:', metodo, url)
    return Promise.resolve(new Response('null', { status: 200, headers: { 'Content-Type': 'application/json' } }))
  }
  const cartel = () => {
    const d = document.createElement('div')
    d.textContent = '🧪 MODO PRUEBA · lo que toques no se guarda ni se manda · F5 vuelve a lo real'
    d.style.cssText = 'position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:99999;background:#7a3cc2;color:#fff;font:600 12.5px system-ui,sans-serif;padding:7px 14px;border-radius:99px;box-shadow:0 4px 14px rgb(0 0 0 / .25);pointer-events:none'
    document.body.appendChild(d)
  }
  if (document.body) cartel()
  else addEventListener('DOMContentLoaded', cartel)
}
