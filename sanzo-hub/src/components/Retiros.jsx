import { useState } from 'react'
import { IconCheck, IconPrinter } from './ui/Icons.jsx'
import { fmtDate } from '../utils/format.js'
import { ChipCobro, NotasPedido } from '../lib/cobro.jsx'

// Los que retiran en persona: se eligen cuáles y salen todas las etiquetas juntas, una tras otra,
// igual que en Rótulos. Renzo, 2026-12-10.

const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')
const queLleva = (g) => g.items.map((it) => `${it.cant > 1 ? `${it.cant}× ` : ''}${it.nombre}`).join(' · ')

/**
 * `lista`: las compras que retiran y todavía no se retiraron.
 * `onImprimir(cuales)`: arma el PDF con las etiquetas (y las marca impresas). `armando`: mientras se arma.
 */
export default function Retiros({ lista, onImprimir, armando }) {
  const [elegidos, setElegidos] = useState(null) // null → las que todavía no tienen la etiqueta impresa
  const marcados = elegidos ?? new Set(lista.filter((g) => !g.etiquetaRetiro).map((g) => g.key))
  const aImprimir = lista.filter((g) => marcados.has(g.key))
  const todos = lista.length > 0 && aImprimir.length === lista.length

  const alternar = (g) => {
    const s = new Set(marcados)
    if (s.has(g.key)) s.delete(g.key)
    else s.add(g.key)
    setElegidos(s)
  }
  const alternarTodos = () => setElegidos(new Set(todos ? [] : lista.map((g) => g.key)))
  const imprimir = async () => {
    await onImprimir(aImprimir)
    setElegidos(new Set())
  }

  if (!lista.length) return null

  return (
    <div className="rotulos rotulos-retiro">
      <div className="rotulos-cabeza">
        <input type="checkbox" className="rotulo-check" checked={todos} onChange={alternarTodos} title={todos ? 'No elegir ninguna' : 'Elegir todas'} />
        <div style={{ flex: 1 }}>
          <b>🛍 Etiquetas de retiro · para armar las bolsas de los que pasan a buscar</b> <span className="muted small">Son nuestras (no van al Correo). Elegí cuáles imprimir: salen todas juntas, una tras otra, en la térmica.</span>
        </div>
        <button className="btn btn-primary btn-sm" disabled={armando || !aImprimir.length} onClick={imprimir}>
          <IconPrinter /> {armando ? 'Armando PDF…' : aImprimir.length ? `Imprimir ${aImprimir.length === 1 ? '1 etiqueta' : `${aImprimir.length} etiquetas`}` : 'Elegí cuáles imprimir'}
        </button>
      </div>

      <div className="rotulos-lista">
        {lista.map((g) => (
          <label key={g.key} className={`rotulo ${g.etiquetaRetiro ? 'impreso' : ''}`}>
            <input type="checkbox" className="rotulo-check" checked={marcados.has(g.key)} onChange={() => alternar(g)} title="Imprimir esta" />
            <div className="rotulo-quien">
              <b>{quien(g)}</b>
              {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
              <ChipCobro g={g} grande />
              {g.etiquetaRetiro && (
                <span className="rotulo-impreso">
                  <IconCheck /> Impresa {fmtDate(g.etiquetaRetiro).slice(0, 5)}
                </span>
              )}
              <div className="muted small">
                {queLleva(g)}
                {g.despachada ? ' · Listo p/ retirar' : ' · Sin terminar'}
              </div>
              <NotasPedido g={g} />
            </div>
          </label>
        ))}
      </div>
    </div>
  )
}
