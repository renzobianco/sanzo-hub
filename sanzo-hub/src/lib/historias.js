// Dibuja una historia de Instagram (1080x1920) con el estilo de Sanzo, en un <canvas>, sin servidor.
// Estilos sacados de las historias que ya subieron (dic 2026) + variantes para que no salgan todas iguales.

export const ANCHO = 1080
export const ALTO = 1920
const F = 'Jost, Inter, sans-serif'
const BLANCO = '#ffffff'
const CREMA = '#F2E8DC'
const MARRON = '#4C3222'
const CARAMELO = '#956037'

// ---------- opciones que se eligen en el editor ----------
export const ESTILOS = [
  { value: 'clasico', label: 'Clásico', posicion: true },
  { value: 'editorial', label: 'Editorial', posicion: true },
  { value: 'etiqueta', label: 'Tarjeta', posicion: true },
  { value: 'marco', label: 'Marco', posicion: false },
  { value: 'titular', label: 'Titular', posicion: true },
  { value: 'mitad', label: 'Mitad', posicion: false },
  { value: 'cinta', label: 'Cinta', posicion: true },
  { value: 'minimal', label: 'Minimal', posicion: true },
]
export const MOVIMIENTOS = [
  { value: 'zoomin', label: 'Zoom que entra' },
  { value: 'zoomout', label: 'Zoom que sale' },
  { value: 'panizq', label: 'Paneo →' },
  { value: 'panarr', label: 'Paneo ↓' },
  { value: 'quieto', label: 'Quieto' },
]
export const FILTROS = [
  { value: 'calido', label: 'Cálido' },
  { value: 'natural', label: 'Natural' },
  { value: 'suave', label: 'Suave' },
  { value: 'vivo', label: 'Vivo' },
  { value: 'byn', label: 'B&N' },
]
export const ANIM_TEXTO = [
  { value: 'sube', label: 'Sube' },
  { value: 'aparece', label: 'Aparece' },
  { value: 'letras', label: 'Letra por letra' },
  { value: 'ninguna', label: 'Fija' },
]

// Rectángulo donde va la foto en cada estilo (para poder arrastrarla y saber su tamaño).
export function rectoFoto(estilo) {
  if (estilo === 'marco') return { x: 80, y: 290, w: ANCHO - 160, h: 1130 }
  if (estilo === 'mitad') return { x: 0, y: 760, w: ANCHO, h: ALTO - 760 }
  return { x: 0, y: 0, w: ANCHO, h: ALTO }
}

// ---------- recursos ----------
const cacheImg = {}
function cargarImg(url) {
  if (!cacheImg[url]) {
    cacheImg[url] = new Promise((resolve) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => resolve(null)
      img.src = url
    })
  }
  return cacheImg[url]
}
export async function cargarLogos() {
  const [blanco, marron] = await Promise.all([cargarImg('/historias/logo-blanco.png'), cargarImg('/historias/logo-marron.png')])
  return { blanco, marron }
}
export async function cargarFuentes() {
  if (!document.fonts) return
  try {
    await Promise.all(['600 80px Jost', '500 40px Jost', '400 40px Jost', '300 80px Jost'].map((f) => document.fonts.load(f)))
  } catch {
    /* sigue con la fuente que haya */
  }
}

// ---------- ayudas de dibujo ----------
const clamp01 = (x) => Math.min(1, Math.max(0, x))
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3)
const easeInOut = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)

function filtroCss(filtro) {
  switch (filtro) {
    case 'calido': return 'saturate(1.06) contrast(1.03) brightness(1.02) sepia(0.08)'
    case 'suave': return 'contrast(0.9) brightness(1.06) saturate(0.88)'
    case 'vivo': return 'saturate(1.22) contrast(1.07)'
    case 'byn': return 'grayscale(1) sepia(0.14) contrast(1.06) brightness(1.03)'
    default: return 'none'
  }
}
function capaFiltro(ctx, filtro, x, y, w, h) {
  if (filtro === 'calido') { ctx.fillStyle = 'rgba(255, 196, 140, 0.06)'; ctx.fillRect(x, y, w, h) }
  if (filtro === 'suave') { ctx.fillStyle = 'rgba(242, 232, 220, 0.08)'; ctx.fillRect(x, y, w, h) }
}

