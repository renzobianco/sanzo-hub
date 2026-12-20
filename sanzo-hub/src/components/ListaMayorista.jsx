// Verano 2027: venta mayorista de lo que no se vendió. Arma la lista con precio mayorista (un % menos que el de la web),
// avisa si alguno queda por debajo del costo y la copia lista para mandar por WhatsApp a locales y veterinarias.
// El % y el mínimo quedan guardados en settings.mayorista.
import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { fmtARS, fmtNum } from '../utils/format.js'

const redondear = (n) => Math.round(n / 100) * 100

export default function ListaMayorista() {
  const { state, updateSettings, notify } = useApp()
  const { products, settings } = state
  const rate = Number(settings.exchangeRate) || 0
  const conf = { descuento: 20, minimo: 6, ...(settings.mayorista || {}) }
  const [abierta, setAbierta] = useState(false)

  const filas = useMemo(
    () =>
      products
        .filter((p) => !p.isKit && Number(p.stock) > 0 && Number(p.priceARS) > 0)
        .map((p) => {
          const costo = (Number(p.costUSD) || 0) * rate
          const mayorista = redondear(Number(p.priceARS) * (1 - conf.descuento / 100))
          return { p, costo, mayorista, ganancia: mayorista - costo }
        })
        .sort((a, b) => Number(b.p.stock) - Number(a.p.stock)),
    [products, rate, conf.descuento],
  )

  const guardar = (cambio) => updateSettings({ mayorista: { ...conf, ...cambio } })

  const texto = [
    '¡Hola! Te paso la lista mayorista de Sanzo 🐾',
    ...filas.filter((f) => f.ganancia > 0).map((f) => `• ${f.p.name}: ${fmtARS(f.mayorista)}`),
    `Compra mínima: ${conf.minimo} unidades (se pueden combinar). Precios por unidad.`,
    '¿Te interesa algo? Te lo armamos 🤎',
  ].join('\n')

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
      notify('Lista mayorista copiada: pegala en WhatsApp')
    } catch {
      notify('No se pudo copiar, seleccioná el texto a mano')
    }
  }

  const bajoCosto = filas.filter((f) => f.ganancia <= 0)
  // Hasta qué % se puede bajar sin que ninguno quede a pérdida (el de menos margen manda).
  const descuentoMaximo = filas.length
    ? Math.floor(Math.min(...filas.map((f) => (1 - f.costo / Number(f.p.priceARS)) * 100)))
    : 0

  return (
    <div className="card mb-16">
      <div className="card-head" style={{ marginBottom: abierta ? 12 : 0 }}>
        <div>
          <div className="card-title">Lista mayorista</div>
          <div className="card-sub">Lo que queda en stock, con precio para locales y veterinarias. Se copia lista para WhatsApp.</div>
        </div>
        <button type="button" className="btn btn-soft btn-sm" onClick={() => setAbierta((a) => !a)}>
          {abierta ? 'Cerrar' : 'Armar lista'}
        </button>
      </div>
      {abierta && (
        <>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
            <label className="small">
              Descuento sobre el precio de la web{' '}
              <input className="input" type="number" min="0" max="90" value={conf.descuento} onChange={(e) => guardar({ descuento: Math.min(90, Math.max(0, Number(e.target.value) || 0)) })} style={{ width: 80 }} /> %
            </label>
            <label className="small">
              Compra mínima{' '}
              <input className="input" type="number" min="1" value={conf.minimo} onChange={(e) => guardar({ minimo: Math.max(1, Number(e.target.value) || 1) })} style={{ width: 80 }} /> unidades
            </label>
          </div>
          {filas.length > 0 && (
            <div className="small muted" style={{ marginBottom: 8 }}>
              Para que todo deje ganancia, el descuento máximo es <strong>{Math.max(0, descuentoMaximo)}%</strong>.
            </div>
          )}
          {filas.length === 0 ? (
            <div className="muted small">No hay productos con stock y precio cargado.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th>Quedan</th>
                    <th>Web</th>
                    <th>Mayorista</th>
                    <th>Ganancia por unidad</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((f) => (
                    <tr key={f.p.id}>
                      <td>{f.p.name}</td>
                      <td>{fmtNum(f.p.stock)}</td>
                      <td>{fmtARS(f.p.priceARS)}</td>
                      <td><strong>{fmtARS(f.mayorista)}</strong></td>
                      <td style={{ color: f.ganancia > 0 ? undefined : 'var(--terra)' }}>{fmtARS(f.ganancia)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {bajoCosto.length > 0 && (
            <div className="small" style={{ color: 'var(--terra)', marginTop: 8 }}>
              Quedan afuera de la lista porque con este descuento no cubren el costo: {bajoCosto.map((f) => f.p.name).join(', ')}.
            </div>
          )}
          <pre className="small" style={{ whiteSpace: 'pre-wrap', background: 'var(--surface-2, #f6f1ea)', padding: 12, borderRadius: 10, marginTop: 12 }}>{texto}</pre>
          <button type="button" className="btn btn-primary btn-sm" onClick={copiar}>
            Copiar para WhatsApp
          </button>
        </>
      )}
    </div>
  )
}
