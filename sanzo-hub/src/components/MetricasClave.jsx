// Métricas clave con mini-gráfico y cambio contra el período anterior (idea de Escalafy, código propio).
// Recibe los días del período y los del período anterior (misma cantidad de días):
// { date, ventas, cant, aporte (ventas − material − packaging − comisión), gastos, pub }
import { fmtARS, fmtNum, fmtDecimal } from '../utils/format.js'

const sum = (dias, k) => dias.reduce((a, d) => a + (d[k] || 0), 0)
const div = (a, b) => (b ? a / b : null)

function totales(dias) {
  const ventas = sum(dias, 'ventas')
  const cant = sum(dias, 'cant')
  const aporte = sum(dias, 'aporte')
  const pub = sum(dias, 'pub')
  const gastos = sum(dias, 'gastos')
  const ganancia = aporte - pub - gastos
  return {
    ventas,
    cant,
    ticket: div(ventas, cant),
    ganancia,
    margen: ventas ? (ganancia / ventas) * 100 : null,
    pub,
    roas: div(ventas, pub),
    trueRoas: div(aporte, pub),
    equilibrio: aporte > 0 ? ventas / aporte : null,
    cpa: div(pub, cant),
  }
}

// Valor de cada métrica en un día (para el mini-gráfico).
const delDia = (d) => totales([d])

const METRICAS = [
  { k: 'ventas', label: 'Facturación', fmt: (v) => fmtARS(v), ayuda: 'Lo cobrado, sin envíos' },
  { k: 'ganancia', label: 'Ganancia', fmt: (v) => fmtARS(v), ayuda: 'Ventas − material, packaging, comisión MP/ML, gastos y publicidad', signo: true },
  { k: 'margen', label: 'Margen de ganancia', fmt: (v) => `${fmtDecimal(v, 1)} %`, ayuda: 'Ganancia ÷ facturación', signo: true },
  { k: 'pub', label: 'Inversión publicitaria', fmt: (v) => fmtARS(v), ayuda: 'Gastado en Meta Ads', menosEsMejor: true },
  { k: 'cant', label: 'Ventas', fmt: (v) => fmtNum(v), ayuda: 'Compras (un combo o un 3x2 cuenta 1)' },
  { k: 'ticket', label: 'Ticket promedio', fmt: (v) => fmtARS(v), ayuda: 'Facturación ÷ ventas' },
  { k: 'roas', label: 'ROAS', fmt: (v) => fmtDecimal(v, 2), ayuda: 'Facturación ÷ publicidad (lo que mira Meta)' },
  { k: 'trueRoas', label: 'True ROAS', fmt: (v) => fmtDecimal(v, 2), ayuda: 'Lo que deja cada $1 de publicidad después de material, packaging y comisión. Más de 1 = ganás' },
  { k: 'equilibrio', label: 'ROAS de equilibrio', fmt: (v) => fmtDecimal(v, 2), ayuda: 'El ROAS mínimo para no perder plata con la publicidad. Si el ROAS está arriba de este número, ganás', menosEsMejor: true },
  { k: 'cpa', label: 'Costo por venta (CPA)', fmt: (v) => fmtARS(v), ayuda: 'Publicidad ÷ ventas', menosEsMejor: true },
]

function Sparkline({ valores, color }) {
  const nums = valores.map((v) => (v === null || !Number.isFinite(v) ? 0 : v))
  if (nums.length < 2) return <div className="mc-spark" />
  const min = Math.min(0, ...nums)
  const max = Math.max(...nums)
  const rango = max - min || 1
  const W = 100
  const H = 32
  const pts = nums.map((v, i) => [(i / (nums.length - 1)) * W, H - 2 - ((v - min) / rango) * (H - 4)])
  // Curva suave (Catmull-Rom a Bézier) para que se vea como en Escalafy.
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] || p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`
  }
  const id = `mcg-${color.replace('#', '')}`
  return (
    <svg className="mc-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export default function MetricasClave({ dias, diasAntes, titulo, sinAds, tint }) {
  const t = totales(dias)
  const a = diasAntes?.length ? totales(diasAntes) : null
  return (
    <div className={`card mt-24 metricas-clave ${tint?.className || ''}`} style={tint?.style}>
      <div className="card-head">
        <div>
          <div className="card-title">Métricas clave</div>
          <div className="card-sub">
            {titulo}
            {a ? ' · comparado con los mismos días justo antes' : ''}
            {sinAds ? ' · sin la publicidad de Meta (no se pudo traer)' : ''}
          </div>
        </div>
      </div>
      <div className="mc-grid">
        {METRICAS.map((m) => {
          const v = t[m.k]
          const antes = a ? a[m.k] : null
          const cambio = v !== null && antes ? ((v - antes) / Math.abs(antes)) * 100 : null
          const mejor = cambio === null ? null : m.menosEsMejor ? cambio < 0 : cambio > 0
          const color = m.signo && v !== null && v < 0 ? '#c0614d' : '#b5835a'
          return (
            <div className="mc-card" key={m.k} title={m.ayuda}>
              <div className="mc-label">{m.label}</div>
              <div className="mc-row">
                <div className={`mc-value ${m.signo && v < 0 ? 'neg' : ''}`}>{v === null ? '—' : m.fmt(v)}</div>
                {cambio !== null && Math.abs(cambio) >= 0.05 && (
                  <span className={`mc-delta ${mejor ? 'up' : 'down'}`}>
                    {cambio > 0 ? '+' : ''}
                    {fmtDecimal(cambio, 1)}%
                  </span>
                )}
              </div>
              <Sparkline valores={dias.map((d) => delDia(d)[m.k])} color={color} />
            </div>
          )
        })}
      </div>
    </div>
  )
}
