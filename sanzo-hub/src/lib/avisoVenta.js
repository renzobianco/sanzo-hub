// Aviso en la compu cuando entra un pedido o se paga uno en la web: sonido + notificación del sistema.
// Sirve cuando el Búnker está abierto en alguna pestaña y el celu no está cerca.
// Se prende/apaga en cada dispositivo (localStorage 'sanzo-aviso-ventas', por defecto prendido).

const CLAVE = 'sanzo-aviso-ventas'

export function avisoPrendido() {
  try {
    return localStorage.getItem(CLAVE) !== 'no'
  } catch {
    return true
  }
}
export function prenderAviso(si) {
  try {
    localStorage.setItem(CLAVE, si ? 'si' : 'no')
  } catch {
    /* sin almacenamiento */
  }
}

let ctx = null
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  return ctx
}
// El navegador no deja sonar nada hasta que la persona toca la página: con el primer clic queda habilitado.
export function habilitarSonido() {
  const h = () => {
    audio()
    window.removeEventListener('pointerdown', h)
    window.removeEventListener('keydown', h)
  }
  window.addEventListener('pointerdown', h)
  window.addEventListener('keydown', h)
}

/** "Cha-ching": tres notas cortas que suben. `fuerte` = pago aprobado (suena dos veces). */
export function sonarVenta(fuerte = false) {
  const a = audio()
  if (!a) return
  const notas = [880, 1175, 1568]
  const veces = fuerte ? 2 : 1
  let t = a.currentTime + 0.02
  for (let v = 0; v < veces; v++) {
    for (const f of notas) {
      const o = a.createOscillator()
      const g = a.createGain()
      o.type = 'triangle'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28)
      o.connect(g).connect(a.destination)
      o.start(t)
      o.stop(t + 0.3)
      t += 0.13
    }
    t += 0.25
  }
}

export async function pedirPermisoNotificaciones() {
  if (!('Notification' in window)) return 'no-soportado'
  if (Notification.permission === 'default') return Notification.requestPermission()
  return Notification.permission
}

export function notificar(titulo, texto) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const n = new Notification(titulo, { body: texto, tag: titulo + texto, icon: '/favicon.svg' })
      n.onclick = () => {
        window.focus()
        n.close()
      }
    }
  } catch {
    /* algunos navegadores no dejan crear notificaciones así */
  }
}
