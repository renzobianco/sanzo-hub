import { useEffect, useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { analyzeAds, MEDIOS_MP, COMISIONES_MP_DEFAULT, contextoLineas, cambiosDePresupuesto, anotarPresupuestos, presupuestosNuevos } from '../lib/rinde.js'
import { fetchMeta } from '../lib/meta.js'
import { fmtNum, fmtDecimal } from '../utils/format.js'

// Plata redonda, sin centavos y con el menos adelante: "− $ 55.044".
const fmtARS = (v) => `${v < 0 ? '− ' : ''}$ ${Math.round(Math.abs(v || 0)).toLocaleString('es-AR')}`

// "¿Subo, mantengo o bajo?": una tarjeta por línea (chapitas / kit) con semáforo.
export default function AdsRinde({ ads, range }) {
  const { state, updateSettings } = useApp()
  const r = useMemo(() => analyzeAds({ ads, range, state }), [ads, range, state])
  const [open, setOpen] = useState(false)
  // Gasto día por día (para los últimos 3 días y el antes/después de un cambio) y presupuestos de Meta.
  const [hist, setHist] = useState(null)
  const [pres, setPres] = useState(null)
  useEffect(() => {
    let vivo = true
    fetchMeta('historial').then((d) => vivo && setHist(d.rows || [])).catch(() => vivo && setHist([]))
    fetchMeta('presupuestos').then((d) => vivo && setPres(d)).catch(() => vivo && setPres(null))
    return () => {
      vivo = false
    }
  }, [])
  const anotados = state.settings?.adsPresupuestos
  // Cambios de presupuesto marcados a mano ("Ya lo cambié en Meta"): la comparación antes/después arranca desde ese día.
  const manuales = useMemo(() => state.settings?.adsCambiosManual || [], [state.settings?.adsCambiosManual])
  const marcarCambio = (line, lista) =>
    updateSettings({ adsCambiosManual: [...manuales.filter((m) => !(m.line === line && m.d === range.until)), ...lista.map((x) => ({ ...x, line, d: range.until }))].slice(-40) })
  const deshacerCambio = (line) => updateSettings({ adsCambiosManual: manuales.filter((m) => !(m.line === line && m.d === range.until)) })
  useEffect(() => {
    const next = anotarPresupuestos(pres, anotados, range.until)
    if (next) updateSettings({ adsPresupuestos: next })
  }, [pres]) // eslint-disable-line react-hooks/exhaustive-deps
  const ctx = useMemo(
    () => (hist ? contextoLineas({ r, rows: hist, range, state, cambios: cambiosDePresupuesto(pres, anotados, manuales) }) : {}),
    [hist, pres, anotados, manuales, r, range, state],
  )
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
          <LineCard
            key={l.key}
            l={l}
            c={ctx[l.key]}
            pres={pres}
            hoy={range.until}
            marcadoHoy={manuales.some((m) => m.line === l.key && m.d === range.until)}
            onMarcar={(lista) => marcarCambio(l.key, lista)}
            onDeshacer={() => deshacerCambio(l.key)}
          />
        ))}
      </div>
      {r.sinEtiqueta.n > 0 && (
        <div className="muted small mt-8">
          {r.sinEtiqueta.n === 1 ? 'No se cuenta 1 venta' : `No se cuentan ${fmtNum(r.sinEtiqueta.n)} ventas`} ({fmtARS(r.sinEtiqueta.ars)}) que no {r.sinEtiqueta.n === 1 ? 'vino' : 'vinieron'} de un anuncio
          {r.deML.n === r.sinEtiqueta.n
            ? ' (de Mercado Libre)'
            : r.deML.n > 0
              ? ` (${fmtNum(r.deML.n)} de Mercado Libre; ${r.sinEtiqueta.n - r.deML.n === 1 ? 'la otra' : 'las demás'} nos conocieron por Instagram, TikTok, recomendación u otro lado)`
              : ' (nos conocieron por Instagram, TikTok, recomendación u otro lado)'}
          .
          Tampoco entran en "Cada venta costó", "Cada venta te deja" ni en la comparación antes/después.
        </div>
      )}
    </div>
  )
}

