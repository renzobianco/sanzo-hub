// Personalización del parche de un pedido (kit, combos, piezas sueltas): el parche dibujado como en la web
// (forma, color, medida, letra, nombre y teléfono), y a pedido la vista de la web con el parche en cada pieza.
// Se puede minimizar a una línea; queda recordado en este navegador.
import { useEffect, useState } from 'react'
import { IconPhone } from './ui/Icons.jsx'
import { letraLightburn } from '../lib/letrasLaser.js'

// Formas y colores de la web (sanzo-web/data/products.ts → personalizacion, y lib/formas.ts para el dibujo).
const n = (v) => Math.round(v * 100) / 100

function redondeado(w, h, r) {
  const x = -w / 2
  const y = -h / 2
  const k = n(Math.min(w, h) * r)
  return `M${n(x + k)},${n(y)}H${n(x + w - k)}A${k},${k} 0 0 1 ${n(x + w)},${n(y + k)}V${n(y + h - k)}A${k},${k} 0 0 1 ${n(x + w - k)},${n(y + h)}H${n(x + k)}A${k},${k} 0 0 1 ${n(x)},${n(y + h - k)}V${n(y + k)}A${k},${k} 0 0 1 ${n(x + k)},${n(y)}Z`
}
function elipse(w, h) {
  const rx = n(w / 2)
  const ry = n(h / 2)
  return `M${-rx},0A${rx},${ry} 0 1 0 ${rx},0A${rx},${ry} 0 1 0 ${-rx},0Z`
}
function escalar(d, ancho, alto, w, h) {
  const sx = w / ancho
  const sy = h / alto
  let i = 0
  return d.replace(/-?\d+(\.\d+)?/g, (num) => String(n(Number(num) * (i++ % 2 === 0 ? sx : sy))))
}

const FORMAS = {
  Rectángulo: { trazo: (w, h) => redondeado(w, h, 0.07), texto: { ancho: 0.84, alto: 0.66 } },
  Redondeado: { trazo: (w, h) => redondeado(w, h, 0.24), texto: { ancho: 0.8, alto: 0.64 } },
  Cápsula: { trazo: (w, h) => redondeado(w, h, 0.5), texto: { ancho: 0.74, alto: 0.6 } },
  Óvalo: { trazo: elipse, texto: { ancho: 0.68, alto: 0.56 } },
  Círculo: { trazo: elipse, texto: { ancho: 0.7, alto: 0.44 } },
  Hueso: {
    trazo: (w, h) => {
      const r = h * 0.29
      const cx = w / 2 - r
      const cy = h / 2 - r
      const bolita = (x, y) => `M${n(x - r)},${n(y)}A${n(r)},${n(r)} 0 1 1 ${n(x + r)},${n(y)}A${n(r)},${n(r)} 0 1 1 ${n(x - r)},${n(y)}Z`
      const barra = `M${n(-cx)},${n(-h * 0.24)}H${n(cx)}V${n(h * 0.24)}H${n(-cx)}Z`
      return [barra, bolita(-cx, -cy), bolita(cx, -cy), bolita(-cx, cy), bolita(cx, cy)].join('')
    },
    texto: { ancho: 0.6, alto: 0.42 },
  },
  Corazón: {
    trazo: (w, h) =>
      escalar('M0,-22C0,-40 -18,-48 -32,-42C-50,-34 -52,-10 -38,8C-26,24 -8,36 0,46C8,36 26,24 38,8C52,-10 50,-34 32,-42C18,-48 0,-40 0,-22Z', 102, 91, w, h),
    texto: { ancho: 0.6, alto: 0.34, dy: -0.06 },
  },
  Escudo: {
    trazo: (w, h) => escalar('M-43,-42Q0,-56 43,-42L43,0C43,28 22,42 0,52C-22,42 -43,28 -43,0Z', 86, 104, w, h),
    texto: { ancho: 0.7, alto: 0.38, dy: -0.06 },
  },
  Banderín: {
    trazo: (w, h) => {
      const v = Math.min(h * 0.32, w * 0.15)
      return `M${n(-w / 2)},${n(-h / 2)}H${n(w / 2)}L${n(w / 2 - v)},0L${n(w / 2)},${n(h / 2)}H${n(-w / 2)}L${n(-w / 2 + v)},0Z`
    },
    texto: { ancho: 0.66, alto: 0.6 },
  },
  Huellita: {
    trazo: (w, h) => {
      const ov = (cx, cy, rx, ry, g = 0) => {
        const r = (g * Math.PI) / 180
        const c = Math.cos(r)
        const s = Math.sin(r)
        const p = (a) => [cx + rx * Math.cos(a) * c - ry * Math.sin(a) * s, cy + rx * Math.cos(a) * s + ry * Math.sin(a) * c].map(n).join(',')
        return `M${p(0)}A${n(rx)},${n(ry)} ${g} 1 1 ${p(Math.PI)}A${n(rx)},${n(ry)} ${g} 1 1 ${p(0)}Z`
      }
      return [
        ov(0, h * 0.2, w * 0.27, h * 0.24),
        ov(-w * 0.36, -h * 0.07, w * 0.12, h * 0.15, -20),
        ov(-w * 0.14, -h * 0.3, w * 0.12, h * 0.16, -6),
        ov(w * 0.14, -h * 0.3, w * 0.12, h * 0.16, 6),
        ov(w * 0.36, -h * 0.07, w * 0.12, h * 0.15, 20),
      ].join('')
    },
    texto: { ancho: 0.42, alto: 0.2, dy: 0.2 },
  },
  Estrella: {
    trazo: (w, h) => {
      const pts = []
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5
        const r = i % 2 === 0 ? 1 : 0.48
        pts.push(`${n((Math.cos(a) * r * w) / 2)},${n((Math.sin(a) * r * h) / 2 + h * 0.06)}`)
      }
      return `M${pts.join('L')}Z`
    },
    texto: { ancho: 0.42, alto: 0.2, dy: 0.06 },
  },
}
FORMAS['Su silueta'] = { trazo: elipse, texto: FORMAS.Redondeado.texto }