// Foto/video recortado tipo "cover" dentro de un rectángulo, con el encuadre que eligieron y movimiento.
// encuadre: { fx, fy } de 0 a 1 (dónde se centra) y z (zoom propio, 1 a 3).
function dibujarMedia(ctx, media, rect, { mov, filtro, p, radio = 0, encuadre }) {
  const mw = media?.videoWidth || media?.naturalWidth || media?.width
  const mh = media?.videoHeight || media?.naturalHeight || media?.height
  if (!mw || !mh) return
  const e = easeInOut(clamp01(p))
  let fx = encuadre?.fx ?? 0.5
  let fy = encuadre?.fy ?? 0.5
  let z = encuadre?.z ?? 1
  if (mov === 'zoomin') z *= 1 + 0.1 * e
  if (mov === 'zoomout') z *= 1.1 - 0.1 * e
  if (mov === 'panizq') { z *= 1.12; fx = clamp01(fx - 0.2 + 0.4 * e) }
  if (mov === 'panarr') { z *= 1.12; fy = clamp01(fy - 0.2 + 0.4 * e) }
  const esc = Math.max(rect.w / mw, rect.h / mh) * z
  const w = mw * esc, h = mh * esc
  ctx.save()
  ctx.beginPath()
  if (radio) ctx.roundRect(rect.x, rect.y, rect.w, rect.h, radio)
  else ctx.rect(rect.x, rect.y, rect.w, rect.h)
  ctx.clip()
  ctx.filter = filtroCss(filtro)
  ctx.drawImage(media, rect.x + (rect.w - w) * fx, rect.y + (rect.h - h) * fy, w, h)
  ctx.filter = 'none'
  capaFiltro(ctx, filtro, rect.x, rect.y, rect.w, rect.h)
  ctx.restore()
}

// Cuánto sobra de foto (en px del lienzo) para arrastrar, según el encuadre actual.
export function sobrante(media, estilo, z = 1) {
  const r = rectoFoto(estilo)
  const mw = media?.videoWidth || media?.naturalWidth || media?.width
  const mh = media?.videoHeight || media?.naturalHeight || media?.height
  if (!mw || !mh) return { x: 0, y: 0 }
  const esc = Math.max(r.w / mw, r.h / mh) * z
  return { x: mw * esc - r.w, y: mh * esc - r.h }
}

