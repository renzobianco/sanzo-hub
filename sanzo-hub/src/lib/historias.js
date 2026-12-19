// Dibuja una historia de Instagram (1080x1920) con el estilo de Sanzo, en un <canvas>, sin servidor.
// Dos plantillas, copiadas de las historias que ya subieron (dic 2026):
//  - "cliente": foto/video real a pantalla completa, título blanco grueso centrado, rayita fina, subtítulo chico.
//  - "producto": nombre en mayúsculas finas muy espaciadas, línea con puntito, frase chica espaciada.

export const ANCHO = 1080
export const ALTO = 1920
const LOGO_URL = '/historias/logo-blanco.png'

let logoPromesa = null
export function cargarLogo() {
  if (!logoPromesa) {
    logoPromesa = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = LOGO_URL
    })
  }
  return logoPromesa
}

// Espera a que estén las letras Jost (si no, el canvas dibuja con otra fuente).
export async function cargarFuentes() {
  if (!document.fonts) return
  try {
    await Promise.all([
      document.fonts.load('600 80px Jost, Inter, sans-serif'),
      document.fonts.load('400 40px Jost, Inter, sans-serif'),
      document.fonts.load('300 80px Jost, Inter, sans-serif'),
    ])
  } catch {
    /* si falla, sigue con la fuente que haya */
  }
}

const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3)

// Recorte tipo "cover" con zoom y un leve paneo.
function dibujarFondo(ctx, media, zoom, foco) {
  const mw = media.videoWidth || media.naturalWidth || media.width
  const mh = media.videoHeight || media.naturalHeight || media.height
  if (!mw || !mh) return
  const escala = Math.max(ANCHO / mw, ALTO / mh) * zoom
  const w = mw * escala
  const h = mh * escala
  const x = (ANCHO - w) * foco.x
  const y = (ALTO - h) * foco.y
  ctx.drawImage(media, x, y, w, h)
}

// Texto partido en renglones que entran en el ancho.
function partir(ctx, texto, maxAncho) {
  const palabras = String(texto || '').split(/\s+/).filter(Boolean)
  const lineas = []
  let actual = ''
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p
    if (ctx.measureText(prueba).width > maxAncho && actual) {
      lineas.push(actual)
      actual = p
    } else actual = prueba
  }
  if (actual) lineas.push(actual)
  return lineas
}

// Letra por letra, para el espaciado ancho de la plantilla "producto" (anda en todos los navegadores).
function textoEspaciado(ctx, texto, xCentro, y, espacio) {
  const chars = [...texto]
  const anchos = chars.map((c) => ctx.measureText(c).width)
  const total = anchos.reduce((a, b) => a + b, 0) + espacio * (chars.length - 1)
  let x = xCentro - total / 2
  ctx.textAlign = 'left'
  chars.forEach((c, i) => {
    ctx.fillText(c, x, y)
    x += anchos[i] + espacio
  })
  ctx.textAlign = 'center'
}

/**
 * Dibuja un cuadro.
 * @param t segundos desde el inicio (0 en la foto quieta)
 * @param dur duración total (para el zoom)
 */
