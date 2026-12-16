// Ventana de «Rehacer pedido»: muestra lo que se perdió (envío, material, packaging) antes de descontarlo de la ganancia.
// `soloPerdida`: el pedido ya está en Pendientes (se volvió a mano); solo se anota la pérdida.
import { useState } from 'react'
import { Modal, Field, MoneyInput } from './ui/Primitives.jsx'
import { fmtARS } from '../utils/format.js'

const num = (v) => Number(v) || 0

export default function RehacerPedido({ g, sugerida, soloPerdida, onClose, onConfirm }) {
  const [f, setF] = useState(sugerida)
  const [conMaterial, setConMaterial] = useState(true)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const final = { envio: num(f.envio), material: conMaterial ? num(f.material) : 0, packaging: num(f.packaging), conMaterial }
  const total = final.envio + final.material + final.packaging
  const quien = g.nombre || (g.handle ? `@${g.handle}` : 'este cliente')
  return (
    <Modal open onClose={onClose} title={soloPerdida ? `Descontar lo perdido de ${quien}` : `¿Rehacer el pedido de ${quien}?`} size="narrow">
      <p className="muted" style={{ marginBottom: 12 }}>
        {soloPerdida
          ? 'El pedido sigue donde está, no se toca nada más. Lo que se perdió la primera vez se descuenta de la ganancia.'
          : 'Vuelve a 1 Pendientes con todo: personalización, dirección y las imágenes listas para grabar. No se cobra de nuevo. Lo que se perdió la primera vez se descuenta de la ganancia.'}
      </p>
      <label className="checkbox" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={conMaterial} onChange={(e) => setConMaterial(e.target.checked)} />
        Se perdió el material (destildalo si volvió sano y lo mandás de nuevo)
      </label>
      <div className="form-grid">
        <Field label="Envío perdido" hint={num(sugerida.envio) ? 'Según lo que pagó el cliente o la tarifa del Correo' : 'No sé cuánto salió: ponelo a mano'}>
          <MoneyInput value={f.envio} onChange={set('envio')} />
        </Field>
        <Field label="Material">
          <MoneyInput value={conMaterial ? f.material : 0} onChange={set('material')} disabled={!conMaterial} />
        </Field>
        <Field label="Packaging">
          <MoneyInput value={f.packaging} onChange={set('packaging')} />
        </Field>
      </div>
      <p style={{ margin: '12px 0' }}>
        Se descuenta de la ganancia de hoy: <b className="neg">{fmtARS(total)}</b>
      </p>
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            onConfirm(final)
            onClose()
          }}
        >
          {soloPerdida ? 'Descontar' : 'Sí, rehacer'}
        </button>
      </div>
    </Modal>
  )
}
