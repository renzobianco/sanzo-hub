// Festejo dorado cuando el neto de hoy supera al mejor día de la historia. Sale recién de noche (a la mañana
// todavía falta casi todo el gasto en publicidad y el récord puede no ser real), una vez por día en cada
// compu. Para verlo sin hacer récord: agregar ?festejo a la dirección.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { fmtARS, fmtDate } from '../utils/format.js'

// Clave nueva: así un festejo que haya salido a la mañana no tapa el de la noche.
const LS = 'sanzo_record_festejado_noche'
const DESDE_HORA = 21
const prueba = new URLSearchParams(window.location.search).has('festejo')
const yaSeFestejo = (hoy) => {
  try {
    return localStorage.getItem(LS) === hoy
  } catch {
    return false
  }
}

const papelitos = () =>
  Array.from({ length: 90 }, (_, i) => ({
    id: i,
    style: {
      left: `${Math.random() * 100}%`,
      width: `${6 + Math.random() * 8}px`,
      height: `${8 + Math.random() * 12}px`,
      background: ['#ffd76a', '#f4b731', '#fff0b8', '#c9921e'][i % 4],
      animationDelay: `${Math.random() * 2.5}s`,
      animationDuration: `${2.8 + Math.random() * 2.6}s`,
    },
  }))

/** `neto`: el de hoy. `anterior`: { neto, date } del mejor día antes de hoy. `esRecord`: si hoy lo pasó. */
export default function FestejoRecord({ hoy, neto, anterior, esRecord }) {
  const [cerrado, setCerrado] = useState(() => !prueba && yaSeFestejo(hoy))
  const [confeti] = useState(papelitos)
  // La hora se mira al entrar al Inicio, que es cuando se trae la publicidad actualizada.
  const [deNoche] = useState(() => new Date().getHours() >= DESDE_HORA)
  const mostrar = !cerrado && !!anterior && ((esRecord && deNoche) || prueba)

  useEffect(() => {
    if (!mostrar || prueba) return
    try {
      localStorage.setItem(LS, hoy)
    } catch {
      /* sin almacenamiento: se vuelve a ver al recargar */
    }
  }, [mostrar, hoy])

  if (!mostrar) return null
  return createPortal(
    <div className="festejo" role="dialog" aria-label="Nuevo récord de ganancia en un día" onClick={() => setCerrado(true)}>
      {confeti.map((p) => (
        <i key={p.id} className="festejo-papel" style={p.style} aria-hidden="true" />
      ))}
      <div className="festejo-carta">
        <div className="festejo-copa" aria-hidden="true">🏆</div>
        <div className="festejo-titulo">¡Récord histórico!</div>
        <div className="festejo-monto">{fmtARS(neto)}</div>
        <div className="festejo-sub">de ganancia neta hoy. Nunca habían hecho tanto en un día.</div>
        <div className="festejo-antes">
          El récord anterior era {fmtARS(anterior.neto)} ({fmtDate(anterior.date)})
        </div>
        <button type="button">¡Vamos! 🐾</button>
      </div>
    </div>,
    document.body,
  )
}
