import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { analyzeAds } from '../lib/rinde.js'
import { fmtNum, fmtDecimal } from '../utils/format.js'

// Plata redonda, sin centavos y con el menos adelante: "− $ 55.044".
const fmtARS = (v) => `${v < 0 ? '− ' : ''}$ ${Math.round(Math.abs(v || 0)).toLocaleString('es-AR')}`

// "¿Subo, mantengo o bajo?": una tarjeta por línea (chapitas / kit) con semáforo.
export default function AdsRinde({ ads, range }) {
  const { state } = useApp()
  const r = useMemo(() => analyzeAds({ ads, range, state }), [ads, range, state])
  const [open, setOpen] = useState(false)
  if (!r.lines.length) return null
  return (
    <div className="mt-24">
      <div className="row between" style={{ gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <div>
          <h3 className="section-title">¿Subo, mantengo o bajo?</h3>
          <div className="muted small">
            Con las ventas pagadas de los últimos {r.days} días que llegaron desde el link del anuncio, comparadas con lo que deja cada venta.
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>
          {open ? 'Ocultar cómo decide' : 'Cómo decide'}
        </button>
      </div>
      {open && <Reglas />}
      <div className="rinde-grid mt-12">
        {r.lines.map((l) => (
          <LineCard key={l.key} l={l} />
        ))}
      </div>
      {r.sinEtiqueta.n > 0 && (
        <div className="muted small mt-8">
          Aparte hubo {fmtNum(r.sinEtiqueta.n)} {r.sinEtiqueta.n === 1 ? 'venta' : 'ventas'} ({fmtARS(r.sinEtiqueta.ars)}) que no llegaron por el link de un anuncio
          (Instagram, link de la bio, a mano). Algunas pueden haber visto el anuncio antes, pero no se cuentan acá: el semáforo es a propósito exigente.
        </div>
      )}
    </div>
  )
}

function LineCard({ l }) {
  const v = l.verdict
  const ganancia = l.sales ? l.margin - l.cpa : null
  return (
    <div className={`card rinde-card rinde-${v.color}`}>
      <div className="rinde-head">
        <div>
          <div className="kpi-label">{l.label}</div>
          <div className="rinde-verdict">
            <span className="rinde-dot" />
            {v.label}
          </div>
        </div>
        <div className="rinde-spend">
          <strong>{fmtARS(l.spend)}</strong>
          <span>gastado · {fmtARS(l.spend / l.days)} por día</span>
        </div>
      </div>
      <p className="rinde-why">{v.why}</p>

      <div className="rinde-stats">
        <Stat label="Ventas pagadas del anuncio" value={fmtNum(l.sales)} foot={l.sales ? `${fmtARS(l.ars)} cobrados` : l.unpaid ? `${l.unpaid} sin pagar` : 'ninguna todavía'} />
        <Stat label="Cada venta costó" value={l.cpa !== null ? fmtARS(l.cpa) : '—'} foot="en publicidad" tone={l.cpa === null ? '' : l.cpa <= l.margin ? 'pos' : 'neg'} />
        <Stat label="Cada venta te deja" value={fmtARS(l.margin)} foot={l.marginFromSales ? 'promedio real, ya sin material' : 'estimado, ya sin material'} />
        <Stat
          label="Ganancia por venta"
          value={ganancia !== null ? fmtARS(ganancia) : '—'}
          foot="después de pagar el anuncio"
          tone={ganancia === null ? '' : ganancia >= 0 ? 'pos' : 'neg'}
        />
      </div>

      <div className="rinde-limits">
        <div>
          <span className="muted">Para no perder, cada venta tiene que costar menos de</span>
          <strong>{fmtARS(l.margin)}</strong>
        </div>
        <div>
          <span className="muted">Al ritmo de gasto de hoy ({fmtARS(l.spendPerWeek)} por semana) necesitás</span>
          <strong>
            {l.salesPerWeekNeeded !== null ? `${fmtDecimal(Math.ceil(l.salesPerWeekNeeded * 10) / 10, 1).replace(/,0$/, '')} ventas por semana` : '—'}
          </strong>
        </div>
        <div>
          <span className="muted">Vienen entrando</span>
          <strong>{fmtDecimal(Math.round(l.salesPerWeekNow * 10) / 10, 1).replace(/,0$/, '')} por semana</strong>
        </div>
      </div>

      {l.unpaid > 0 && (
        <div className="muted small mt-8">
          {l.unpaid === 1 ? 'Hay 1 pedido' : `Hay ${l.unpaid} pedidos`} del anuncio sin pagar ({fmtARS(l.unpaidARS)}). Si se escribe y paga, mejora el número.
        </div>
      )}

      {l.ads.length > 0 && (
        <div className="rinde-ads">
          {l.ads.map((a) => (
            <div className="rinde-ad" key={a.id}>
              <span className={`rinde-mini rinde-${a.verdict.color}`} title={a.verdict.why} />
              {a.thumb ? <img src={a.thumb} alt="" loading="lazy" /> : <span className="rinde-noimg" />}
              <div className="rinde-ad-body">
                <div className="rinde-ad-name">{a.name}</div>
                <div className="muted small">
                  {a.active ? 'Prendido' : 'Apagado'}
                  {a.adsets.length > 1 ? ` · en ${a.adsets.length} conjuntos` : a.adsets[0] ? ` · ${a.adsets[0]}` : ''}
                </div>
              </div>
              <div className="rinde-ad-nums">
                <strong>{fmtARS(a.spend)}</strong>
                <span>
                  {a.sales ? `${a.sales} ${a.sales === 1 ? 'venta' : 'ventas'} · ${fmtARS(a.cpa)} c/u` : a.unpaid ? `${a.unpaid} sin pagar` : 'sin ventas'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, foot, tone = '' }) {
  return (
    <div>
      <div className="kpi-label">{label}</div>
      <div className={`kpi-value sm ${tone}`}>{value}</div>
      {foot && <div className="kpi-foot">{foot}</div>}
    </div>
  )
}

function Reglas() {
  return (
    <div className="card beige mt-12 rinde-reglas">
      <p>
        <strong>Lo que te deja una venta</strong> = lo que pagó el cliente menos lo que te costó la mercadería y el packaging (sin envío ni comisión de Mercado Pago). Ese
        es el máximo que podés pagar de publicidad por venta sin perder.
      </p>
      <p>
        <strong>Una venta cuenta para el anuncio</strong> solo si el pedido está pagado y entró por el link del anuncio (la web guarda de qué anuncio vino).
      </p>
      <ul>
        <li><span className="rinde-mini rinde-verde" /> <strong>Subir 20%:</strong> cada venta cuesta 70% o menos de lo que deja, con 2 ventas o más. Subí de a 20% y esperá 3 días antes de volver a subir.</li>
        <li><span className="rinde-mini rinde-amarillo" /> <strong>Mantener:</strong> cada venta cuesta menos de lo que deja, pero con poco margen (o hay una sola venta).</li>
        <li><span className="rinde-mini rinde-naranja" /> <strong>Bajar 20%:</strong> cada venta cuesta entre 1 y 1,5 veces lo que deja, o gastó más de una venta sin vender nada.</li>
        <li><span className="rinde-mini rinde-rojo" /> <strong>Pausar:</strong> cada venta cuesta más de 1,5 veces lo que deja, o gastó lo de 2 ventas sin vender nada.</li>
        <li><span className="rinde-mini rinde-gris" /> <strong>Esperar:</strong> todavía gastó menos de lo que deja una venta. Es pronto: Meta necesita unos días para aprender.</li>
      </ul>
      <p className="muted small">Cambiá el período arriba (7, 14 o 30 días). Con 7 días se ve lo último; con 30, hay más ventas y el número es más confiable.</p>
    </div>
  )
}
