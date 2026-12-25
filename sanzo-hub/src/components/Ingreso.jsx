// Ingreso al búnker: mail + contraseña + código de Google Authenticator (verificación en dos pasos de Supabase). Se entra
// una vez por navegador y la sesión queda guardada. Mientras la base siga abierta no se pide nada; para prepararlo antes,
// se entra a /?ingresar. Con la base cerrada (supabase/migrations/008_cerrar_base.sql) es obligatorio.
import { useCallback, useEffect, useState } from 'react'
import { supabase, PRODUCTS_TABLE } from '../lib/supabase.js'

const CERRADA = 'sanzo_base_cerrada'
const marcar = (v) => {
  try {
    if (v) localStorage.setItem(CERRADA, '1')
    else localStorage.removeItem(CERRADA)
  } catch {
    /* sin almacenamiento: se vuelve a preguntar la próxima */
  }
}
const yaEstabaCerrada = () => {
  try {
    return localStorage.getItem(CERRADA) === '1'
  } catch {
    return false
  }
}
/** true: se ven datos · false: la base no deja ver nada · null: no se pudo preguntar (sin conexión). */
async function seVenDatos() {
  const { data, error } = await supabase.from(PRODUCTS_TABLE).select('id').limit(1)
  return error ? null : data.length > 0
}

/** En qué paso está quien abre el búnker. */
async function paso(preparando) {
  const { data: s } = await supabase.auth.getSession()
  if (!s.session) {
    const ve = await seVenDatos()
    if (ve !== null) marcar(!ve)
    if (preparando) return 'clave'
    return ve === false || (ve === null && yaEstabaCerrada()) ? 'clave' : 'adentro'
  }
  const { data: nivel, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error) throw error
  if (nivel.currentLevel !== 'aal2') return nivel.nextLevel === 'aal2' ? 'codigo' : 'alta'
  if (preparando) return 'listo'
  // Con la sesión completa y sin ver datos, ese usuario no está anotado como socio: no se abre el búnker vacío.
  return (await seVenDatos()) === false ? 'sin-permiso' : 'adentro'
}

// El QR llega como SVG sin codificar dentro del link: un «#» (un color) lo cortaba y no se veía.
const imagenSvg = (u) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(u.replace(/^data:image\/svg\+xml;[^,]*,/, ''))}`

export default function Ingreso({ children }) {
  const preparando = new URLSearchParams(window.location.search).has('ingresar')
  const [estado, setEstado] = useState(supabase ? 'cargando' : 'adentro')
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [alta, setAlta] = useState(null)
  const [factor, setFactor] = useState('')

  const revisar = useCallback(async () => {
    try {
      const p = await paso(preparando)
      if (p === 'codigo') {
        const { data, error: e } = await supabase.auth.mfa.listFactors()
        if (e) throw e
        setFactor(data.totp[0].id)
      }
      if (p === 'alta') {
        // Un alta a medias (cerró la página antes de poner el código) se borra y se hace de nuevo.
        const { data, error: e } = await supabase.auth.mfa.listFactors()
        if (e) throw e
        for (const f of data.all.filter((x) => x.status !== 'verified')) await supabase.auth.mfa.unenroll({ factorId: f.id })
        const nuevo = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `Sanzo búnker ${Date.now()}` })
        if (nuevo.error) throw nuevo.error
        setAlta(nuevo.data.totp)
        setFactor(nuevo.data.id)
      }
      setEstado(p)
    } catch (e) {
      setError(`No se pudo comprobar el ingreso: ${e.message}`)
      setEstado('clave')
    }
  }, [preparando])

  useEffect(() => {
    if (!supabase) return
    revisar()
  }, [revisar])

  const enviar = async (ev) => {
    ev.preventDefault()
    const f = new FormData(ev.currentTarget)
    setOcupado(true)
    setError('')
    const r =
      estado === 'clave'
        ? await supabase.auth.signInWithPassword({ email: String(f.get('mail')).trim(), password: String(f.get('clave')) })
        : await supabase.auth.mfa.challengeAndVerify({ factorId: factor, code: String(f.get('codigo')).replace(/\D/g, '') })
    if (r.error) setError(estado === 'clave' ? 'El mail o la contraseña no coinciden.' : 'Ese código no sirve. Probá con el que muestra ahora la app.')
    else await revisar()
    setOcupado(false)
  }
  const salir = async () => {
    await supabase.auth.signOut({ scope: 'local' })
    window.location.href = preparando ? '/?ingresar' : '/'
  }

  if (estado === 'adentro') return children
  const caja = { minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20 }
  const form = { width: 'min(320px, 100%)', display: 'grid', gap: 12, textAlign: 'center' }
  const campo = { font: 'inherit', fontSize: 16, padding: '11px 12px', borderRadius: 8, border: '1px solid #c9b79c' }
  if (estado === 'cargando') return <div style={caja}>Cargando…</div>
  return (
    <div style={caja}>
      <form style={form} onSubmit={enviar} key={estado}>
        <h1 style={{ fontWeight: 300, letterSpacing: '.2em', textTransform: 'uppercase' }}>El Búnker</h1>
        {estado === 'clave' && (
          <>
            <input style={campo} name="mail" type="email" placeholder="Mail" autoComplete="username" required />
            <input style={campo} name="clave" type="password" placeholder="Contraseña" autoComplete="current-password" required />
          </>
        )}
        {estado === 'alta' && alta && (
          <>
            <p>En Google Authenticator tocá <b>+</b> → <b>Escanear un código QR</b> y apuntá acá:</p>
            <img src={imagenSvg(alta.qr_code)} alt="Código QR para Google Authenticator" style={{ width: 200, height: 200, margin: '0 auto', background: '#fff' }} />
            <p style={{ fontSize: 12, wordBreak: 'break-all' }}>Si estás en el celu, elegí «Ingresar clave de configuración» y pegá: <b style={{ userSelect: 'all' }}>{alta.secret}</b></p>
          </>
        )}
        {(estado === 'codigo' || estado === 'alta') && (
          <input style={campo} name="codigo" inputMode="numeric" autoComplete="one-time-code" placeholder="Código de 6 números" required autoFocus />
        )}
        {estado === 'listo' && <p>✓ Listo: tu ingreso quedó preparado en este dispositivo.</p>}
        {estado === 'sin-permiso' && <p>Este usuario todavía no está habilitado para ver el búnker.</p>}
        {error && <p role="alert" style={{ color: '#a4361f' }}>{error}</p>}
        {estado === 'listo' && <a className="btn btn-primary" href="/">Ir al búnker</a>}
        {['clave', 'codigo', 'alta'].includes(estado) && <button className="btn btn-primary" disabled={ocupado}>{ocupado ? 'Un segundo…' : 'Entrar'}</button>}
        {estado !== 'clave' && <button type="button" className="btn" onClick={salir}>Cerrar sesión</button>}
      </form>
    </div>
  )
}
