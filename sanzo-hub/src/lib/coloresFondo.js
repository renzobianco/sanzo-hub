// "Colores del hub según el fondo": saca el color principal de la foto/video de la portada y
// tiñe los colores de acento del hub (caramelo, beiges, crema) con ese tono, en claro y en oscuro.
// Se guarda en esta compu (localStorage) para aplicarlo apenas abre el hub, en cualquier sección.
const CLAVE = 'sanzo_colores_fondo'
const ID = 'sanzo-colores-fondo'

// Color principal: promedio de los píxeles con más color (los grises y casi negros pesan poco).
export function colorDe(url) {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = 48
        c.height = 27
        const ctx = c.getContext('2d')
        ctx.drawImage(img, 0, 0, c.width, c.height)
        const d = ctx.getImageData(0, 0, c.width, c.height).data
        let x = 0
        let y = 0
        let peso = 0
        let sat = 0
        for (let k = 0; k < d.length; k += 4) {
          const r = d[k] / 255
          const g = d[k + 1] / 255
          const b = d[k + 2] / 255
          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const l = (max + min) / 2
          const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1))
          if (max === min || l < 0.12 || l > 0.92) continue
          let h
          if (max === r) h = ((g - b) / (max - min)) % 6
          else if (max === g) h = (b - r) / (max - min) + 2
          else h = (r - g) / (max - min) + 4
          h = (h * 60 + 360) % 360
          const w = s * s
          x += Math.cos((h * Math.PI) / 180) * w
          y += Math.sin((h * Math.PI) / 180) * w
          sat += s * w
          peso += w
        }
        if (!peso) return resolve(null)
        const h = Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360)
        resolve({ h, s: Math.round(Math.min(0.8, Math.max(0.3, sat / peso)) * 100) })
      } catch {
        resolve(null) // la imagen no deja leer sus píxeles
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function css({ h, s }) {
  const sc = Math.round(s * 0.35)
  return `:root:not([data-theme='dark']) {
  --caramel: hsl(${h} ${s}% 38%);
  --caramel-dark: hsl(${h} ${s}% 30%);
  --caramel-soft: hsl(${h} ${s}% 38% / 0.1);
  --beige: hsl(${h} ${sc + 10}% 72%);
  --beige-light: hsl(${h} ${sc + 10}% 86%);
  --beige-soft: hsl(${h} ${sc + 10}% 91%);
  --cream: hsl(${h} ${sc + 10}% 95%);
  --line: hsl(${h} ${sc}% 87%);
}
:root[data-theme='dark'] {
  --caramel: hsl(${h} ${s}% 62%);
  --caramel-dark: hsl(${h} ${s}% 72%);
  --caramel-soft: hsl(${h} ${s}% 62% / 0.16);
  --beige: hsl(${h} ${sc}% 34%);
  --beige-light: hsl(${h} ${sc}% 19%);
  --beige-soft: hsl(${h} ${sc}% 14%);
  --cream: hsl(${h} ${sc}% 7%);
  --line: hsl(${h} ${sc}% 19%);
  --white: hsl(${h} ${sc}% 11%);
  --paper: hsl(${h} ${sc}% 11%);
}`
}

export function aplicarColores(color) {
  let el = document.getElementById(ID)
  if (!color) {
    el?.remove()
    try {
      localStorage.removeItem(CLAVE)
    } catch {
      /* nada */
    }
    return
  }
  if (!el) {
    el = document.createElement('style')
    el.id = ID
    document.head.appendChild(el)
  }
  el.textContent = css(color)
  try {
    localStorage.setItem(CLAVE, JSON.stringify(color))
  } catch {
    /* nada */
  }
}

export function iniciarColoresFondo() {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE) || 'null')
    if (c) aplicarColores(c)
  } catch {
    /* nada */
  }
}

// "Fondo de todo el hub": la imagen queda fija detrás de todas las secciones, con un velo del color
// del tema para que se sigan leyendo las tarjetas. También se recuerda en esta compu.
const CLAVE_FONDO = 'sanzo_fondo_hub'
const ID_FONDO = 'sanzo-fondo-hub'

const ID_CAPA = 'sanzo-fondo-hub-capa'