export function dibujarHistoria(ctx, { media, logo, plantilla, titulo, subtitulo, posicion, zoom, calido, t = 0, dur = 6, animarTexto = true }) {
  ctx.save()
  ctx.fillStyle = '#1a1410'
  ctx.fillRect(0, 0, ANCHO, ALTO)

  // Fondo con zoom lento (1 → 1.08) y filtro cálido suave.
  const z = zoom ? 1 + 0.08 * Math.min(1, t / Math.max(dur, 0.1)) : 1
  if (calido) ctx.filter = 'saturate(1.06) contrast(1.03) brightness(1.02) sepia(0.08)'
  if (media) dibujarFondo(ctx, media, z, { x: 0.5, y: 0.5 })
  ctx.filter = 'none'
  if (calido) {
    ctx.fillStyle = 'rgba(255, 196, 140, 0.06)'
    ctx.fillRect(0, 0, ANCHO, ALTO)
  }

  const arriba = posicion !== 'abajo'

  // Degradado detrás del texto para que siempre se lea.
  const g = arriba ? ctx.createLinearGradient(0, 0, 0, 820) : ctx.createLinearGradient(0, ALTO, 0, ALTO - 820)
  g.addColorStop(0, 'rgba(20, 14, 10, 0.55)')
  g.addColorStop(1, 'rgba(20, 14, 10, 0)')
  ctx.fillStyle = g
  if (arriba) ctx.fillRect(0, 0, ANCHO, 820)
  else ctx.fillRect(0, ALTO - 820, ANCHO, 820)
  // Un poco arriba siempre, para el logo.
  if (!arriba) {
    const g2 = ctx.createLinearGradient(0, 0, 0, 380)
    g2.addColorStop(0, 'rgba(20, 14, 10, 0.35)')
    g2.addColorStop(1, 'rgba(20, 14, 10, 0)')
    ctx.fillStyle = g2
    ctx.fillRect(0, 0, ANCHO, 380)
  }

  // Logo blanco arriba al centro, como en las historias publicadas.
  if (logo) {
    const lw = 300
    const lh = (logo.height / logo.width) * lw
    ctx.globalAlpha = 0.92
    ctx.drawImage(logo, (ANCHO - lw) / 2, 150, lw, lh)
    ctx.globalAlpha = 1
  }

  // Entrada del texto: aparece y sube un poco en el primer medio segundo.
  const a = animarTexto ? easeOut((t - 0.15) / 0.6) : 1
  const sube = (1 - a) * 28
  ctx.globalAlpha = a
  ctx.fillStyle = '#ffffff'
  ctx.strokeStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = 18

  if (plantilla === 'producto') {
    const tit = String(titulo || '').toUpperCase()
    ctx.font = '300 96px Jost, Inter, sans-serif'
    const sub = String(subtitulo || '').toUpperCase()
    // Bloque: título, línea con puntito, subtítulo.
    const altoBloque = 96 + 60 + 40
    const y0 = (arriba ? 430 : ALTO - 330 - altoBloque) + sube
    let esp = 34
    while (esp > 8 && ctx.measureText(tit).width + esp * tit.length > ANCHO - 140) esp -= 2
    textoEspaciado(ctx, tit, ANCHO / 2, y0 + 80, esp)
    // línea · línea
    ctx.shadowBlur = 0
    ctx.lineWidth = 2
    ctx.globalAlpha = a * 0.85
    ctx.beginPath()
    ctx.moveTo(ANCHO / 2 - 150, y0 + 135)
    ctx.lineTo(ANCHO / 2 - 18, y0 + 135)
    ctx.moveTo(ANCHO / 2 + 18, y0 + 135)
    ctx.lineTo(ANCHO / 2 + 150, y0 + 135)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(ANCHO / 2, y0 + 135, 4, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = a
    ctx.shadowBlur = 14
    ctx.font = '400 30px Jost, Inter, sans-serif'
    let esp2 = 8
    while (esp2 > 2 && ctx.measureText(sub).width + esp2 * sub.length > ANCHO - 120) esp2 -= 1
    textoEspaciado(ctx, sub, ANCHO / 2, y0 + 200, esp2)
  } else {
    ctx.font = '600 82px Jost, Inter, sans-serif'
    const lineas = partir(ctx, titulo, ANCHO - 130).slice(0, 3)
    const altoLinea = 98
    ctx.font = '400 38px Jost, Inter, sans-serif'
    const lineasSub = partir(ctx, subtitulo, ANCHO - 220).slice(0, 2)
    const altoBloque = lineas.length * altoLinea + 50 + lineasSub.length * 52
    const y0 = (arriba ? 400 : ALTO - 340 - altoBloque) + sube
    ctx.font = '600 82px Jost, Inter, sans-serif'
    lineas.forEach((l, i) => ctx.fillText(l, ANCHO / 2, y0 + 80 + i * altoLinea))
    const yRaya = y0 + lineas.length * altoLinea + 22
    ctx.shadowBlur = 0
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(ANCHO / 2 - 70, yRaya)
    ctx.lineTo(ANCHO / 2 + 70, yRaya)
    ctx.stroke()
    ctx.shadowBlur = 14
    ctx.font = '400 38px Jost, Inter, sans-serif'
    lineasSub.forEach((l, i) => ctx.fillText(l, ANCHO / 2, yRaya + 64 + i * 52))
  }
  ctx.restore()
}

// Elige el formato de video que el navegador sabe grabar. MP4 primero (lo toma IG en cualquier celu).
export function formatoVideo() {
  if (typeof MediaRecorder === 'undefined') return null
  const opciones = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
  return opciones.find((m) => MediaRecorder.isTypeSupported?.(m)) || null
}

// Graba la historia en tiempo real desde el canvas. Devuelve un Blob.
export async function grabarVideo({ canvas, draw, dur, video, onProgreso }) {
  const mime = formatoVideo()
  if (!mime) throw new Error('Este navegador no puede grabar video. Probá con Chrome o Safari actualizados.')
  const stream = canvas.captureStream(30)
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10_000_000 })
  const partes = []
  rec.ondataavailable = (e) => e.data.size && partes.push(e.data)
  const listo = new Promise((resolve) => (rec.onstop = resolve))
  if (video) {
    video.currentTime = 0
    await video.play().catch(() => {})
  }
  rec.start(250)
  const inicio = performance.now()
  await new Promise((resolve) => {
    const paso = () => {
      const t = (performance.now() - inicio) / 1000
      draw(t)
      onProgreso?.(Math.min(1, t / dur))
      if (t >= dur) return resolve()
      requestAnimationFrame(paso)
    }
    paso()
  })
  rec.stop()
  if (video) video.pause()
  await listo
  return new Blob(partes, { type: mime.split(';')[0] })
}
