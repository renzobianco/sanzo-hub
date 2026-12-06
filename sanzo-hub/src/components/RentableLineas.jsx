// ¿Es rentable? por línea (Chapitas / Kit y otros): barra verde/amarilla/roja con el costo por compra real
// contra lo ideal (70 %) y lo máximo (lo que deja una venta). Se usa en Ads y en el Inicio (Inversión recuperada).
import { useMemo } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { fmtARS, fmtNum } from '../utils/format.js'
import { summarize } from '../lib/meta.js'
import { analyzeAds } from '../lib/rinde.js'

// Anuncios con su resumen, a partir de lo que devuelve /api/meta?tipo=ads.
export function adsDesdeMeta(data) {
  const thumbs = Object.fromEntries((data?.ads || []).map((a) => [a.id, a]))
  const thumbByName = Object.fromEntries((data?.ads || []).filter((a) => a.creative?.thumbnail_url).map((a) => [a.name, a.creative.thumbnail_url]))
  return (data?.byAd || [])
    .map((r) => ({ id: r.ad_id, name: r.ad_name, campaign: r.campaign_name, adset: r.adset_name, adsetId: r.adset_id, status: thumbs[r.ad_id]?.effective_status, thumb: thumbs[r.ad_id]?.creative?.thumbnail_url || thumbByName[r.ad_name], s: summarize(r) }))
    .sort((a, b) => b.s.spend - a.s.spend)
}

export default function RentableLineas({ ads, range, compacto = false }) {
  const { state } = useApp()
  const r = useMemo(() => analyzeAds({ ads, range, state }), [ads, range, state])
  if (!r.lines.length) return null
  const plata = (v) => fmtARS(Math.round(v)).replace(/,00$/, '')
  return (
    <div className={compacto ? 'rentable-compacto' : 'rentable-grid'}>
      {r.lines.map((l) => {
        const techo = Math.max(0, l.margin)
        const ideal = techo * 0.7
        const ganancia = l.sales * l.margin - l.spend
        const estado =
          l.cpa === null
            ? l.spend < techo
              ? ['Muy pronto', 'gris', 'Todavía gastó menos de lo que deja una venta.']
              : ['Pierde plata', 'rojo', `Gastó ${plata(l.spend)} y no hubo ventas.`]
            : l.cpa <= ideal
              ? ['Rentable', 'verde', 'Se puede subir presupuesto.']
              : l.cpa <= techo
                ? ['Justo', 'amarillo', 'Gana, pero poco por venta. Mantener.']
                : ['Pierde plata', 'rojo', 'Cada compra cuesta más de lo que deja.']
        const pos = l.cpa === null ? 0 : Math.min(100, (l.cpa / (techo * 1.5 || 1)) * 100)
        const barra = (
          <div className="rentable-barra" title="Verde: ideal · Amarillo: justo · Rojo: pierde">
            <span style={{ width: `${(0.7 / 1.5) * 100}%` }} className="z-verde" />
            <span style={{ width: `${(0.3 / 1.5) * 100}%` }} className="z-amarillo" />
            <span style={{ width: `${(0.5 / 1.5) * 100}%` }} className="z-rojo" />
            {l.cpa !== null && <i style={{ left: `${pos}%` }} />}
          </div>
        )
        // Versión chica para el Inicio: 3 renglones, el resto en el globito.
        if (compacto)
          return (
            <div
              key={l.key}
              className="rentable-mini"
              title={`${fmtNum(l.sales)} ${l.sales === 1 ? 'compra' : 'compras'} · ${plata(l.spend)} gastado. ${estado[2]}${l.sales > 0 ? ` ${ganancia >= 0 ? 'Ganancia' : 'Pérdida'} del período: ${plata(Math.abs(ganancia))}` : ''}`}
            >
              <div className="rentable-mini-fila">
                <span className="strong">{l.label}</span>
                <span className="rentable-mini-cpa">{l.cpa === null ? '—' : plata(l.cpa)}<span className="muted"> c/compra</span></span>
                <span className={`rentable-estado ${estado[1]}`}>{estado[0]}</span>
              </div>
              {barra}
              <div className="rentable-mini-lim muted">
                <span>Ideal {plata(ideal)}</span>
                <span>Máx {plata(techo)}</span>
              </div>
            </div>
          )
        return (
          <div key={l.key} className={`rentable-linea ${estado[1]}`}>
            <div className="row between">
              <div className="strong">{l.label}</div>
              <span className={`rentable-estado ${estado[1]}`}>{estado[0]}</span>
            </div>
            <div className="rentable-cpa">
              {l.cpa === null ? '—' : plata(l.cpa)}
              <span className="muted small"> por compra · {fmtNum(l.sales)} {l.sales === 1 ? 'compra' : 'compras'} · {plata(l.spend)} gastado</span>
            </div>
            {barra}
            <div className="rentable-limites small">
              <span>Ideal: hasta <b>{plata(ideal)}</b></span>
              <span>Máximo: <b>{plata(techo)}</b></span>
            </div>
            <div className="small mt-8">
              <span className="muted">{estado[2]} </span>
              {l.sales > 0 && <span className={ganancia >= 0 ? 'pos' : 'neg'}>{ganancia >= 0 ? 'Ganancia' : 'Pérdida'} del período: {plata(Math.abs(ganancia))}</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
