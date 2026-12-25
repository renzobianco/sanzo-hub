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
    aporte,
    pubPct: ventas ? (pub / ventas) * 100 : null,
    aporteVenta: div(aporte, cant),
  }
}

// Nivel de cada métrica según rangos de referencia para una tienda online chica.
// Devuelve [texto, tono] con tono 'top' | 'ok' | 'meh' | 'mal'.
const escala = (v, cortes, altoEsMejor = true) => {
  // cortes = [mal→meh, meh→ok, ok→top] en orden creciente
  if (v === null || !Number.isFinite(v)) return null
  const [a, b, c] = cortes
  const n = v < a ? 0 : v < b ? 1 : v < c ? 2 : 3
  const i = altoEsMejor ? n : 3 - n
  return [['Flojo', 'Mejorable', 'Bueno', 'Excepcional'][i], ['mal', 'meh', 'ok', 'top'][i]]
}
const NIVEL = {
  ganancia: (t) => (t.ganancia === null ? null : t.ganancia > 0 ? ['Ganando', 'ok'] : ['Perdiendo', 'mal']),
  margen: (t) => escala(t.margen, [0, 10, 20]),
  pub: (t) => (t.pubPct === null ? null : escala(t.pubPct, [10, 20, 30], false)),
  roas: (t) => (t.roas === null || !t.equilibrio ? null : t.roas >= t.equilibrio * 1.5 ? ['Excepcional', 'top'] : t.roas >= t.equilibrio * 1.15 ? ['Bueno', 'ok'] : t.roas >= t.equilibrio ? ['Justo', 'meh'] : ['Abajo del equilibrio', 'mal']),
  trueRoas: (t) => escala(t.trueRoas, [1, 1.5, 2]),
  equilibrio: (t) => escala(t.equilibrio, [2.5, 3.5, 5], false),
  cpa: (t) => (t.cpa === null || !t.aporteVenta ? null : escala((t.cpa / t.aporteVenta) * 100, [50, 70, 100], false)),
}

// Valor de cada métrica en un día (para el mini-gráfico).
const delDia = (d) => totales([d])

