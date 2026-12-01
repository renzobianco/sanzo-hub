import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { IconX } from './ui/Icons.jsx'
import { todayISO } from '../utils/format.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { mensajeSeguimiento, mandarMailSeguimiento } from '../lib/seguimiento.js'

const DIAS_WA = 7 // los WhatsApp pendientes de más de una semana ya no se muestran
const haceDias = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')

/**
 * Aviso del seguimiento, recién cuando los paquetes quedan en el Correo (subir el rótulo no avisa nada).
 * 1) "Ya los dejamos en el Correo": se eligen los que se dejaron y se confirma. Sale solo el mail
 *    (lo manda la web) y quedan marcados con la fecha.
 * 2) "Falta el WhatsApp": el WhatsApp no se puede mandar solo; cada uno sale con un toque, ya escrito.
 * `compras`: todas las compras (armarCompras). `onCambio(g, patch)`: guarda en la venta.
 */
export default function AvisarEnvios({ compras, onCambio }) {
  const { notify } = useApp()
  const [elegidos, setElegidos] = useState(null) // null → todos
  const [ocupado, setOcupado] = useState(false)

  const porCorreo = compras.filter((g) => g.despachada && !g.destino?.retira)
  const paraDejar = porCorreo.filter((g) => g.seguimiento && !g.enCorreo && !g.avisadoSeguimiento && !g.rotuloOculto)
  const faltaWa = porCorreo.filter((g) => g.enCorreo && !g.avisadoWa && linkWhatsapp(g.celular, 'x') && g.enCorreo >= haceDias(DIAS_WA))

  const marcados = elegidos ?? new Set(paraDejar.map((g) => g.key))
  const aAvisar = paraDejar.filter((g) => marcados.has(g.key))
  const todos = aAvisar.length === paraDejar.length && paraDejar.length > 0
  const alternar = (g) => {
    const s = new Set(marcados)
    if (s.has(g.key)) s.delete(g.key)
    else s.add(g.key)
    setElegidos(s)
  }

  const dejamos = async () => {
    setOcupado(true)
    const hoy = todayISO()
    const fallaron = []
    let mails = 0
    const resultados = await Promise.all(
      aAvisar.map(async (g) => {
        if (!g.email || !g.pedido?.numero) return { g, mail: false }
        try {
          await mandarMailSeguimiento(g)
          mails++
          return { g, mail: true }
        } catch (e) {
          fallaron.push(`${quien(g)}: ${e.message}`)
          return { g, mail: false }
        }
      }),
    )
    for (const { g, mail } of resultados) onCambio(g, { enCorreo: hoy, ...(mail ? { avisadoMail: hoy, avisadoSeguimiento: hoy } : {}) })
    setElegidos(null)
    setOcupado(false)
    if (fallaron.length) notify(`No salió el mail de ${fallaron.join(' · ')}`, 'error')
    else notify(mails ? `Listo: ${mails === 1 ? 'salió 1 mail' : `salieron ${mails} mails`} con el seguimiento. Ahora mandá los WhatsApp.` : 'Listo. Ahora mandá los WhatsApp.')
  }

  const mandarWa = (g) => onCambio(g, { avisadoWa: todayISO(), avisadoSeguimiento: g.avisadoSeguimiento || todayISO() })

  if (!paraDejar.length && !faltaWa.length) return null

  return (
    <div className="rotulos avisar-envios">
      {paraDejar.length > 0 && (
        <>
          <div className="rotulos-cabeza">
            <input type="checkbox" className="rotulo-check" checked={todos} onChange={() => setElegidos(new Set(todos ? [] : paraDejar.map((g) => g.key)))} title={todos ? 'No elegir ninguno' : 'Elegir todos'} />
            <div style={{ flex: 1 }}>
              <b>Para dejar en el Correo</b>{' '}
              <span className="muted small">Cuando los dejes, elegí cuáles y confirmá: ahí les sale el mail con el seguimiento. Antes no se avisa nada.</span>
            </div>
            <button className="btn btn-primary btn-sm" disabled={ocupado || !aAvisar.length} onClick={dejamos}>
              {ocupado ? 'Avisando…' : aAvisar.length ? `Ya los dejamos: avisar a ${aAvisar.length}` : 'Elegí cuáles dejaste'}
            </button>
          </div>
          <div className="rotulos-lista">
            {paraDejar.map((g) => (
              <label key={g.key} className="rotulo">
                <input type="checkbox" className="rotulo-check" checked={marcados.has(g.key)} onChange={() => alternar(g)} />
                <div className="rotulo-quien">
                  <b>{quien(g)}</b>
                  {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
                  <div className="muted small">
                    {g.seguimiento}
                    {g.email ? ' · mail ✓' : ' · sin mail'}
                    {linkWhatsapp(g.celular, 'x') ? ' · WhatsApp ✓' : ' · sin celular'}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </>
      )}

      {faltaWa.length > 0 && (
        <>
          <div className="rotulos-cabeza" style={paraDejar.length ? { marginTop: 12 } : undefined}>
            <div style={{ flex: 1 }}>
              <b>Falta el WhatsApp</b>{' '}
              <span className="muted small">El WhatsApp no se puede mandar solo: cada botón lo abre con el mensaje escrito, solo tenés que tocar enviar.</span>
            </div>
          </div>
          <div className="rotulos-lista">
            {faltaWa.map((g) => (
              <div key={g.key} className="rotulo">
                <div className="rotulo-quien">
                  <b>{quien(g)}</b>
                  {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
                  <div className="muted small">
                    {g.seguimiento}
                    {g.avisadoMail ? ' · mail enviado ✓' : ''}
                  </div>
                </div>
                <a className="btn btn-sm wa-aviso" href={linkWhatsapp(g.celular, mensajeSeguimiento(g))} target="_blank" rel="noreferrer" onClick={() => mandarWa(g)}>
                  Mandar WhatsApp
                </a>
                <button className="btn btn-icon" onClick={() => onCambio(g, { avisadoWa: 'no' })} aria-label="No hace falta" title="No hace falta mandarle WhatsApp">
                  <IconX />
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
