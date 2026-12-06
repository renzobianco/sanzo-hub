// Globitos del cumplemes (pedido de Santino, 5 dic 2026): cada mes, el mismo día que se fundó Sanzo (el 28),
// salen globitos la primera vez que cada socio entra al hub ese día. Después no vuelven a salir hasta el mes siguiente.
import { useEffect, useMemo, useState } from 'react'
import { SANZO_FOUNDED_DATE } from '../data/defaults.js'
import { todayISO } from '../utils/format.js'

const COLORES = ['#e8a33d', '#d9603b', '#5f8a4a', '#3b82f6', '#c25b9e', '#f2c94c', '#956037']

export default function Globitos({ user }) {
  const today = todayISO()
  const meses = useMemo(() => {
    const [fy, fm, fd] = SANZO_FOUNDED_DATE.split('-').map(Number)
    const [y, m, d] = today.split('-').map(Number)
    if (d !== fd) return 0
    return (y - fy) * 12 + (m - fm)
  }, [today])
  const clave = `sanzo_globitos_${today}_${user || ''}`
  const [ver, setVer] = useState(() => meses > 0 && !localStorage.getItem(clave))

  useEffect(() => {
    if (!ver) return
    localStorage.setItem(clave, '1')
    const t = setTimeout(() => setVer(false), 9000)
    return () => clearTimeout(t)
  }, [ver, clave])

  const globos = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: Math.random() * 96,
        delay: Math.random() * 2.2,
        dur: 5 + Math.random() * 2.5,
        size: 38 + Math.random() * 26,
        color: COLORES[i % COLORES.length],
        sway: (Math.random() - 0.5) * 80,
      })),
    [],
  )
  if (!ver) return null
  const anios = Math.floor(meses / 12)
  const texto = meses % 12 === 0 ? `¡Sanzo cumple ${anios} ${anios === 1 ? 'año' : 'años'}! 🎉` : `¡Sanzo cumple ${meses} ${meses === 1 ? 'mes' : 'meses'}! 🎉`
  return (
    <div className="globitos" onClick={() => setVer(false)} title="Tocá para cerrar">
      <div className="globitos-texto">{texto}</div>
      {globos.map((g, i) => (
        <span key={i} className="globito" style={{ left: `${g.left}%`, animationDelay: `${g.delay}s`, animationDuration: `${g.dur}s`, '--sway': `${g.sway}px`, width: g.size, height: g.size * 1.2, background: g.color, color: g.color }} />
      ))}
    </div>
  )
}
