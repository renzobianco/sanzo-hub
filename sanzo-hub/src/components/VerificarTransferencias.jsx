// Mientras haya pedidos esperando una transferencia, cada dos minutos le pide a la web que mire si entró la plata a
// Mercado Pago. Los que coinciden justo pasan solos a ventas; la base avisa y se actualizan acá. No muestra nada.
import { useEffect } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { WEB } from '../lib/seguimiento.js'

const CADA_MS = 120000
const VALIDO_MS = 72 * 3600e3 // lo mismo que mira la web (lib/transferenciasMP.ts)

export default function VerificarTransferencias() {
  const { state, notify } = useApp()
  const esperando = (state.webOrders || []).some((o) => o.estado === 'transferencia' && !o.aplicado && Date.now() - Date.parse(o.createdAt || 0) < VALIDO_MS)
  useEffect(() => {
    if (!esperando) return
    const mirar = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const r = await fetch(`${WEB}/api/verificar-transferencias`, { method: 'POST' })
        const d = await r.json()
        if (d?.confirmados?.length) notify(`Entró la transferencia de ${d.confirmados.join(', ')}: ya pasó a ventas`)
      } catch {
        // sin conexión: se vuelve a probar en la próxima
      }
    }
    mirar()
    const t = setInterval(mirar, CADA_MS)
    return () => clearInterval(t)
  }, [esperando, notify])
  return null
}
