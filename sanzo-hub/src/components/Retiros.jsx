import { useState } from 'react'
import { IconCheck, IconPrinter, IconX } from './ui/Icons.jsx'
import { useApp } from '../context/AppContext.jsx'
import { fmtDate } from '../utils/format.js'
import { NotasPedido } from '../lib/cobro.jsx'
import { useArrastrarTildar } from '../lib/arrastrarTildar.js'

// Los que retiran en persona: se eligen cuáles y salen todas las etiquetas juntas, una tras otra,
// igual que en Rótulos. Renzo, 2026-12-10.

const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')
const queLleva = (g) => g.items.map((it) => `${it.cant > 1 ? `${it.cant}× ` : ''}${it.nombre}`).join(' · ')

/**
 * `lista`: las compras que retiran y todavía no se retiraron.
 * `onImprimir(cuales)`: arma el PDF con las etiquetas (y las marca impresas). `armando`: mientras se arma.
 */
export default function Retiros({ lista: todas, onImprimir, armando, onCambio }) {
  const { notify } = useApp()
  // La X saca la etiqueta de esta lista (como en Rótulos de envío). Santino, 2026-12-12.
  const lista = todas.filter((g) => !g.etiquetaOculta)
  // Minimizar el bloque (se recuerda en esta compu). Santino, 2026-12-13.
  const [chico, setChico] = useState(() => localStorage.getItem('sanzo_etiquetas_retiro_min') === '1')
  const alternarChico = () => {
    setChico((v) => {
      localStorage.setItem('sanzo_etiquetas_retiro_min', v ? '0' : '1')
      return !v
    })
  }
  const sacar = (g) => {
    onCambio(g, { etiquetaOculta: true })
    notify(`${quien(g)} salió de la lista de etiquetas`)
  }
  const [elegidos, setElegidos] = useState(null) // null → las que todavía no tienen la etiqueta impresa
  const marcados = elegidos ?? new Set(lista.filter((g) => !g.etiquetaRetiro).map((g) => g.key))
  const aImprimir = lista.filter((g) => marcados.has(g.key))
  const todos = lista.length > 0 && aImprimir.length === lista.length

  // Tildar varias arrastrando el mouse por las filas.
  const { fila, casilla } = useArrastrarTildar(
    (key) => marcados.has(key),
    (key, si) =>
      setElegidos((prev) => {
        const s = new Set(prev ?? marcados)
        if (si) s.add(key)
        else s.delete(key)
        return s
      }),
  )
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
        <button type="button" className="btn btn-ghost btn-sm" onClick={alternarChico} title={chico ? 'Mostrar la lista' : 'Minimizar'}>
          {chico ? `Mostrar (${lista.length})` : 'Minimizar'}
        </button>
        <button className="btn btn-primary btn-sm" disabled={armando || !aImprimir.length} onClick={imprimir}>
          <IconPrinter /> {armando ? 'Armando PDF…' : aImprimir.length ? `Imprimir ${aImprimir.length === 1 ? '1 etiqueta' : `${aImprimir.length} etiquetas`}` : 'Elegí cuáles imprimir'}
        </button>
      </div>

      {!chico && <div className="rotulos-lista">
        {lista.map((g) => (
          <label key={g.key} className={`rotulo ${g.etiquetaRetiro ? 'impreso' : ''}`} {...fila(g.key)}>
            <input type="checkbox" className="rotulo-check" checked={marcados.has(g.key)} {...casilla(g.key)} title="Imprimir esta (o arrastrá por varias)" />
            <div className="rotulo-quien">
              <b>{quien(g)}</b>
              {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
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
            <button type="button" className="btn btn-icon" onClick={(e) => { e.preventDefault(); sacar(g) }} aria-label="Sacar de la lista" title="Sacar de la lista (ya no hace falta imprimirla)">
              <IconX />
            </button>
          </label>
        ))}
      </div>}
    </div>
  )
}
