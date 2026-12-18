// Con la sesión iniciada, las consultas del Hub a sus funciones y a las de la web llevan la sesión: con la base cerrada,
// solo responden a un socio. Se importa en main.jsx antes de que nada pida datos.
import { supabase } from './supabase.js'
import { WEB } from './seguimiento.js'

if (supabase) {
  const fetchPrevio = window.fetch.bind(window)
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || ''
    if (!url.startsWith('/api/') && !url.startsWith(`${WEB}/api/`)) return fetchPrevio(input, init)
    const token = (await supabase.auth.getSession()).data.session?.access_token
    if (!token || url.endsWith('/api/verificar-transferencias')) return fetchPrevio(input, init)
    const headers = new Headers(init.headers || (input instanceof Request ? input.headers : undefined))
    headers.set('x-sanzo-sesion', token)
    return fetchPrevio(input, { ...init, headers })
  }
}
