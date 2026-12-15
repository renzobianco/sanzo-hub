// Tildar varios arrastrando: apretás sobre una fila y, sin soltar, pasás por las otras; todas quedan igual
// que la primera (tildadas o destildadas). Para no clickear de a uno cuando hay un montón. Santino, 2026-12-12.
import { useEffect, useRef } from 'react'

const INTERACTIVO = 'button, a, select, textarea, input:not([type="checkbox"])'

/**
 * `estaTildado(key)` y `poner(key, valor)`. Devuelve `fila(key)`: props para la fila y `casilla(key)`: props para
 * su checkbox (el clic lo maneja la fila, así no se tilda dos veces).
 */
export function useArrastrarTildar(estaTildado, poner) {
  const valor = useRef(null) // null = no se está arrastrando
  const dedo = useRef(false) // el último toque fue con el dedo (celular)
  useEffect(() => {
    const soltar = () => (valor.current = null)
    window.addEventListener('pointerup', soltar)
    window.addEventListener('pointercancel', soltar)
    return () => {
      window.removeEventListener('pointerup', soltar)
      window.removeEventListener('pointercancel', soltar)
    }
  }, [])

  const fila = (key, { deshabilitada = false } = {}) => ({
    onPointerDown: (e) => {
      dedo.current = e.pointerType !== 'mouse'
      // Con el dedo se espera al toque completo (onClick): si no, deslizar la lista tildaba lo que tocabas.
      if (dedo.current || deshabilitada || e.button !== 0) return
      // Los botones de la fila (Ver PDF, Cambiar, la X…) siguen andando normal.
      if (e.target.closest(INTERACTIVO)) return
      e.preventDefault() // que no seleccione texto al arrastrar
      valor.current = !estaTildado(key)
      poner(key, valor.current)
    },
    onClick: (e) => {
      if (!dedo.current || deshabilitada || e.target.closest(INTERACTIVO)) return
      e.preventDefault() // en las filas que son <label>, que no llegue un segundo clic a la casilla
      const si = !estaTildado(key)
      // Después del clic: el navegador devuelve la casilla a como estaba y pisaba el cambio.
      setTimeout(() => poner(key, si), 0)
    },
    onPointerEnter: () => {
      if (valor.current === null || deshabilitada) return
      if (estaTildado(key) !== valor.current) poner(key, valor.current)
    },
    style: { userSelect: 'none' },
  })

  const casilla = (key) => ({
    onClick: (e) => e.preventDefault(),
    onChange: () => {},
    onKeyDown: (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        poner(key, !estaTildado(key))
      }
    },
  })

  return { fila, casilla }
}
