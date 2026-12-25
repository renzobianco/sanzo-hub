// Chapita con QR (web, dic 2026): el archivo para el láser y el link con el que el cliente cambia sus datos.
import { useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { WEB } from '../lib/seguimiento.js'

/** El dibujo del QR, a escala para esa forma (lo hace la web: sanzo-web/app/Q/[codigo]/grabar). */
export const linkGrabarQr = (codigo, forma) => `${WEB}/Q/${codigo}/grabar?forma=${encodeURIComponent(forma)}`

export default function QrChapita({ codigo, forma }) {
  const [aviso, setAviso] = useState('')
  async function copiarLink() {
    try {
      const { data, error } = await supabase.from('sanzo_qr').select('clave').eq('codigo', codigo).maybeSingle()
      if (error || !data) throw error || new Error('sin datos')
      await navigator.clipboard.writeText(`${WEB}/Q/${codigo}?editar=${data.clave}`)
      setAviso('Copiado')
    } catch {
      setAviso('No se pudo copiar')
    }
    setTimeout(() => setAviso(''), 2500)
  }
  return (
    <div className="qr-chapita">
      <a className="btn small" href={`${linkGrabarQr(codigo, forma)}&bajar=1`}>Bajar QR para grabar</a>
      <a className="btn small" href={`${WEB}/Q/${codigo}`} target="_blank" rel="noreferrer">Ver qué muestra</a>
      <button type="button" className="btn small" title="Para mandárselo al cliente si quiere cambiar sus datos" onClick={copiarLink}>
        {aviso || 'Link para cambiar datos'}
      </button>
    </div>
  )
}