// f: url de imagen (texto) o { type: 'image'|'video'|'youtube', url?, ytId? }.
// Los videos quedan moviéndose atrás, sin sonido y en loop.
export function aplicarFondoHub(f) {
  const fondo = typeof f === 'string' ? { type: 'image', url: f } : f
  let el = document.getElementById(ID_FONDO)
  const capaVieja = document.getElementById(ID_CAPA)
  if (!fondo) {
    el?.remove()
    capaVieja?.remove()
    try {
      localStorage.removeItem(CLAVE_FONDO)
    } catch {
      /* nada */
    }
    return
  }
  if (!el) {
    el = document.createElement('style')
    el.id = ID_FONDO
    document.head.appendChild(el)
  }
  const velo = 'color-mix(in srgb, var(--cream) 78%, transparent)'
  if (fondo.type === 'image') {
    capaVieja?.remove()
    el.textContent = `body {
  background: linear-gradient(${velo}, ${velo}), url("${String(fondo.url).replace(/"/g, '%22')}") center / cover no-repeat fixed !important;
}`
  } else {
    const clave = fondo.type === 'youtube' ? `yt:${fondo.ytId}` : `v:${fondo.url}`
    if (!capaVieja || capaVieja.dataset.clave !== clave) {
      capaVieja?.remove()
      const capa = document.createElement('div')
      capa.id = ID_CAPA
      capa.dataset.clave = clave
      capa.setAttribute('aria-hidden', 'true')
      if (fondo.type === 'youtube') {
        const id = encodeURIComponent(fondo.ytId)
        const fr = document.createElement('iframe')
        fr.src = `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${id}&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&enablejsapi=1`
        fr.addEventListener('load', () =>
          setTimeout(() => fr.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 'fondo-hub', channel: 'widget' }), '*'), 300),
        )
        fr.allow = 'autoplay; encrypted-media'
        fr.tabIndex = -1
        fr.title = 'Fondo del búnker'
        capa.appendChild(fr)
      } else {
        const v = document.createElement('video')
        v.src = fondo.url
        v.muted = true
        v.loop = true
        v.autoplay = true
        v.playsInline = true
        capa.appendChild(v)
      }
      document.body.prepend(capa)
    }
    el.textContent = `body { background: transparent !important; }
html { background: var(--cream); }
#${ID_CAPA} { position: fixed; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; }
#${ID_CAPA} iframe, #${ID_CAPA} video {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); border: 0;
  width: max(100vw, 177.78vh); height: max(100vh, 56.25vw); object-fit: cover;
}
#${ID_CAPA}::after { content: ''; position: absolute; inset: 0; background: ${velo}; }`
  }
  try {
    localStorage.setItem(CLAVE_FONDO, JSON.stringify(fondo))
  } catch {
    /* nada */
  }
}

export function iniciarFondoHub() {
  try {
    const u = localStorage.getItem(CLAVE_FONDO)
    if (!u) return
    let f = u
    try {
      f = JSON.parse(u)
    } catch {
      /* era una url suelta (versión anterior) */
    }
    // Esperamos al body para poder poner la capa del video.
    if (document.body) aplicarFondoHub(f)
    else document.addEventListener('DOMContentLoaded', () => aplicarFondoHub(f), { once: true })
  } catch {
    /* nada */
  }
}

// ---- Sincronizar el video de fondo del hub con el del banner (cuando son el mismo) ----
let tiempoFondo = null
let tiempoFondoEn = 0
window.addEventListener('message', (e) => {
  const fr = document.querySelector(`#${ID_CAPA} iframe`)
  if (!fr || e.source !== fr.contentWindow) return
  try {
    const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data
    if (typeof d?.info?.currentTime === 'number') {
      tiempoFondo = d.info.currentTime
      tiempoFondoEn = performance.now()
    }
  } catch {
    /* nada */
  }
})

/** Lleva el video de fondo al segundo t si se desfasó. clave = 'yt:ID' o 'v:url' del video del banner. */
export function sincronizarFondoHub(clave, t) {
  const capa = document.getElementById(ID_CAPA)
  if (!capa || capa.dataset.clave !== clave || typeof t !== 'number') return
  const fr = capa.querySelector('iframe')
  if (fr) {
    // El último aviso del fondo puede tener un rato: se estima dónde va ahora para no corregir de más (saltitos).
    const ahora = tiempoFondo == null ? null : tiempoFondo + Math.min(3, (performance.now() - tiempoFondoEn) / 1000)
    if (ahora == null || Math.abs(ahora - t) > 1) {
      fr.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'seekTo', args: [t + 0.25, true] }), '*')
      tiempoFondo = t + 0.25
      tiempoFondoEn = performance.now()
    }
    return
  }
  const v = capa.querySelector('video')
  if (v && Math.abs(v.currentTime - t) > 1) v.currentTime = t
}
