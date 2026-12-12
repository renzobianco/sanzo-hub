// Tildar varios arrastrando: apretás sobre una fila y, sin soltar, pasás por las otras; todas quedan igual
// que la primera (tildadas o destildadas). Para no clickear de a uno cuando hay un montón. Santino, 2026-12-12.
import { useEffect, useRef } from 'react'

/**
 * `estaTildado(key)` y `poner(key, valor)`. Devuelve `fila(key)`: props para la fila y `casilla(key)`: props para
 * su checkbox (el clic lo maneja la fila, así no se tilda dos veces).
 */
export function useArrastrarTildar(estaTildado, poner) {
  const valor = useRef(null) // null = no se está arrastrando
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
      if (deshabilitada || e.button !== 0) return
      // Los botones de la fila (Ver PDF, Cambiar, la X…) siguen andando normal.
      if (e.target.closest('button, a, select, textarea, input:not([type="checkbox"])')) return
      e.preventDefault() // que no seleccione texto al arrastrar
      valor.current = !estaTildado(key)
      poner(key, valor.current)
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