const METRICAS = [
  { k: 'ventas', label: 'Facturación', fmt: (v) => fmtARS(v),
    que: 'Todo lo cobrado en el período, sin contar envíos.',
    apuntar: 'No hay un número ideal: que crezca contra el período anterior (la flechita verde).' },
  { k: 'ganancia', label: 'Ganancia', fmt: (v) => fmtARS(v), signo: true,
    que: 'Lo que queda limpio: ventas − material − packaging − comisión MP/ML − gastos − publicidad.',
    apuntar: 'Siempre positiva y creciendo. Es la que importa más que la facturación.' },
  { k: 'margen', label: 'Margen de ganancia', fmt: (v) => `${fmtDecimal(v, 1)} %`, signo: true,
    que: 'De cada $100 vendidos, cuántos quedan de ganancia.',
    apuntar: 'Menos de 0 % = perdés · 0-10 % mejorable · 10-20 % bueno · más de 20 % excepcional.' },
  { k: 'pub', label: 'Inversión publicitaria', fmt: (v) => fmtARS(v), menosEsMejor: true,
    que: 'Lo gastado en Meta Ads en el período.',
    apuntar: 'Medido contra lo vendido: menos de 10 % excepcional · 10-20 % bueno · 20-30 % mejorable · más de 30 % flojo.',
    extra: (t) => (t.pubPct === null ? null : `Hoy es el ${fmtDecimal(t.pubPct, 0)} % de lo vendido.`) },
  { k: 'cant', label: 'Ventas', fmt: (v) => fmtNum(v),
    que: 'Cantidad de compras (un combo o un 3x2 cuenta como 1).',
    apuntar: 'Que crezca. Si sube la inversión y esto no sube, el anuncio se está gastando.' },
  { k: 'ticket', label: 'Ticket promedio', fmt: (v) => fmtARS(v),
    que: 'Cuánto gasta en promedio cada compra.',
    apuntar: 'Más alto = cada venta rinde más. Se sube con combos, 3x2 y sumando chapita al kit.' },
  { k: 'roas', label: 'ROAS', fmt: (v) => fmtDecimal(v, 2),
    que: 'Cuántos pesos se venden (ventas reales del búnker, sin envíos) por cada $1 gastado en Meta. Es el mismo cálculo que la pestaña Ads: con "Este mes" allá da igual que acá. El ROAS que dice Meta (solo lo que el píxel le atribuye) aparece aparte en Ads.',
    apuntar: 'Tiene que estar ARRIBA de tu ROAS de equilibrio. 50 % arriba = excepcional. En tiendas en general 3-4 es bueno y 5+ excepcional, pero depende del margen.',
    extra: (t) => (t.equilibrio ? `Tu equilibrio es ${fmtDecimal(t.equilibrio, 2)}.` : null) },
  { k: 'trueRoas', label: 'True ROAS', fmt: (v) => fmtDecimal(v, 2),
    que: 'Lo que deja cada $1 de publicidad después de pagar material, packaging y comisión.',
    apuntar: 'Menos de 1 = la publicidad pierde plata · 1-1,5 mejorable · 1,5-2 bueno · más de 2 excepcional.' },
  { k: 'equilibrio', label: 'ROAS de equilibrio', fmt: (v) => fmtDecimal(v, 2), menosEsMejor: true,
    que: 'El ROAS mínimo para no perder plata con la publicidad. Depende del margen de los productos.',
    apuntar: 'Cuanto más bajo, más fácil ganar con anuncios: menos de 2,5 excepcional · 2,5-3,5 bueno · 3,5-5 mejorable · más de 5 flojo (margen fino). Se baja subiendo precio, combos o bajando costo.' },
  { k: 'cpa', label: 'Costo por venta (CPA)', fmt: (v) => fmtARS(v), menosEsMejor: true,
    que: 'Cuánta publicidad se gasta para conseguir una venta.',
    apuntar: 'Comparado con lo que deja cada venta (antes de publicidad): menos de 50 % excepcional · 50-70 % bueno · 70-100 % mejorable · más de 100 % perdés.',
    extra: (t) => (t.aporteVenta ? `Cada venta deja ${fmtARS(t.aporteVenta)} antes de publicidad.` : null) },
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

export default function MetricasClave({ dias, diasAntes, salta, titulo, sinAds, tint, conjuntos = [], conjunto = '', setConjunto }) {
  const t = totales(dias)
  const a = diasAntes?.length ? totales(diasAntes) : null
  return (
    <div className={`card mt-24 metricas-clave ${tint?.className || ''}`} style={tint?.style}>
      <div className="card-head">
        <div>
          <div className="card-title">Métricas clave</div>
          <div className="card-sub">
            {titulo}
            {a ? (salta ? ' · comparado con los últimos días que trabajaron, sin contar la pausa' : ' · comparado con los mismos días justo antes') : ''}
            {sinAds ? ' · sin la publicidad de Meta (no se pudo traer)' : ''}
          </div>
        </div>
        {setConjunto && conjuntos.length > 0 && (
          <select className={`select lineas-solo ${conjunto ? 'on' : ''}`} value={conjunto} onChange={(e) => setConjunto(e.target.value)} title="Ver las métricas de un solo conjunto de anuncios de Meta">
            <option value="">Todo junto</option>
            {conjuntos.map((c) => (
              <option key={c.id} value={c.id}>
                Solo {c.label}
              </option>
            ))}
          </select>
        )}
      </div>
      {conjunto && (
        <div className="card-sub" style={{ marginTop: -6, marginBottom: 12 }}>
          Solo este conjunto: su gasto en Meta y las ventas de anuncios que le tocan (las que vinieron con el link de ese conjunto; las que llegaron sin
          etiqueta, por lo que compraron). Sin Mercado Libre, sin otros orígenes y sin gastos fijos.
        </div>
      )}
      <div className="mc-grid">
        {METRICAS.map((m) => {
          const v = t[m.k]
          const antes = a ? a[m.k] : null
          const cambio = v !== null && antes ? ((v - antes) / Math.abs(antes)) * 100 : null
          const mejor = cambio === null ? null : m.menosEsMejor ? cambio < 0 : cambio > 0
          const color = m.signo && v !== null && v < 0 ? '#c0614d' : '#b5835a'
          const nivel = NIVEL[m.k]?.(t)
          const extra = m.extra?.(t)
          return (
            <div className="mc-card" key={m.k} tabIndex={0}>
              <div className="mc-label">
                {m.label} <span className="mc-info">?</span>
                {nivel && <span className={`mc-punto ${nivel[1]}`} role="img" aria-label={nivel[0]} />}
              </div>
              <div className="mc-tip" role="tooltip">
                <div className="mc-tip-titulo">{m.label}{nivel && <span className={`mc-nivel ${nivel[1]}`}>{nivel[0]}</span>}</div>
                <div>{m.que}</div>
                <div className="mc-tip-apuntar"><b>A qué apuntar:</b> {m.apuntar}</div>
                {extra && <div className="mc-tip-extra">{extra}</div>}
              </div>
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
