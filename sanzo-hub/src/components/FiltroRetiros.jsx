// Filtro de los retiros en persona, igual en Ventas → Retiros y en 4 Avisar → Retiros en persona:
// por punto de retiro (Scalabrini / Moldes) y por estado (falta retirar / todos). Se recuerda en esta compu.
// Santino, 2026-12-12: "que sea más fácil y lindo ese apartado".
import { useState } from 'react'
import { PUNTOS_RETIRO } from '../lib/entrega.js'

const CLAVE = 'sanzo_filtro_retiros'
const PUNTOS = [
  { value: '', label: 'Los dos' },
  { value: 'scalabrini', label: 'Scalabrini' },
  { value: 'moldes', label: 'Moldes' },
]

/** Dónde lo retira: el punto que eligió en la web; en las ventas a mano, lo que diga "A dónde va". */
export function puntoDe(g) {
  const p = g.pedido?.cliente?.puntoRetiro
  if (p && PUNTOS_RETIRO[p]) return p
  const t = `${g.destino?.linea || ''} ${g.lineas?.map((s) => s.destino || '').join(' ') || ''}`
  if (/moldes/i.test(t)) return 'moldes'
  if (/scalabrini/i.test(t)) return 'scalabrini'
  return ''
}

const leer = () => {
  try {
    return { punto: '', estado: 'falta', ...JSON.parse(localStorage.getItem(CLAVE) || '{}') }
  } catch {
    return { punto: '', estado: 'falta' }
  }
}

/** [filtro, setFiltro, aplicar(lista)]. `aplicar` deja los del punto y estado elegidos. */
export function useFiltroRetiros() {
  const [f, setF] = useState(leer)
  const cambiar = (patch) =>
    setF((prev) => {
      const next = { ...prev, ...patch }
      try {
        localStorage.setItem(CLAVE, JSON.stringify(next))
      } catch {
        // sin localStorage: queda solo en esta pestaña
      }
      return next
    })
  const aplicar = (lista) => lista.filter((g) => (!f.punto || puntoDe(g) === f.punto) && (f.estado === 'todos' || !g.retiradoEl))
  return [f, cambiar, aplicar]
}

/** Las dos tiras de botones, con cuántos hay en cada una. `lista`: todos los retiros (sin filtrar). */
export default function FiltroRetiros({ filtro, onCambio, lista }) {
  const delPunto = (p) => lista.filter((g) => !p || puntoDe(g) === p)
  const base = delPunto(filtro.punto)
  const faltan = base.filter((g) => !g.retiradoEl).length
  return (
    <div className="filtro-retiros">
      <div className="filtro-retiros-grupo">
        <span className="filtro-retiros-titulo">Dónde</span>
        {PUNTOS.map((p) => {
          const n = delPunto(p.value).filter((g) => filtro.estado === 'todos' || !g.retiradoEl).length
          return (
            <button key={p.value} type="button" className={`filtro-retiros-chip ${filtro.punto === p.value ? 'on' : ''}`} onClick={() => onCambio({ punto: p.value })}>
              {p.label} <span className="filtro-retiros-n">{n}</span>
            </button>
          )
        })}
      </div>
      <div className="filtro-retiros-grupo">
        <span className="filtro-retiros-titulo">Mostrar</span>
        <button type="button" className={`filtro-retiros-chip ${filtro.estado !== 'todos' ? 'on' : ''}`} onClick={() => onCambio({ estado: 'falta' })}>
          Falta retirar <span className="filtro-retiros-n">{faltan}</span>
        </button>
        <button type="button" className={`filtro-retiros-chip ${filtro.estado === 'todos' ? 'on' : ''}`} onClick={() => onCambio({ estado: 'todos' })}>
          Todos <span className="filtro-retiros-n">{base.length}</span>
        </button>
      </div>
    </div>
  )
}
