import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { IconCheck } from './ui/Icons.jsx'
import { fmtDate, todayISO } from '../utils/format.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { mensajeSeguimiento, mandarMailSeguimiento } from '../lib/seguimiento.js'
import { bajarRotulo, leerSeguimiento, esCodigoCorreo } from '../lib/rotulos.js'

const DIAS = 30 // los ya avisados de hace más de un mes no se muestran
const haceDias = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')
const dia = (iso) => fmtDate(iso).slice(0, 5)

/** Despachados por correo que salen en la pestaña Seguimiento: los sin avisar y los avisados del último mes. */
export function paraSeguimiento(compras) {
  return compras.filter(
    (g) => g.despachada && !g.destino?.retira && !g.destino?.ml && !g.seguimientoOculto && (!g.avisadoSeguimiento || (g.despachadaEl || '') >= haceDias(DIAS)),
  )
}

/**
 * Pestaña Seguimiento de Ventas: cuando dejan los paquetes en el Correo, desde acá se le avisa a cada
 * cliente su código, por mail (lo manda la web solo) o por WhatsApp (se abre ya escrito). Subir el
 * rótulo no avisa nada. `compras`: todas las compras (armarCompras). `onCambio(g, patch)`: guarda en la venta.
 */
export default function AvisarEnvios({ compras, onCambio }) {
  const { notify } = useApp()
  const [elegidos, setElegidos] = useState(new Set())
  const [mandando, setMandando] = useState(new Set()) // keys con el mail saliendo
  const [codigos, setCodigos] = useState({}) // lo que se va tipeando en los que no tienen código

  const leidos = useRef(new Set())

  // Rótulos subidos sin código leído (por ejemplo, los que se subieron antes de que el Hub los leyera):
  // se bajan y se lee el código acá mismo, así queda cargado solo.
  useEffect(() => {
    const faltan = paraSeguimiento(compras).filter((g) => g.rotulo && !g.rotuloDeOtro && (!esCodigoCorreo(g.seguimiento) || !g.seguimientoFacil) && !leidos.current.has(g.rotulo))
    for (const g of faltan) {
      leidos.current.add(g.rotulo)
      bajarRotulo(g.rotulo)
        .then((pdf) => leerSeguimiento(pdf, g.nombre))
        .then(({ codigo, facil, coincide }) => {
          if (!coincide) onCambio(g, { rotuloDeOtro: true })
          else if (codigo && codigo !== g.seguimiento) onCambio(g, { seguimiento: codigo, seguimientoFacil: facil, avisadoSeguimiento: '', avisadoMail: '', avisadoWa: '' })
          else if (facil && facil !== g.seguimientoFacil) onCambio(g, { seguimientoFacil: facil })
        })
        .catch(() => {})
    }
  }, [compras, onCambio])

  const lista = paraSeguimiento(compras).sort((a, b) => !!a.avisadoSeguimiento - !!b.avisadoSeguimiento || (b.despachadaEl || '').localeCompare(a.despachadaEl || ''))
  const puedeMail = (g) => esCodigoCorreo(g.seguimiento) && g.email && g.pedido?.numero
  const conMail = lista.filter((g) => puedeMail(g) && !g.avisadoMail)
  const aMandar = conMail.filter((g) => elegidos.has(g.key))
  const todos = conMail.length > 0 && aMandar.length === conMail.length

  const alternar = (g) => {
    const s = new Set(elegidos)
    if (s.has(g.key)) s.delete(g.key)
    else s.add(g.key)
    setElegidos(s)
  }

  const mails = async (cuales) => {
    setMandando(new Set(cuales.map((g) => g.key)))
    const hoy = todayISO()
    const fallaron = []
    let ok = 0
    await Promise.all(
      cuales.map(async (g) => {
        try {
          await mandarMailSeguimiento(g)
          ok++
          onCambio(g, { avisadoMail: hoy, avisadoSeguimiento: g.avisadoSeguimiento || hoy })
        } catch (e) {
          fallaron.push(`${quien(g)} (${e.message})`)
        }
      }),
    )
    setMandando(new Set())
    setElegidos(new Set())
    if (fallaron.length) notify(`No salió el mail de ${fallaron.join(', ')}`, 'error')
    else notify(ok === 1 ? `Mail con el seguimiento enviado a ${quien(cuales[0])}` : `${ok} mails con el seguimiento enviados`)
  }

  const [copiado, setCopiado] = useState('')
  const copiar = async (g) => {
    try {
      await navigator.clipboard.writeText(mensajeSeguimiento(g))
      setCopiado(g.key)
      setTimeout(() => setCopiado((k) => (k === g.key ? '' : k)), 2000)
    } catch {
      notify('No se pudo copiar', 'error')
    }
  }

  const whatsapp = (g) => onCambio(g, { avisadoWa: todayISO(), avisadoSeguimiento: g.avisadoSeguimiento || todayISO() })

  const guardarCodigo = (g) => {
    const c = (codigos[g.key] || '').replace(/\s+/g, '').toUpperCase()
    if (!c) return
    onCambio(g, { seguimiento: c, avisadoSeguimiento: '', avisadoMail: '', avisadoWa: '' })
    setCodigos({ ...codigos, [g.key]: '' })
  }

  if (!lista.length) {
    return <div className="muted small" style={{ padding: '18px 4px' }}>No hay envíos por correo para avisar. Cuando despaches y subas el rótulo, aparecen acá con su código.</div>
  }

  return (
    <div className="seguimientos">
      <div className="rotulos-cabeza seguimientos-cabeza">
        {conMail.length > 0 && (
          <input type="checkbox" className="rotulo-check" checked={todos} onChange={() => setElegidos(new Set(todos ? [] : conMail.map((g) => g.key)))} title={todos ? 'No elegir ninguno' : 'Elegir todos'} />
        )}
        <div style={{ flex: 1 }}>
          <span className="muted small">Cuando dejes los paquetes en el Correo, avisale a cada uno su código por WhatsApp o por mail. Subir el rótulo no le avisa nada al cliente.</span>
        </div>
        {conMail.length > 0 && (
          <button className="btn btn-primary btn-sm" disabled={!aMandar.length || mandando.size > 0} onClick={() => mails(aMandar)}>
            {mandando.size > 1 ? 'Mandando…' : aMandar.length ? `Mandar mail a ${aMandar.length}` : 'Elegí a quiénes mandar mail'}
          </button>
        )}
      </div>

      <div className="rotulos-lista">
        {lista.map((g) => {
          const wa = g.seguimiento && linkWhatsapp(g.celular, mensajeSeguimiento(g))
          return (
            <div key={g.key} className={`rotulo seguimiento-fila ${g.avisadoSeguimiento ? 'impreso' : ''}`}>
              <input
                type="checkbox"
                className="rotulo-check"
                checked={elegidos.has(g.key)}
                disabled={!puedeMail(g) || !!g.avisadoMail}
                onChange={() => alternar(g)}
                title={g.avisadoMail ? 'Ya le llegó el mail' : puedeMail(g) ? 'Mandarle mail' : 'Sin mail o sin código'}
              />
              <div className="rotulo-quien">
                <b>{quien(g)}</b>
                {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
                {g.rotuloDeOtro && <div className="rotulo-de-otro">El rótulo que subiste parece de otra persona: cambialo en Despachadas</div>}
                <div className="muted small">
                  {g.seguimiento || (g.rotulo && !g.rotuloDeOtro ? 'Leyendo el código del rótulo…' : 'Sin código')}
                  {g.despachadaEl ? ` · despachado ${dia(g.despachadaEl)}` : ''}
                  {g.avisadoMail ? ` · mail ✓ ${dia(g.avisadoMail)}` : ''}
                  {g.avisadoWa ? ` · WhatsApp ✓ ${dia(g.avisadoWa)}` : ''}
                  {!g.avisadoSeguimiento && g.seguimiento ? ' · sin avisar' : ''}
                </div>
              </div>
              {g.seguimiento ? (
                <>
                  <button className="btn btn-sm btn-ghost" onClick={() => copiar(g)} title="Copiar el mensaje con el código para pegarlo donde quieras">
                    {copiado === g.key ? <><IconCheck /> Copiado</> : 'Copiar mensaje'}
                  </button>
                  {wa ? (
                    <a className={`btn btn-sm ${g.avisadoWa ? 'btn-ghost' : 'wa-aviso'}`} href={wa} target="_blank" rel="noreferrer" onClick={() => whatsapp(g)}>
                      {g.avisadoWa ? 'WhatsApp otra vez' : 'WhatsApp'}
                    </a>
                  ) : (
                    <span className="muted small">sin celular</span>
                  )}
                  {puedeMail(g) ? (
                    <button className={`btn btn-sm ${g.avisadoMail ? 'btn-ghost' : ''}`} disabled={mandando.has(g.key)} onClick={() => mails([g])}>
                      {mandando.has(g.key) ? 'Mandando…' : g.avisadoMail ? 'Mail otra vez' : 'Mail'}
                    </button>
                  ) : (
                    <span className="muted small">sin mail</span>
                  )}
                </>
              ) : (
                <>
                  <input
                    className="input seguimiento-input"
                    placeholder="Código (o subí el rótulo en Despachadas)"
                    value={codigos[g.key] || ''}
                    onChange={(e) => setCodigos({ ...codigos, [g.key]: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && guardarCodigo(g)}
                  />
                  <button className="btn btn-sm" disabled={!(codigos[g.key] || '').trim()} onClick={() => guardarCodigo(g)}>
                    <IconCheck /> Guardar
                  </button>
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