function degradado(ctx, desdeArriba, alto, alpha) {
  const g = desdeArriba ? ctx.createLinearGradient(0, 0, 0, alto) : ctx.createLinearGradient(0, ALTO, 0, ALTO - alto)
  g.addColorStop(0, `rgba(20, 14, 10, ${alpha})`)
  g.addColorStop(1, 'rgba(20, 14, 10, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, desdeArriba ? 0 : ALTO - alto, ANCHO, alto)
}

function partir(ctx, texto, maxAncho, maxLineas = 3) {
  const palabras = String(texto || '').split(/\s+/).filter(Boolean)
  const lineas = []
  let actual = ''
  for (const p of palabras) {
    const prueba = actual ? `${actual} ${p}` : p
    if (ctx.measureText(prueba).width > maxAncho && actual) { lineas.push(actual); actual = p } else actual = prueba
  }
  if (actual) lineas.push(actual)
  return lineas.slice(0, maxLineas)
}

function recortar(texto, a, anim) {
  if (anim !== 'letras') return texto
  return texto.slice(0, Math.round(texto.length * clamp01(a)))
}

function textoEspaciado(ctx, texto, x, y, espacio) {
  const chars = [...texto]
  const anchos = chars.map((c) => ctx.measureText(c).width)
  const total = anchos.reduce((s, b) => s + b, 0) + espacio * Math.max(0, chars.length - 1)
  let cx = x - total / 2
  const prev = ctx.textAlign
  ctx.textAlign = 'left'
  chars.forEach((c, i) => { ctx.fillText(c, cx, y); cx += anchos[i] + espacio })
  ctx.textAlign = prev
}

function logo(ctx, o, color, y = 150, w = 300) {
  const img = color === 'marron' ? o.logos?.marron : o.logos?.blanco
  if (!img) return
  const h = (img.height / img.width) * w
  const d = o.desp?.logo || { x: 0, y: 0 }
  ctx.save()
  ctx.globalAlpha = 0.92
  ctx.drawImage(img, (ANCHO - w) / 2 + d.x, y + d.y, w, h)
  ctx.restore()
}

// Título + rayita + subtítulo.
function bloqueClasico(ctx, { titulo, subtitulo, x, y, ancho, color, tam = 82, anim, a, alinear = 'center' }) {
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.textAlign = alinear
  ctx.font = `600 ${tam}px ${F}`
  const lineas = partir(ctx, titulo, ancho, 3)
  const alto = tam * 1.2
  const tex = anim === 'letras'
  let restante = tex ? Math.round(lineas.join(' ').length * clamp01(a * 1.25)) : Infinity
  lineas.forEach((l, i) => {
    ctx.fillText(tex ? l.slice(0, Math.max(0, restante)) : l, x, y + tam + i * alto)
    restante -= l.length + 1
  })
  const yRaya = y + lineas.length * alto + tam * 0.28
  const prevShadow = ctx.shadowBlur
  const prevAlpha = ctx.globalAlpha
  ctx.shadowBlur = 0
  ctx.lineWidth = 3
  if (tex) ctx.globalAlpha = prevAlpha * clamp01((a * 1.25 - 0.6) / 0.4)
  const rx = alinear === 'left' ? x : x - 70
  ctx.beginPath(); ctx.moveTo(rx, yRaya); ctx.lineTo(rx + 140, yRaya); ctx.stroke()
  ctx.shadowBlur = prevShadow
  ctx.font = `400 ${Math.round(tam * 0.46)}px ${F}`
  partir(ctx, subtitulo, ancho, 2).forEach((l, i) => ctx.fillText(l, x, yRaya + tam * 0.78 + i * tam * 0.62))
  ctx.globalAlpha = prevAlpha
}

function sombra(ctx, on) {
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = on ? 18 : 0
}

// ---------- extras ----------
function stickerOferta(ctx, texto, a, y = 560) {
  const s = 0.6 + 0.4 * easeOut(a)
  ctx.save()
  ctx.globalAlpha = clamp01(a * 2)
  ctx.translate(ANCHO - 200, y)
  ctx.rotate(-0.18)
  ctx.scale(s, s)
  ctx.shadowColor = 'rgba(0,0,0,0.25)'
  ctx.shadowBlur = 20
  ctx.fillStyle = CARAMELO
  ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2); ctx.fill()
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'
  ctx.lineWidth = 3
  ctx.setLineDash([8, 8])
  ctx.beginPath(); ctx.arc(0, 0, 112, 0, Math.PI * 2); ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = BLANCO
  ctx.textAlign = 'center'
  ctx.font = `600 ${texto.length > 4 ? 56 : 84}px ${F}`
  ctx.fillText(texto, 0, texto.length > 4 ? 20 : 28)
  ctx.restore()
}

function pildora(ctx, texto, y, oscuro) {
  ctx.save()
  ctx.font = `500 34px ${F}`
  const w = ctx.measureText(texto).width + 70
  ctx.fillStyle = oscuro ? 'rgba(76, 50, 34, 0.92)' : 'rgba(255, 255, 255, 0.94)'
  ctx.beginPath(); ctx.roundRect((ANCHO - w) / 2, y, w, 76, 38); ctx.fill()
  ctx.fillStyle = oscuro ? BLANCO : MARRON
  ctx.textAlign = 'center'
  ctx.fillText(texto, ANCHO / 2, y + 50)
  ctx.restore()
}

