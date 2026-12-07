// Aviso en la compu cuando entra un pedido o se paga uno en la web: sonido + notificación del sistema.
// Pedido nuevo = tres notitas (sonarVenta). Pedido que pasa a venta (pagado) = "cash" de caja (sonarCaja).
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

/**
 * "Cash" de caja registradora: el clac del cajón + campanita metálica + monedas.
 * Suena cuando un pedido pasa a venta (queda pagado).
 */
export function sonarCaja() {
  const a = audio()
  if (!a) return
  const t0 = a.currentTime + 0.03
  const salida = a.createGain()
  salida.gain.value = 0.9
  salida.connect(a.destination)

  // Ruido blanco para el mecanismo y las monedas
  const ruido = a.createBuffer(1, Math.floor(a.sampleRate * 0.6), a.sampleRate)
  const d = ruido.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const golpe = (t, dur, frec, vol) => {
    const src = a.createBufferSource()
    src.buffer = ruido
    const f = a.createBiquadFilter()
    f.type = 'bandpass'
    f.frequency.value = frec
    f.Q.value = 1.2
    const g = a.createGain()
    g.gain.setValueAtTime(vol, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    src.connect(f).connect(g).connect(salida)
    src.start(t)
    src.stop(t + dur + 0.02)
  }
  const tono = (t, frec, dur, vol, tipo = 'sine') => {
    const o = a.createOscillator()
    const g = a.createGain()
    o.type = tipo
    o.frequency.value = frec
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    o.connect(g).connect(salida)
    o.start(t)
    o.stop(t + dur + 0.02)
  }

  // "Cha": teclas + cajón que se abre (dos golpes secos)
  golpe(t0, 0.05, 2500, 0.6)
  tono(t0, 180, 0.06, 0.35, 'square')
  golpe(t0 + 0.07, 0.09, 1400, 0.7)
  tono(t0 + 0.07, 120, 0.1, 0.4, 'square')

  // "Ching": campanita con parciales inarmónicos, como el timbre de la caja
  const tc = t0 + 0.16
  const base = 2350
  const parciales = [
    [1, 0.32, 1.4],
    [2.0, 0.12, 1.0],
    [2.76, 0.16, 0.8],
    [5.4, 0.07, 0.45],
  ]
  for (const [r, vol, dur] of parciales) tono(tc, base * r, dur, vol)
  // segundo golpe de la campanita, más suave, para el "ching-ing"
  for (const [r, vol, dur] of parciales) tono(tc + 0.11, base * r * 1.003, dur, vol * 0.55)

  // Monedas que caen en el cajón
  for (let i = 0; i < 7; i++) {
    const t = tc + 0.05 + i * 0.045 + Math.random() * 0.03
    tono(t, 4200 + Math.random() * 2600, 0.12, 0.06 + Math.random() * 0.05)
    golpe(t, 0.03, 6000, 0.12)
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
