import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { analyzeAds, MEDIOS_MP, COMISIONES_MP_DEFAULT } from '../lib/rinde.js'
import { fmtNum, fmtDecimal } from '../utils/format.js'

// Plata redonda, sin centavos y con el menos adelante: "− $ 55.044".
const fmtARS = (v) => `${v < 0 ? '− ' : ''}$ ${Math.round(Math.abs(v || 0)).toLocaleString('es-AR')}`

// "¿Subo, mantengo o bajo?": una tarjeta por línea (chapitas / kit) con semáforo.
export default function AdsRinde({ ads, range }) {
  const { state, updateSettings } = useApp()
  const r = useMemo(() => analyzeAds({ ads, range, state }), [ads, range, state])
  const [open, setOpen] = useState(false)
  if (!r.lines.length) return null
  return (
    <div className="mt-24">
      <div className="row between" style={{ gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <div>
          <h3 className="section-title">¿Subo, mantengo o bajo?</h3>
          <div className="muted small">
            {r.modo === 'anuncios'
              ? `Con todas las ventas pagadas de los últimos ${r.days} días (por ahora casi todo viene de anuncios), comparadas con lo que deja cada venta.`
              : `Con las ventas pagadas de los últimos ${r.days} días que llegaron por el link del anuncio, comparadas con lo que deja cada venta.`}
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>
          {open ? 'Ocultar cómo decide' : 'Cómo decide'}
        </button>
      </div>
      <div className="rinde-total mt-12">
        En estos {r.days} días hubo <strong>{fmtNum(r.total.ventas)} {r.total.ventas === 1 ? 'venta pagada' : 'ventas pagadas'}</strong> ({fmtARS(r.total.ars)})
        {r.total.contadas === r.total.ventas
          ? r.total.ventas === 1
            ? ' y entra en la cuenta.'
            : ` y ${r.total.ventas === 2 ? 'las dos entran' : `las ${fmtNum(r.total.ventas)} entran`} en la cuenta.`
          : `; ${fmtNum(r.total.contadas)} se cuentan como de anuncios.`}{' '}
        Cada pedido es 1 venta aunque lleve varias cosas (un 3x2 de chapitas es 1 venta). Un pedido con kit y chapitas va a "Kit y otros productos".
      </div>
      {open && <Reglas r={r} updateSettings={updateSettings} />}
      <div className="rinde-grid mt-12">
        {r.lines.map((l) => (
          <LineCard key={l.key} l={l} />
        ))}
      </div>
      {r.sinEtiqueta.n > 0 && (
        <div className="muted small mt-8">
          No se cuentan {fmtNum(r.sinEtiqueta.n)} {r.sinEtiqueta.n === 1 ? 'venta' : 'ventas'} ({fmtARS(r.sinEtiqueta.ars)}) que nos conocieron por otro lado
          (Instagram sin anuncio, TikTok, recomendación) o que no entraron por el link del anuncio.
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
        <Stat
          label="Ventas pagadas"
          value={fmtNum(l.sales)}
          foot={
            l.sales
              ? l.salesUntagged
                ? `${l.salesTagged} con el link del anuncio y ${l.salesUntagged} sin el link (se cuentan igual)`
                : `${fmtARS(l.ars)} cobrados`
              : l.unpaid
                ? `${l.unpaid} sin pagar`
                : 'ninguna todavía'
          }
        />
        <Stat label="Cada venta costó" value={l.cpa !== null ? fmtARS(l.cpa) : '—'} foot="en publicidad" tone={l.cpa === null ? '' : l.cpa <= l.margin ? 'pos' : 'neg'} />
        <Stat label="Cada venta te deja" value={fmtARS(l.margin)} foot={`${l.marginFromSales ? 'promedio real' : 'estimado'}, ya sin material ni Mercado Pago`} />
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

function Reglas({ r, updateSettings }) {
  const [tabla, setTabla] = useState(() => Object.fromEntries(MEDIOS_MP.map((m) => [m.key, String(r.tablaMP[m.key]).replace('.', ',')])))
  const guardar = (key) => {
    const v = Number(String(tabla[key]).replace(',', '.'))
    if (Number.isFinite(v) && v >= 0 && v < 50) updateSettings({ comisionesMP: { ...r.tablaMP, [key]: v } })
    else setTabla((t) => ({ ...t, [key]: String(r.tablaMP[key]).replace('.', ',') }))
  }
  return (
    <div className="card beige mt-12 rinde-reglas">
      <p>
        <strong>Lo que te deja una venta</strong> = lo que pagó el cliente menos la mercadería, el packaging y la comisión de Mercado Pago (las transferencias no
        pagan comisión). Ese es el máximo que podés pagar de publicidad por venta sin perder.
      </p>
      <div className="rinde-ajustes">
        <div>
          <div>Comisión de Mercado Pago por cobro (sin IVA; el hub le suma el 21%)</div>
          <div className="rinde-comisiones mt-8">
            {MEDIOS_MP.map((m) => (
              <label key={m.key}>
                <span>{m.label}</span>
                <span className="rinde-pct">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={tabla[m.key]}
                    onChange={(e) => setTabla((t) => ({ ...t, [m.key]: e.target.value }))}
                    onBlur={() => guardar(m.key)}
                    onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                    placeholder={String(COMISIONES_MP_DEFAULT[m.key])}
                  />
                  %
                </span>
              </label>
            ))}
          </div>
          <div className="muted small mt-8">Cada pedido usa la de cómo pagó. Si no se sabe, la de crédito. Las transferencias no pagan comisión.</div>
        </div>
        <div>
          <div>Ventas que no entraron por el link del anuncio y no sabemos cómo nos conocieron</div>
          <div className="row mt-8" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className={`chip-toggle ${r.modo === 'anuncios' ? 'on' : ''}`} onClick={() => updateSettings({ adsSinEtiqueta: 'anuncios' })}>
              Contarlas como de anuncios
            </button>
            <button type="button" className={`chip-toggle ${r.modo === 'aparte' ? 'on' : ''}`} onClick={() => updateSettings({ adsSinEtiqueta: 'aparte' })}>
              Solo las del link del anuncio
            </button>
          </div>
          <div className="muted small mt-8">
            Si la venta tiene "¿Cómo nos conoció?" (la web lo pregunta en el checkout y en Ventas se carga a mano), se usa eso: "Anuncio" cuenta, lo demás no. Para las que
            no lo tienen: hoy casi todo viene de anuncios, así que se cuentan. Cuando crezca lo orgánico, pasalo a "Solo las del link del anuncio".
            {r.sinOrigen > 0 && ` En este período hay ${r.sinOrigen} sin "cómo nos conoció" cargado.`}
          </div>
        </div>
      </div>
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