const COLORES = {
  Negro: { color: '#2a2726', grabado: '#0c0b0a', borde: '#121010' },
  Natural: { color: '#ece4d6', grabado: '#5a3a24', borde: '#8a6a50' },
  'Tabaco envejecido': { color: '#8f5535', grabado: '#2b170c', borde: '#3a2213' },
  'Marrón chocolate': { color: '#5b3a26', grabado: '#24140a', borde: '#2e1b10' },
  Camel: { color: '#c08a55', grabado: '#4a2a14', borde: '#6e4423' },
}

// Letras de la web (sanzo-web/lib/fuentes.ts), por el nombre que aparece en el pedido. Ya están cargadas en index.html.
const LETRAS = {
  Moderna: { familia: "'Jost', sans-serif", peso: 400, mayus: true },
  Clásica: { familia: "'Playfair Display', serif", peso: 500 },
  Romana: { familia: "'Cinzel', serif", peso: 500, mayus: true },
  Firme: { familia: "'Bebas Neue', sans-serif", peso: 400, mayus: true },
  Redonda: { familia: "'Fredoka', sans-serif", peso: 500 },
  Máquina: { familia: "'Courier Prime', monospace", peso: 700 },
  Cursiva: { familia: "'Great Vibes', cursive", peso: 400 },
  Divertida: { familia: "'Pacifico', cursive", peso: 400 },
  'A mano': { familia: "'Caveat', cursive", peso: 600 },
}

/**
 * Lee el texto que arma la web (sanzo-web/lib/personalizacion.ts → textoPersonalizacion):
 * "Redondeado · Negro · 5,5 × 3 cm · Letra Redonda · EMA · +54911…". Con piezas distintas viene
 * "Arnés: … / Collar: sin personalizar".
 */
export function leerPersonalizacion(texto) {
  const t = String(texto || '').trim()
  if (!t) return []
  const bloques = t.includes(' / ') || /^[^·]+: /.test(t) ? t.split(' / ') : [t]
  return bloques
    .map((b) => {
      const m = b.match(/^([^·:]+): (.+)$/)
      const pieza = m && !/^Forma a medida/.test(b) ? m[1].trim() : ''
      const resto = pieza ? m[2] : b
      if (/^sin personalizar$/i.test(resto.trim())) return null
      const d = { pieza, forma: '', formaOtra: '', color: '', ancho: 0, alto: 0, letra: '', tam: 1, imagen: '', textos: [], etiquetas: [] }
      for (const x of resto.split(' · ').map((s) => s.trim()).filter(Boolean)) {
        const medida = x.match(/^([\d.,]+) × ([\d.,]+) cm$/)
        const letra = x.match(/^Letra (.+?)(?: al (\d+) %)?$/)
        if (!d.forma && FORMAS[x]) d.forma = x
        else if (!d.forma && x.startsWith('Forma a medida')) {
          d.forma = 'Redondeado'
          d.formaOtra = x.replace(/^Forma a medida:\s*/, '').replace(/^"|"$/g, '')
          d.etiquetas.push('Forma a medida')
        } else if (!d.color && COLORES[x]) d.color = x
        else if (medida) {
          d.ancho = Number(medida[1].replace(',', '.'))
          d.alto = Number(medida[2].replace(',', '.'))
        } else if (letra && LETRAS[letra[1]]) {
          d.letra = letra[1]
          if (letra[2]) d.tam = Number(letra[2]) / 100
          d.etiquetas.push(`Letra ${letraLightburn(letra[1])}`)
          if (letra[2]) d.etiquetas.push(`Tamaño ${letra[2]} %`)
        } else if (x === 'Imagen propia' || /^Letra a mano|^Escrito a mano/.test(x)) {
          d.imagen = x
        } else if (/^(Cuerina|Bordado)$/.test(x)) d.etiquetas.push(x)
        else d.textos.push(x)
      }
      const [nombre = '', telefono = '', linea2 = ''] = d.textos
      return { ...d, nombre, telefono, linea2 }
    })
    .filter(Boolean)
}