const fecha = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
const TENDENCIA = { mejorando: ['↑ mejorando', 'pos'], empeorando: ['↓ empeorando', 'neg'], parejo: ['→ parejo', ''] }

function LineCard({ l, c, pres, hoy, marcadoHoy, onMarcar, onDeshacer }) {
  // Si la campaña arrancó hace menos días que el período, los "por día" y "por semana" usan los días que estuvo prendida.
  if (c?.dias && c.dias < l.days) {
    const d = c.dias
    const spendPerWeek = (l.spend / d) * 7
    l = { ...l, days: d, spendPerWeek, salesPerWeekNeeded: l.margin > 0 ? spendPerWeek / l.margin : null, salesPerWeekNow: (l.sales / d) * 7 }
  }
  const v = c?.verdict || l.verdict
  const ganancia = l.sales ? l.margin - l.cpa : null
  const pct = v.key === 'subir' ? 20 : v.key === 'bajar' ? -20 : null
  const nuevos = pct !== null ? presupuestosNuevos(pres, l.key, pct) : []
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

      {pct !== null && (
        <div className="rinde-budget">
          <div className="kpi-label">{pct > 0 ? 'Poné en Meta' : 'Bajalo a'}</div>
          {nuevos.length ? (
            nuevos.map((n) =>
              n.compartido ? (
                <div key={n.nombre} className="muted small">
                  {n.nombre} <span className="muted small">(presupuesto de la campaña, hoy {fmtARS(n.hoy)})</span> lo reparte Meta entre esta línea y la otra que
                  también vive ahí: no se puede poner un número distinto para cada una. Subí o bajá el presupuesto total de esa campaña vos mismo según lo que
                  rinda cada una, y dejá que Meta reparta.
                </div>
              ) : (
                <div key={n.nombre} className="row between" style={{ gap: 8 }}>
                  <span>
                    {n.nombre} <span className="muted small">({n.nivel === 'campaña' ? 'presupuesto de la campaña' : 'conjunto'}, hoy {fmtARS(n.hoy)})</span>
                  </span>
                  <strong>{fmtARS(n.nuevo)} por día</strong>
                </div>
              ),
            )
          ) : (
            <div className="row between" style={{ gap: 8 }}>
              <span className="muted small">Gasta hoy {fmtARS(l.spend / l.days)} por día en total</span>
              <strong>{fmtARS(Math.round((l.spend / l.days) * (1 + pct / 100) / 100) * 100)} por día</strong>
            </div>
          )}
          {(() => {
            // Lo compartido no se anota acá: no hay "antes/después" propio de esta línea para un número que
            // en realidad decide Meta repartiendo entre dos. Si viene con registro de actividad de Meta,
            // el cambio real se detecta solo igual (cambiosDePresupuesto). Si no queda nada propio para
            // anotar, no se muestra el botón.
            const propios = nuevos.length ? nuevos.filter((n) => !n.compartido) : [{ nombre: l.label, antes: Math.round(l.spend / l.days), despues: Math.round(((l.spend / l.days) * (1 + pct / 100)) / 100) * 100 }]
            if (!propios.length) return null
            return (
              <div className="row" style={{ gap: 8, marginTop: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                {marcadoHoy ? (
                  <>
                    <span className="small pos">✓ Anotado: la comparación antes/después arranca mañana</span>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={onDeshacer}>
                      Deshacer
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => onMarcar(propios.map((n) => ({ nombre: n.nombre, antes: n.hoy ?? n.antes, despues: n.nuevo ?? n.despues })))}
                  >
                    Ya lo cambié en Meta
                  </button>
                )}
              </div>
            )
          })()}
        </div>
      )}

      {v.key === 'volver' && c?.cambio?.montoAntes ? (
        <div className="rinde-budget">
          <div className="kpi-label">Volvé a</div>
          <div className="row between" style={{ gap: 8 }}>
            <span>
              {c.cambio.nombre} <span className="muted small">(hoy {fmtARS(c.cambio.montoDespues)})</span>
            </span>
            <strong>{fmtARS(c.cambio.montoAntes)} por día</strong>
          </div>
        </div>
      ) : null}

      {c && (
        <div className="rinde-trend">
          <table className="rinde-trend-table">
            <thead>
              <tr>
                <th />
                <th>Gastado</th>
                <th>Ventas</th>
                <th>Ganancia total</th>
                <th>Promedio por día</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Últimos 3 días</td>
                <td>{fmtARS(c.tres.spend)}</td>
                <td>{c.tres.sales}</td>
                <td className={c.tres.ganancia >= 0 ? 'pos' : 'neg'}>{fmtARS(c.tres.ganancia)}</td>
                <td className={c.tres.porDia >= 0 ? 'pos' : 'neg'}>{fmtARS(c.tres.porDia)}</td>
              </tr>
              <tr>
                <td>{c.dias < c.periodoDias ? `Desde que arrancó (${l.days} días)` : `Los ${l.days} días`}</td>
                <td>{fmtARS(l.spend)}</td>
                <td>{l.sales}</td>
                <td className={c.periodo.ganancia >= 0 ? 'pos' : 'neg'}>{fmtARS(c.periodo.ganancia)}</td>
                <td className={c.periodo.porDia >= 0 ? 'pos' : 'neg'}>{fmtARS(c.periodo.porDia)}</td>
              </tr>
            </tbody>
          </table>
          <div className="small mt-8">
            <span className={TENDENCIA[c.tendencia][1]}>{TENDENCIA[c.tendencia][0]}</span>
            <span className="muted"> · el promedio por día es la ganancia total dividida por la cantidad de días</span>
          </div>
          {c.cambio && <Comparacion k={c.cambio} hoy={hoy} onDeshacer={onDeshacer} />}
          {c.edad !== null && c.edad < 7 && <div className="muted small mt-8">La campaña tiene {c.edad} {c.edad === 1 ? 'día' : 'días'}.</div>}
        </div>
      )}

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
          <span className="muted">Ideal (se puede subir presupuesto): cada venta cuesta hasta</span>
          <strong className="pos">{fmtARS(Math.max(0, l.margin * 0.7))}</strong>
        </div>
        <div>
          <span className="muted">Techo: para no perder, cada venta tiene que costar menos de</span>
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

// Antes vs. después de un cambio de presupuesto, con la misma cantidad de días de cada lado.
function Comparacion({ k, hoy, onDeshacer }) {
  const r = k.resultado
  const etiqueta = { mejoro: `✓ Mejoró con`, empeoro: `✗ Empeoró con`, igual: `= Igual que antes de` }
  const verbo = k.subio === false ? 'la bajada' : 'la subida'
  return (
    <div className={`rinde-compara ${r || ''}`}>
      <div className="row between" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'baseline' }}>
        <div className="kpi-label">
          {k.subio === false ? 'Bajaste' : k.subio ? 'Subiste' : 'Cambiaste'} el presupuesto el {fecha(k.d)}
          {k.montoAntes !== null && k.montoDespues !== null && ` (${fmtARS(k.montoAntes)} → ${fmtARS(k.montoDespues)} por día)`}
        </div>
        {k.n > 0 && <strong className={r === 'mejoro' ? 'pos' : r === 'empeoro' ? 'neg' : ''}>{`${etiqueta[r]} ${verbo}`}</strong>}
      </div>
      {k.n === 0 ? (
        <div className="small mt-8 muted">
          La comparación arranca mañana: se compara cada día completo después del cambio contra la misma cantidad de días de antes, con lo que Meta gastó de verdad
          cada día.
          {k.manual && k.d === hoy && (
            <>
              {' '}
              <button type="button" className="btn btn-ghost btn-sm" onClick={onDeshacer}>
                Deshacer
              </button>
            </>
          )}
        </div>
      ) : (
        <>
          <table className="rinde-trend-table mt-8">
            <thead>
              <tr>
                <th />
                <th>Gastado</th>
                <th>Ventas</th>
                <th>Ganancia total</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{k.n} {k.n === 1 ? 'día' : 'días'} antes</td>
                <td>{fmtARS(k.antes.spend)}</td>
                <td>{k.antes.sales}</td>
                <td className={k.antes.ganancia >= 0 ? 'pos' : 'neg'}>{fmtARS(k.antes.ganancia)}</td>
              </tr>
              <tr>
                <td>{k.n} {k.n === 1 ? 'día' : 'días'} después</td>
                <td>{fmtARS(k.despues.spend)}</td>
                <td>{k.despues.sales}</td>
                <td className={k.despues.ganancia >= 0 ? 'pos' : 'neg'}>{fmtARS(k.despues.ganancia)}</td>
              </tr>
            </tbody>
          </table>
          <div className="small mt-8 muted">
            {r === 'igual'
              ? 'Deja lo mismo que antes en la misma cantidad de días.'
              : `Deja ${fmtARS(Math.abs(k.despues.ganancia - k.antes.ganancia))} ${r === 'mejoro' ? 'más' : 'menos'} que antes en la misma cantidad de días.`}{' '}
            Se usa lo que Meta gastó de verdad cada día (no siempre gasta lo mismo). El día del cambio no cuenta (es mitad y mitad){k.incluyeHoy ? '; hoy todavía no terminó, así que puede cambiar' : ''}.
            {k.n < 3 && ' Con menos de 3 días es una primera señal: Meta tarda 3 o 4 días en acomodarse.'}
          </div>
        </>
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
        <li><span className="rinde-mini rinde-verde" /> <strong>Subir 20%:</strong> cada venta cuesta 70% o menos de lo que deja, con 2 ventas o más. Subí de a 20% y esperá 4 días antes de volver a tocar.</li>
        <li><span className="rinde-mini rinde-amarillo" /> <strong>Mantener:</strong> cada venta cuesta menos de lo que deja, pero con poco margen (o hay una sola venta).</li>
        <li><span className="rinde-mini rinde-naranja" /> <strong>Bajar 20%:</strong> cada venta cuesta entre 1 y 1,5 veces lo que deja, o gastó más de una venta sin vender nada.</li>
        <li><span className="rinde-mini rinde-naranja" /> <strong>Volver al anterior:</strong> después de una subida deja menos plata por día que antes, aunque siga en positivo.</li>
        <li><span className="rinde-mini rinde-rojo" /> <strong>Pausar:</strong> cada venta cuesta más de 1,5 veces lo que deja, o gastó lo de 2 ventas sin vender nada.</li>
        <li><span className="rinde-mini rinde-gris" /> <strong>Esperar:</strong> todavía gastó menos de lo que deja una venta. Es pronto: Meta necesita unos días para aprender.</li>
      </ul>
      <p>
        <strong>Para no engañarse:</strong> nunca dice bajar si los últimos 3 días dejaron ganancia (el promedio de 7 días arrastra los días en que Meta todavía aprendía), si hay
        menos de 5 ventas, o si la campaña tiene menos de una semana. Después de un cambio de presupuesto no recomienda nada por 4 días (“Esperando que Meta se acomode”).
        Una subida se juzga por la <strong>ganancia total por día</strong> antes y después, no por el costo por venta: al subir, cada venta suele costar un poco más, pero si
        entran más ventas, deja más plata. Cuando dice subir o bajar 20%, te muestra el presupuesto diario exacto para poner en Meta.
      </p>
      <p className="muted small">Cambiá el período arriba (7, 14 o 30 días). Con 7 días se ve lo último; con 30, hay más ventas y el número es más confiable.</p>
    </div>
  )
}