// ---------- estilos ----------
const LIENZO = { x: 0, y: 0, w: ANCHO, h: ALTO }
const ESTILO = {
  clasico(ctx, o) {
    dibujarMedia(ctx, o.media, LIENZO, o)
    degradado(ctx, o.gradArriba, 820, 0.55)
    if (!o.gradArriba) degradado(ctx, true, 380, 0.35)
    if (o.conLogo) logo(ctx, o, 'blanco')
    o.texto(() => {
      sombra(ctx, true)
      bloqueClasico(ctx, { ...o, x: ANCHO / 2, y: o.arriba ? 400 : ALTO - 640, ancho: ANCHO - 130, color: BLANCO })
    })
  },

  editorial(ctx, o) {
    dibujarMedia(ctx, o.media, LIENZO, o)
    degradado(ctx, o.gradArriba, 760, 0.45)
    if (!o.gradArriba) degradado(ctx, true, 380, 0.3)
    if (o.conLogo) logo(ctx, o, 'blanco')
    o.texto(() => {
      sombra(ctx, true)
      ctx.fillStyle = BLANCO
      ctx.strokeStyle = BLANCO
      const full = String(o.titulo || '').toUpperCase()
      const y0 = o.arriba ? 430 : ALTO - 530
      let tamT = 96
      ctx.font = `300 ${tamT}px ${F}`
      let esp = 34
      while (esp > 6 && ctx.measureText(full).width + esp * full.length > ANCHO - 140) esp -= 2
      while (tamT > 50 && ctx.measureText(full).width + esp * full.length > ANCHO - 120) { tamT -= 6; ctx.font = `300 ${tamT}px ${F}` }
      textoEspaciado(ctx, recortar(full, o.a * 1.3, o.anim), ANCHO / 2, y0 + 80, esp)
      ctx.shadowBlur = 0
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(ANCHO / 2 - 150, y0 + 135); ctx.lineTo(ANCHO / 2 - 18, y0 + 135)
      ctx.moveTo(ANCHO / 2 + 18, y0 + 135); ctx.lineTo(ANCHO / 2 + 150, y0 + 135)
      ctx.stroke()
      ctx.beginPath(); ctx.arc(ANCHO / 2, y0 + 135, 4, 0, Math.PI * 2); ctx.fill()
      sombra(ctx, true)
      ctx.font = `400 30px ${F}`
      const sub = String(o.subtitulo || '').toUpperCase()
      let esp2 = 8
      while (esp2 > 2 && ctx.measureText(sub).width + esp2 * sub.length > ANCHO - 120) esp2 -= 1
      textoEspaciado(ctx, sub, ANCHO / 2, y0 + 200, esp2)
    })
  },

  etiqueta(ctx, o) {
    dibujarMedia(ctx, o.media, LIENZO, o)
    degradado(ctx, true, 360, 0.3)
    if (o.conLogo) logo(ctx, o, 'blanco')
    o.texto(() => {
      ctx.font = `600 66px ${F}`
      const lineas = partir(ctx, o.titulo, 740, 3)
      ctx.font = `400 30px ${F}`
      const subs = partir(ctx, o.subtitulo, 740, 2)
      const h = 44 + lineas.length * 79.2 + 70 + Math.max(0, subs.length - 1) * 41 + 52
      const y = o.arriba ? 360 : ALTO - 300 - h
      ctx.shadowColor = 'rgba(0,0,0,0.22)'
      ctx.shadowBlur = 40
      ctx.fillStyle = CREMA
      ctx.beginPath(); ctx.roundRect(110, y, ANCHO - 220, h, 36); ctx.fill()
      ctx.shadowBlur = 0
      ctx.fillStyle = CARAMELO
      ctx.beginPath(); ctx.arc(ANCHO / 2, y + 26, 6, 0, Math.PI * 2); ctx.fill()
      bloqueClasico(ctx, { ...o, x: ANCHO / 2, y: y + 44, ancho: 740, color: MARRON, tam: 66 })
    })
  },

  marco(ctx, o) {
    ctx.fillStyle = CREMA
    ctx.fillRect(0, 0, ANCHO, ALTO)
    if (o.conLogo) logo(ctx, o, 'marron', 140, 260)
    const r = rectoFoto('marco')
    ctx.save()
    ctx.shadowColor = 'rgba(60, 40, 20, 0.22)'
    ctx.shadowBlur = 40
    ctx.shadowOffsetY = 14
    ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 28); ctx.fill()
    ctx.restore()
    dibujarMedia(ctx, o.media, r, { ...o, radio: 28 })
    o.texto(() => bloqueClasico(ctx, { ...o, x: ANCHO / 2, y: 1450, ancho: ANCHO - 180, color: MARRON, tam: 66 }))
  },

  titular(ctx, o) {
    dibujarMedia(ctx, o.media, LIENZO, o)
    ctx.fillStyle = 'rgba(20, 14, 10, 0.25)'
    ctx.fillRect(0, 0, ANCHO, ALTO)
    degradado(ctx, o.gradArriba, 900, 0.5)
    if (o.conLogo) logo(ctx, o, 'blanco')
    o.texto(() => {
      sombra(ctx, true)
      ctx.fillStyle = BLANCO
      ctx.textAlign = 'center'
      let tam = 190
      ctx.font = `600 ${tam}px ${F}`
      let lineas = partir(ctx, o.titulo, ANCHO - 110, 3)
      while (tam > 90 && (lineas.length > 2 || lineas.some((l) => ctx.measureText(l).width > ANCHO - 110))) {
        tam -= 10
        ctx.font = `600 ${tam}px ${F}`
        lineas = partir(ctx, o.titulo, ANCHO - 110, 3)
      }
      const alto = tam * 1.02
      const y0 = o.arriba ? 380 : ALTO - 330 - (lineas.length * alto + 110)
      recortar(lineas.join('\n'), o.a * 1.3, o.anim).split('\n').forEach((l, i) => ctx.fillText(l, ANCHO / 2, y0 + tam * 0.85 + i * alto))
      ctx.font = `500 38px ${F}`
      const sub = String(o.subtitulo || '').toUpperCase()
      let esp = 6
      while (esp > 1 && ctx.measureText(sub).width + esp * sub.length > ANCHO - 120) esp -= 1
      textoEspaciado(ctx, sub, ANCHO / 2, y0 + lineas.length * alto + 70, esp)
    })
  },

  mitad(ctx, o) {
    const r = rectoFoto('mitad')
    ctx.fillStyle = CREMA
    ctx.fillRect(0, 0, ANCHO, r.y)
    dibujarMedia(ctx, o.media, r, o)
    if (o.conLogo) logo(ctx, o, 'marron', 150, 240)
    o.texto(() => bloqueClasico(ctx, { ...o, x: ANCHO / 2, y: 300, ancho: ANCHO - 180, color: MARRON, tam: 72 }))
  },

  cinta(ctx, o) {
    dibujarMedia(ctx, o.media, LIENZO, o)
    degradado(ctx, true, 360, 0.3)
    if (o.conLogo) logo(ctx, o, 'blanco')
    o.texto(() => {
      ctx.font = `600 70px ${F}`
      const lineas = partir(ctx, o.titulo, ANCHO - 160, 3)
      const h = 70 + lineas.length * 84 + 110
      const y = o.arriba ? 420 : ALTO - 360 - h
      const w = ANCHO * easeOut(o.anim === 'ninguna' ? 1 : o.a * 1.6)
      ctx.globalAlpha = 1
      ctx.fillStyle = 'rgba(76, 50, 34, 0.93)'
      ctx.fillRect(-(o.desp?.texto?.x || 0), y, w, h)
      ctx.save()
      ctx.beginPath(); ctx.rect(-(o.desp?.texto?.x || 0), y, w, h); ctx.clip()
      bloqueClasico(ctx, { ...o, anim: o.anim === 'letras' ? 'letras' : 'ninguna', x: ANCHO / 2, y: y + 22, ancho: ANCHO - 160, color: CREMA, tam: 70 })
      ctx.restore()
    }, true)
  },

  minimal(ctx, o) {
    dibujarMedia(ctx, o.media, LIENZO, o)
    degradado(ctx, o.gradArriba, 640, 0.4)
    if (!o.gradArriba) degradado(ctx, true, 300, 0.25)
    if (o.conLogo) logo(ctx, o, 'blanco', 150, 240)
    o.texto(() => {
      sombra(ctx, true)
      bloqueClasico(ctx, { ...o, x: 90, y: o.arriba ? 380 : ALTO - 570, ancho: ANCHO - 260, color: BLANCO, tam: 64, alinear: 'left' })
    })
  },
}

