// «+ Agregar chapita» de un pedido: la que se arregló por chat o quedó afuera (ej. la 3ª del 3x2). Queda como una más
// del pedido, dibujada igual que las otras, y cuenta en el stock y en los costos. Antes iba en una nota y se perdía (2026-12-16).
import { useState } from 'react'
import { Modal, Field, MoneyInput } from './ui/Primitives.jsx'
import { FORMAS, LETRAS, VistaChapita } from './ItemPedido.jsx'
import { leerLetra, letraLightburn } from '../lib/letrasLaser.js'
import { chapitaExtra } from '../lib/chapitaExtra.js'

const limpio = (t) => t.replace(/\s*·\s*/g, ' ').trim()

export default function AgregarChapita({ g, onClose, onGuardar }) {
  // Arranca con la forma y la letra de las otras chapitas del pedido.
  const partes = g.items.flatMap((it) => String(it.opcion || '').split(' · '))
  const [f, setF] = useState({
    forma: partes.find((x) => FORMAS.includes(x)) || FORMAS[0],
    letra: leerLetra(partes.find((x) => x.startsWith('Letra '))).letra || 'Moderna',
    nombre: '',
    tel: '',
    atras: '',
    precio: '',
  })
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const listo = !!(limpio(f.nombre) || limpio(f.tel) || limpio(f.atras))
  const guardar = (e) => {
    e.preventDefault()
    if (!listo) return
    onGuardar(chapitaExtra(g, { ...f, nombre: limpio(f.nombre), tel: limpio(f.tel), atras: limpio(f.atras) }))
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={`Agregar chapita a ${g.nombre || 'este pedido'}`}>
      <form onSubmit={guardar}>
        {g.nota && (
          <p className="muted" style={{ whiteSpace: 'pre-line', marginBottom: 12 }}>
            <b>Nota del pedido:</b> {g.nota}
          </p>
        )}
        <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
          <VistaChapita forma={f.forma} nombre={f.nombre} tel={f.tel} letra={f.letra} alto={170} maxAncho={160} />
          <div className="form-grid" style={{ flex: 1, minWidth: 240 }}>
            <Field label="Nombre">
              <input className="input" autoFocus value={f.nombre} onChange={set('nombre')} placeholder="Tal cual va grabado" />
            </Field>
            <Field label="Teléfono">
              <input className="input" value={f.tel} onChange={set('tel')} placeholder="Tal cual va grabado" />
            </Field>
            <Field label="Forma">
              <select className="select" value={f.forma} onChange={set('forma')}>
                {FORMAS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Letra">
              <select className="select" value={f.letra} onChange={set('letra')}>
                {Object.keys(LETRAS).map((x) => (
                  <option key={x} value={x}>
                    {letraLightburn(x)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Atrás (opcional)">
              <input className="input" value={f.atras} onChange={set('atras')} />
            </Field>
            <Field label="Cobrado aparte" hint="0 si es la gratis del 3x2">
              <MoneyInput value={f.precio} onChange={set('precio')} placeholder="0" />
            </Field>
          </div>
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={!listo}>
            Agregar al pedido
          </button>
        </div>
      </form>
    </Modal>
  )
}