/** El parche dibujado: forma, color de la cuerina con su canto, y el grabado en la letra que eligió. */
export function DibujoParche({ d, alto = 96, maxAncho = 170 }) {
  const forma = FORMAS[d.forma] || FORMAS.Redondeado
  const color = COLORES[d.color] || COLORES.Negro
  const f = LETRAS[d.letra] || LETRAS.Moderna
  const w = (d.ancho || 5) * 100
  const h = (d.alto || 3) * 100
  const canto = Math.min(w, h) * 0.022
  const zw = w * forma.texto.ancho
  const zh = h * forma.texto.alto
  const dy = h * (forma.texto.dy || 0)
  const nombre = f.mayus ? d.nombre.toUpperCase() : d.nombre
  const tel = d.telefono
  const tamNombre = Math.min(Math.min(zh * (tel ? 0.56 : 0.8), zw / (Math.max(nombre.length, 2) * 0.62)) * d.tam, zh * (tel ? 0.62 : 0.95), zw / (Math.max(nombre.length, 2) * 0.56))
  const tamTel = Math.min(zh * 0.28, zw / (Math.max(tel.length, 6) * 0.56))
  const yNombre = dy + (tel ? -zh * 0.16 : 0)
  const yTel = dy + zh * 0.3
  const claro = color === COLORES.Natural
  const pad = canto * 3
  const escala = Math.min(alto / h, maxAncho / w)

  const capa = (desplazo, fill, opacidad) => (
    <g transform={`translate(0 ${desplazo})`} fill={fill} fillOpacity={opacidad}>
      {nombre && (
        <text y={yNombre} fontSize={tamNombre} letterSpacing={f.mayus ? '0.08em' : '0.01em'}>
          {nombre}
        </text>
      )}
      {tel && (
        <text y={yTel} fontSize={tamTel} letterSpacing="0.04em">
          {tel}
        </text>
      )}
    </g>
  )

  return (
    <svg
      className="dibujo-parche"
      viewBox={`${-w / 2 - pad} ${-h / 2 - pad} ${w + pad * 2} ${h + pad * 2}`}
      width={(w + pad * 2) * escala}
      height={(h + pad * 2) * escala}
      role="img"
      aria-label={`Parche ${d.forma} ${d.color} ${nombre}`}
    >
      <defs>
        <linearGradient id="parche-brillo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={claro ? 0.25 : 0.2} />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={claro ? 0.06 : 0.14} />
        </linearGradient>
      </defs>
      <path d={forma.trazo(w, h)} fill={color.borde} />
      <path d={forma.trazo(w - canto * 2, h - canto * 2)} fill={color.color} />
      <path d={forma.trazo(w - canto * 2, h - canto * 2)} fill="url(#parche-brillo)" />
      {d.imagen ? (
        <text y={dy} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(zh * 0.4, zw / 6)} fill={claro ? color.grabado : '#cfc6ba'} style={{ fontFamily: "'Jost', sans-serif" }}>
          {d.imagen === 'Imagen propia' ? 'Su imagen' : 'Letra a mano'}
        </text>
      ) : (
        <g textAnchor="middle" dominantBaseline="central" style={{ fontFamily: f.familia, fontWeight: f.peso }}>
          {/* Luz en el borde de abajo: el láser hunde apenas la cuerina (así se lee también en la negra). */}
          {capa(Math.max(1, tamNombre * 0.035), '#fff', claro ? 0.35 : 0.22)}
          {capa(0, color.grabado, 0.92)}
        </g>
      )}
    </svg>
  )
}