/**
 * Dibuja un cuadro de la historia.
 * o: { media, logos, estilo, titulo, subtitulo, posicion, mov, filtro, animTexto, conLogo, sticker, link, encuadre, t, dur, animarTexto }
 */
export function dibujarHistoria(ctx, o) {
  const dur = Math.max(o.dur || 6, 0.1)
  const t = o.t || 0
  const anim = o.animarTexto === false ? 'ninguna' : o.animTexto || 'sube'
  const a = anim === 'ninguna' ? 1 : clamp01((t - 0.15) / (anim === 'letras' ? 1.4 : 0.6))
  ctx.save()
  ctx.fillStyle = '#1a1410'
  ctx.fillRect(0, 0, ANCHO, ALTO)
  const opts = {
    ...o,
    anim,
    a,
    arriba: o.posicion !== 'abajo',
    gradArriba: (o.posicion !== 'abajo' ? 520 : 1430) + (o.desp?.texto?.y || 0) < ALTO / 2,
    p: o.mov === 'quieto' ? 0 : t / dur,
    texto: (fn, sinFundido) => {
      ctx.save()
      const d = o.desp?.texto || { x: 0, y: 0 }
      ctx.translate(d.x, d.y)
      const ea = easeOut(a)
      if (anim === 'sube') { if (!sinFundido) ctx.globalAlpha = ea; ctx.translate(0, (1 - ea) * 30) }
      if (anim === 'aparece' && !sinFundido) ctx.globalAlpha = ea
      fn()
      ctx.restore()
    },
  }
  ;(ESTILO[o.estilo] || ESTILO.clasico)(ctx, opts)
  const aExtra = o.animarTexto === false ? 1 : clamp01((t - 0.5) / 0.5)
  if (o.sticker) {
    // Siempre del lado contrario al texto, para no taparlo.
    const yTexto = (opts.arriba ? 520 : 1430) + (o.desp?.texto?.y || 0)
    const yS = o.estilo === 'marco' ? 440 : o.estilo === 'mitad' ? 920 : yTexto < ALTO / 2 ? 1260 : 560
    const dS = o.desp?.sticker || { x: 0, y: 0 }
    ctx.save()
    ctx.translate(dS.x, dS.y)
    stickerOferta(ctx, o.sticker, aExtra, yS)
    ctx.restore()
  }
  if (o.link) {
    ctx.save()
    ctx.globalAlpha = aExtra
    pildora(ctx, o.link, ALTO - 250, o.estilo === 'marco' || o.estilo === 'mitad')
    ctx.restore()
  }
  ctx.restore()
}

// ---------- video ----------
export function formatoVideo() {
  if (typeof MediaRecorder === 'undefined') return null
  const opciones = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
  return opciones.find((m) => MediaRecorder.isTypeSupported?.(m)) || null
}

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
