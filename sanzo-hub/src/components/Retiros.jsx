import { useState } from 'react'
import { IconCheck, IconPrinter } from './ui/Icons.jsx'
import { fmtDate } from '../utils/format.js'
import { ChipCobro, NotasPedido } from '../lib/cobro.jsx'
import { useArrastrarTildar } from '../lib/arrastrarTildar.js'

// Los que retiran en persona: se eligen cuáles y salen todas las etiquetas juntas, una tras otra,
// igual que en Rótulos. Renzo, 2026-12-10.

const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')
const queLleva = (g) => g.items.map((it) => `${it.cant > 1 ? `${it.cant}× ` : ''}${it.nombre}`).join(' · ')

/**
 * `lista`: las compras que retiran y todavía no se retiraron.
 * `onImprimir(cuales)`: arma el PDF con las etiquetas (y las marca impresas). `armando`: mientras se arma.
 */
export default function Retiros({ lista: todas, onImprimir, armando }) {
  // Ocultar las que ya tienen la etiqueta impresa (se recuerda en esta compu). Santino, 2026-12-12.
  const [ocultar, setOcultar] = useState(() => localStorage.getItem('sanzo_retiros_ocultar_impresas') === '1')
  const alternarOcultar = () => {
    const v = !ocultar
    setOcultar(v)
    localStorage.setItem('sanzo_retiros_ocultar_impresas', v ? '1' : '0')
  }
  const impresas = todas.filter((g) => g.etiquetaRetiro).length
  const lista = ocultar ? todas.filter((g) => !g.etiquetaRetiro) : todas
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

  if (!todas.length) return null

  return (
    <div className="rotulos rotulos-retiro">
      <div className="rotulos-cabeza">
        <input type="checkbox" className="rotulo-check" checked={todos} onChange={alternarTodos} title={todos ? 'No elegir ninguna' : 'Elegir todas'} />
        <div style={{ flex: 1 }}>
          <b>🛍 Etiquetas de retiro · para armar las bolsas de los que pasan a buscar</b> <span className="muted small">Son nuestras (no van al Correo). Elegí cuáles imprimir: salen todas juntas, una tras otra, en la térmica.</span>
        </div>
        {impresas > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={alternarOcultar} title="Esconder o mostrar las etiquetas que ya imprimiste">
            {ocultar ? `Mostrar las ${impresas} impresas` : `Ocultar las ${impresas} impresas`}
          </button>
        )}
        <button className="btn btn-primary btn-sm" disabled={armando || !aImprimir.length} onClick={imprimir}>
          <IconPrinter /> {armando ? 'Armando PDF…' : aImprimir.length ? `Imprimir ${aImprimir.length === 1 ? '1 etiqueta' : `${aImprimir.length} etiquetas`}` : 'Elegí cuáles imprimir'}
        </button>
      </div>

      {!lista.length && <div className="muted small" style={{ padding: '8px 4px' }}>Ya imprimiste todas.</div>}
      <div className="rotulos-lista">
        {lista.map((g) => (
          <label key={g.key} className={`rotulo ${g.etiquetaRetiro ? 'impreso' : ''}`} {...fila(g.key)}>
            <input type="checkbox" className="rotulo-check" checked={marcados.has(g.key)} {...casilla(g.key)} title="Imprimir esta (o arrastrá por varias)" />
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