function leerGuardado(clave) {
  try {
    return localStorage.getItem(clave) === '1'
  } catch {
    return false
  }
}
function guardar(clave, si) {
  try {
    if (si) localStorage.setItem(clave, '1')
    else localStorage.removeItem(clave)
  } catch {
    /* sin almacenamiento: queda como está mientras la página esté abierta */
  }
}

/** La vista de la web (lo que vio al pedir) adentro de un iframe; la web avisa su alto. */
function VistaEnPiezas({ url }) {
  const [alto, setAlto] = useState(420)
  useEffect(() => {
    const oir = (e) => {
      if (e.data?.sanzoVista && e.data.url === url && e.data.alto > 0) setAlto(e.data.alto)
    }
    window.addEventListener('message', oir)
    return () => window.removeEventListener('message', oir)
  }, [url])
  return (
    <div className="parche-piezas">
      <iframe src={url} title="Cómo queda el parche en cada pieza" loading="lazy" style={{ height: alto }} />
      <a href={url} target="_blank" rel="noreferrer" className="small">
        Abrir en grande
      </a>
    </div>
  )
}

/** Bloque de la personalización del parche dentro de un ítem de la venta. */
export default function ParchePedido({ texto, vista, ubicacion = [] }) {
  const disenos = leerPersonalizacion(texto)
  const clave = `sanzo-parche-min:${texto}`
  const [min, setMin] = useState(() => leerGuardado(clave))
  const [piezas, setPiezas] = useState(false)
  if (!disenos.length) return null
  const minimizar = (si) => {
    setMin(si)
    guardar(clave, si)
    if (si) setPiezas(false)
  }
  const nombresPiezas = ubicacion.map((u) => u.pieza).filter(Boolean)
  const resumen = disenos.map((d) => [d.pieza, d.nombre || d.imagen, d.forma, d.color, d.ancho ? `${String(d.ancho).replace('.', ',')} × ${String(d.alto).replace('.', ',')} cm` : ''].filter(Boolean).join(' · ')).join(' / ')

  if (min) {
    return (
      <button type="button" className="parche-min" onClick={() => minimizar(false)} title="Ver la personalización">
        <DibujoParche d={disenos[0]} alto={22} maxAncho={44} />
        <span className="parche-min-texto">Parche: {resumen}</span>
        <span className="parche-toggle">Ver ▾</span>
      </button>
    )
  }

  return (
    <div className="parche-pedido">
      <div className="parche-cabeza">
        <span className="parche-titulo">Personalización del parche</span>
        <button type="button" className="parche-toggle" onClick={() => minimizar(true)} title="Mostrarlo en una línea">
          Minimizar ▴
        </button>
      </div>
      {disenos.map((d, i) => (
        <div className="item-chapita parche-fila" key={i}>
          <DibujoParche d={d} />
          <div style={{ minWidth: 0 }}>
            <div className="item-titulo">
              {d.nombre ? <span className="item-grabado">{d.nombre}</span> : <span className="muted">{d.imagen || 'Sin nombre'}</span>}
              <span className="item-tipo">
                {d.pieza ? `${d.pieza} · ` : ''}parche {(d.formaOtra ? `a medida: "${d.formaOtra}"` : d.forma || '').toLowerCase()}
              </span>
            </div>
            {d.telefono && (
              <div className="item-tel">
                <IconPhone /> {d.telefono}
              </div>
            )}
            {d.linea2 && <div className="item-tel">{d.linea2}</div>}
            <div className="item-etiquetas">
              {d.color && (
                <span className="etiqueta">
                  <span className="etiqueta-color" style={{ background: (COLORES[d.color] || COLORES.Negro).color }} />
                  {d.color}
                </span>
              )}
              {d.ancho > 0 && <span className="etiqueta">{`${String(d.ancho).replace('.', ',')} × ${String(d.alto).replace('.', ',')} cm`}</span>}
              {d.etiquetas.map((t) => (
                <span className="etiqueta" key={t}>
                  {t}
                </span>
              ))}
            </div>
          </div>
        </div>
      ))}
      {vista && (
        <>
          <button type="button" className="parche-toggle parche-ver-piezas" onClick={() => setPiezas(!piezas)}>
            {piezas ? 'Ocultar las piezas ▴' : `Ver dónde va en cada pieza${nombresPiezas.length ? ` (${nombresPiezas.join(', ')})` : ''} ▾`}
          </button>
          {piezas && <VistaEnPiezas url={vista} />}
        </>
      )}
    </div>
  )
}
