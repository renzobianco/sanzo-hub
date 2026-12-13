// Estado de cada envío en Fácil Uno (api/seguimiento). Se consulta al abrir Ventas, para que los problemas se vean
// sin tener que entrar a ningún paso. Los que ya llegaron se marcan solos como Entregado.
import { useEffect, useRef, useState } from 'react'
import { llegoBien, leerFecha } from './problemasEnvio.js'

const TANDA = 40 // máximo por consulta (api/seguimiento.js)

export const enViaje = (g) => g.despachada && !g.entregada && !g.destino?.retira && !!g.seguimientoFacil

export function useEstadosEnvio(compras, onLlegaron) {
  const [estados, setEstados] = useState({})
  const pedidos = useRef(new Set())
  const alLlegar = useRef(onLlegaron)
  useEffect(() => {
    alLlegar.current = onLlegaron
  })
  useEffect(() => {
    const lista = compras.filter((g) => enViaje(g) && !pedidos.current.has(g.seguimientoFacil))
    for (let i = 0; i < lista.length; i += TANDA) {
      const tanda = lista.slice(i, i + TANDA)
      tanda.forEach((g) => pedidos.current.add(g.seguimientoFacil))
      const fallo = () => setEstados((prev) => ({ ...prev, ...Object.fromEntries(tanda.map((g) => [g.seguimientoFacil, { error: 'sin respuesta' }])) }))
      fetch(`/api/seguimiento?codigos=${encodeURIComponent(tanda.map((g) => g.seguimientoFacil).join(','))}`)
        .then((r) => {
          if (!r.ok) throw new Error(r.status)
          return r.json()
        })
        .then(({ estados: e = {} }) => {
          setEstados((prev) => ({ ...prev, ...e }))
          const llegaron = tanda.filter((g) => llegoBien(e[g.seguimientoFacil])).map((g) => ({ g, fecha: leerFecha(e[g.seguimientoFacil].fecha).iso }))
          if (llegaron.length) alLlegar.current(llegaron)
        })
        .catch(fallo)
    }
  }, [compras])
  return estados
}
