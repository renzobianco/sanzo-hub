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

export function aplicarFondoHub(url) {
  let el = document.getElementById(ID_FONDO)
  if (!url) {
    el?.remove()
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
  el.textContent = `body {
  background: linear-gradient(${velo}, ${velo}), url("${String(url).replace(/"/g, '%22')}") center / cover no-repeat fixed !important;
}`
  try {
    localStorage.setItem(CLAVE_FONDO, url)
  } catch {
    /* nada */
  }
}

export function iniciarFondoHub() {
  try {
    const u = localStorage.getItem(CLAVE_FONDO)
    if (u) aplicarFondoHub(u)
  } catch {
    /* nada */
  }
}
