import { useEffect, useRef, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { Segmented } from './ui/Primitives.jsx'
import { IconCheck } from './ui/Icons.jsx'
import { fmtDate, todayISO, addDays, parseISO } from '../utils/format.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { mensajeSeguimiento, mensajeRetiroListo, mensajeRecordatorioRetiro, mandarMailSeguimiento, linkFacil, SEGUIMIENTO_CORREO, mensajePedirFoto, mensajeCupon, cuponDe } from '../lib/seguimiento.js'
import { bajarRotulo, leerSeguimiento, esCodigoCorreo } from '../lib/rotulos.js'
import { ChipCobro, NotasPedido } from '../lib/cobro.jsx'
import FiltroRetiros, { useFiltroRetiros } from './FiltroRetiros.jsx'

const DIAS = 30 // los ya avisados (o ya retirados) de hace más de un mes no se muestran
// Los retiros recién pasan por Seguimiento desde que existe la pestaña: los marcados antes ya los habían retirado.
const RETIROS_DESDE = '2026-12-02'
const haceDias = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10)
const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')
const dia = (iso) => fmtDate(iso).slice(0, 5)

const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

/** "Hoy", "Ayer", "Lunes 30 de noviembre". */
function tituloDia(iso) {
  const hoy = todayISO()
  if (!iso) return 'Sin fecha'
  if (iso === hoy) return 'Hoy'
  if (iso === addDays(hoy, -1)) return 'Ayer'
  const d = parseISO(iso)
  if (!d) return 'Sin fecha'
  const t = `${DIAS_SEMANA[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** Cuántos días pasaron desde esa fecha: "hoy", "ayer", "hace 5 días". */
function hace(iso) {
  const d = parseISO(iso)
  if (!d) return ''
  const n = Math.round((parseISO(todayISO()) - d) / 86400000)
  return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`
}

/** Despachados por correo que salen en Seguimiento → Envíos: los sin avisar y los avisados del último mes. */
export function paraSeguimiento(compras) {
  return compras.filter(
    (g) => g.despachada && !g.destino?.retira && !g.destino?.ml && !g.seguimientoOculto && (!g.avisadoSeguimiento || (g.despachadaEl || '') >= haceDias(DIAS)),
  )
}

/** Listos para retirar en persona (Seguimiento → Retiros): los que faltan retirar y los retirados del último mes. */
export function paraRetiro(compras) {
  return compras.filter(
    (g) => g.despachada && g.destino?.retira && !g.seguimientoOculto && (g.despachadaEl || '') >= RETIROS_DESDE && (!g.retiradoEl || g.retiradoEl >= haceDias(DIAS)),
  )
}

const envioSinAvisar = (g) => g.seguimiento && !g.avisadoSeguimiento
// Avisado y no vino a buscarlo en ${DIAS_RECORDAR} días (desde el aviso o el último recordatorio): toca recordarle.
const DIAS_RECORDAR = 3
const retiroDemorado = (g) => !!g.avisadoRetiro && !g.retiradoEl && (g.recordadoRetiro || g.avisadoRetiro) <= haceDias(DIAS_RECORDAR)
const retiroSinAvisar = (g) => (!g.avisadoRetiro && !g.retiradoEl) || retiroDemorado(g)

/** Para el número de la pestaña: envíos con código sin avisar + retiros sin avisar. */
export function cuantosSinAvisar(compras) {
  return paraSeguimiento(compras).filter(envioSinAvisar).length + paraRetiro(compras).filter(retiroSinAvisar).length
}

/** Agrupa por el día en que se despachó (lo más nuevo arriba); dentro de cada día, primero los que faltan avisar. */
function porDia(lista, falta) {
  const dias = new Map()
  for (const g of lista) {
    const d = g.despachadaEl || ''
    if (!dias.has(d)) dias.set(d, [])
    dias.get(d).push(g)
  }
  return [...dias.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([fecha, gs]) => ({ fecha, compras: gs.sort((a, b) => Number(falta(b)) - Number(falta(a))) }))
}

/** Título de cada día: grande, con hace cuánto y cuántos faltan avisar. */
function CabezaDia({ fecha, compras, falta, verbo }) {
  const faltan = compras.filter(falta).length
  return (
    <div className="ventas-dia seguimiento-dia">
      <span className="ventas-dia-titulo">{tituloDia(fecha)}</span>
      <span className="muted small">
        {fecha ? `${verbo} el ${fmtDate(fecha)}` : ''}
        {fecha && hace(fecha) !== 'hoy' && hace(fecha) !== 'ayer' ? ` · ${hace(fecha)}` : ''} · {compras.length} {compras.length === 1 ? 'pedido' : 'pedidos'}
      </span>
      <span className={`aviso-pill ${faltan ? 'no' : 'si'}`}>{faltan ? `${faltan} sin avisar` : <><IconCheck /> Todos avisados</>}</span>
    </div>
  )
}

/**
 * Pestaña Seguimiento de Ventas, en dos: Envíos (por correo, con su código) y Retiros (en persona, se le
 * avisa que ya está listo y se le pide día y hora). `compras`: todas las compras (armarCompras).
 * `onCambio(g, patch)`: guarda en la venta.
 */
export default function AvisarEnvios({ compras, estados, onCambio, onNota }) {
  const envios = paraSeguimiento(compras)
  const retiros = paraRetiro(compras)
  const enviosFaltan = envios.filter(envioSinAvisar).length
  const retirosFaltan = retiros.filter(retiroSinAvisar).length
  // Arranca en la que tiene algo pendiente.
  const [tipo, setTipo] = useState(() => (!enviosFaltan && retirosFaltan ? 'retiros' : 'envios'))
  const [filtroRet, setFiltroRet, filtrarRet] = useFiltroRetiros()
  return (
    <div className="seguimientos">
      <div className="seguimientos-tipo">
        <Segmented
          value={tipo}
          onChange={setTipo}
          options={[
            { value: 'envios', label: `📦 Envíos${enviosFaltan ? ` (${enviosFaltan})` : ''}` },
            { value: 'retiros', label: `🤝 Retiros en persona${retirosFaltan ? ` (${retirosFaltan})` : ''}` },
          ]}
        />
      </div>
      {tipo === 'envios' ? (
        <Envios compras={compras} lista={envios} estados={estados} onCambio={onCambio} />
      ) : (
        <>
          <FiltroRetiros filtro={filtroRet} onCambio={setFiltroRet} lista={retiros} />
          <Retiros lista={filtrarRet(retiros)} onCambio={onCambio} onNota={onNota} />
        </>
      )}
    </div>
  )
}

/** Envíos por correo: se le avisa a cada cliente su código, por mail (lo manda la web solo) o por WhatsApp. */
function Envios({ compras, lista, estados, onCambio }) {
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
        .then((pdf) => leerSeguimiento(pdf, g.nombre, { confiar: true }))
        .then(({ codigo, facil, coincide }) => {
          // El código se guarda igual; si el nombre no coincide queda marcado y no se manda hasta confirmarlo.
          // Si ya se confirmó a mano que el rótulo es suyo, no se vuelve a marcar al releerlo.
          const patch = { ...(coincide || g.rotuloConfirmado ? {} : { rotuloDeOtro: true }), ...(codigo && codigo !== g.seguimiento ? { seguimiento: codigo, avisadoSeguimiento: '', avisadoMail: '', avisadoWa: '' } : {}), ...(facil && facil !== g.seguimientoFacil ? { seguimientoFacil: facil } : {}) }
          if (Object.keys(patch).length) onCambio(g, patch)
        })
        .catch(() => {})
    }
  }, [compras, onCambio])

  const puedeMail = (g) => !g.rotuloDeOtro && esCodigoCorreo(g.seguimiento) && g.email && g.pedido?.numero

  // «Sí, es de esta persona»: saca la marca y, si le faltaba, lee el código del rótulo sin mirar el nombre.
  const [confirmando, setConfirmando] = useState('')
  const confirmarRotulo = async (g) => {
    setConfirmando(g.key)
    try {
      // Releer el PDF es solo para completar el código. Si ya no está guardado (Object not found) y el código ya está
      // cargado, se confirma igual: antes el error cortaba acá y la marca no se iba nunca (Iara, 2026-12-22).
      let leido = {}
      if (g.rotulo) {
        try {
          leido = await leerSeguimiento(await bajarRotulo(g.rotulo), g.nombre, { confiar: true })
        } catch (e) {
          if (!g.seguimiento) throw e
        }
      }
      const { codigo, facil } = leido
      // La marca puede estar en cualquier línea del pedido (p. ej. 2 chapitas): se saca de todas, no solo de la primera.
      g.lineas.slice(1).filter((s) => s.rotuloDeOtro).forEach((s) => onCambio({ ...g, lineas: [s] }, { rotuloDeOtro: false }))
      onCambio(g, { rotuloDeOtro: false, rotuloConfirmado: true, ...(codigo && codigo !== g.seguimiento ? { seguimiento: codigo, avisadoSeguimiento: '', avisadoMail: '', avisadoWa: '' } : {}), ...(facil ? { seguimientoFacil: facil } : {}) })
      if (!codigo && !g.seguimiento) notify(`No pude leer el código del rótulo de ${quien(g)}: cargalo a mano.`, 'error')
    } catch (e) {
      notify('No se pudo leer el rótulo: ' + e.message, 'error')
    }
    setConfirmando('')
  }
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
    <>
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

      {porDia(lista, envioSinAvisar).map((d) => (
        <section key={d.fecha} className="seguimiento-seccion">
          <CabezaDia fecha={d.fecha} compras={d.compras} falta={envioSinAvisar} verbo="despachado" />
          <div className="rotulos-lista">
            {d.compras.map((g) => {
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
                    <div className="seguimiento-nombre">
                      <b>{quien(g)}</b>
                      {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
                      {g.avisadoSeguimiento ? (
                        <span className="aviso-pill si">
                          <IconCheck /> Avisado{g.avisadoWa ? ` por WhatsApp ${dia(g.avisadoWa)}` : ''}{g.avisadoMail ? `${g.avisadoWa ? ' y' : ''} por mail ${dia(g.avisadoMail)}` : ''}
                        </span>
                      ) : (
                        g.seguimiento && <span className="aviso-pill no">Sin avisar</span>
                      )}
                    </div>
                    {g.rotuloDeOtro && (
                      <div className="rotulo-de-otro">
                        En el rótulo que subiste no aparece su nombre. Si es el suyo, confirmalo para poder avisarle; si no, subí el correcto en el pedido.{' '}
                        <button type="button" className="btn btn-sm" disabled={confirmando === g.key} onClick={() => confirmarRotulo(g)}>
                          {confirmando === g.key ? 'Leyendo…' : `Sí, es de ${(g.nombre || 'esta persona').split(' ')[0]}`}
                        </button>
                      </div>
                    )}
                    <EstadoEnvio g={g} info={estados[g.seguimientoFacil]} />
                    {g.entregada && <FotoResena g={g} onCambio={onCambio} />}
                    <div className="muted small">
                      {g.seguimiento || (g.rotulo && !g.rotuloDeOtro ? 'Leyendo el código del rótulo…' : 'Sin código')}
                      {g.seguimiento && !g.seguimientoFacil ? ' · sin link de Fácil Uno (va el del Correo)' : ''}
                      {g.date ? ` · compró ${hace(g.date)}` : ''}
                    </div>
                    <NotasPedido g={g} />
                  </div>
                  {g.seguimiento && g.rotuloDeOtro ? (
                    <span className="muted small">Confirmá el rótulo para avisarle</span>
                  ) : g.seguimiento ? (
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
                        placeholder="Código (o subí el rótulo en el pedido)"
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
        </section>
      ))}
    </>
  )
}

/** Nota de cada cliente que retira, para anotar en el momento. Es la misma del lápiz en Ventas. */
function NotaRetiro({ g, onNota }) {
  const [editando, setEditando] = useState(false)
  const [texto, setTexto] = useState('')
  const abrir = () => {
    setTexto(g.nota)
    setEditando(true)
  }
  const guardar = (t) => {
    if (t !== g.nota) onNota(g, t)
    setEditando(false)
  }

  return (
    <div className="retiro-nota">
      {/* Las notas cargadas con la venta se siguen viendo; la de abajo es la que se edita. */}
      <NotasPedido g={{ notas: g.notas }} />
      {editando ? (
        <div className="venta-nota editando">
          <textarea
            className="textarea"
            autoFocus
            rows={2}
            placeholder="Ej: viene el sábado a las 16, pasa la hermana…"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                guardar(texto.trim())
              }
              if (e.key === 'Escape') setEditando(false)
            }}
          />
          <div className="row" style={{ gap: 6 }}>
            <button className="btn btn-primary btn-sm" onClick={() => guardar(texto.trim())}>Guardar nota</button>
            <button className="btn btn-sm" onClick={() => setEditando(false)}>Cancelar</button>
            {g.nota && <button className="btn btn-sm danger" onClick={() => guardar('')}>Borrar</button>}
          </div>
        </div>
      ) : g.nota ? (
        <button className="venta-nota" onClick={abrir} title="Tocá para editar">
          📝 <span>{g.nota}</span>
        </button>
      ) : (
        <button className="btn btn-sm btn-ghost" onClick={abrir}>
          📝 Agregar nota
        </button>
      )}
    </div>
  )
}

/** Retiros en persona: se le avisa que ya está listo y se le pide día y hora; cuando viene, "Ya lo retiró". */
function Retiros({ lista, onCambio, onNota }) {
  const { notify } = useApp()
  const [copiado, setCopiado] = useState('')
  const copiar = async (g) => {
    try {
      await navigator.clipboard.writeText(retiroDemorado(g) ? mensajeRecordatorioRetiro(g) : mensajeRetiroListo(g))
      setCopiado(g.key)
      setTimeout(() => setCopiado((k) => (k === g.key ? '' : k)), 2000)
    } catch {
      notify('No se pudo copiar', 'error')
    }
  }

  if (!lista.length) {
    return (
      <div className="muted small" style={{ padding: '18px 4px' }}>
        No hay retiros para avisar. Cuando marques como listo un pedido que retira en persona, aparece acá para mandarle el mensaje.
      </div>
    )
  }

  return (
    <>
      <div className="rotulos-cabeza seguimientos-cabeza">
        <span className="muted small">Ya están listos: mandale el WhatsApp para que te confirme qué día y a qué hora viene. Cuando lo retire, tocá «Ya lo retiró».</span>
      </div>
      {porDia(lista, retiroSinAvisar).map((d) => (
        <section key={d.fecha} className="seguimiento-seccion">
          <CabezaDia fecha={d.fecha} compras={d.compras} falta={retiroSinAvisar} verbo="listo" />
          <div className="rotulos-lista">
            {d.compras.map((g) => {
              const demorado = retiroDemorado(g)
              const texto = demorado ? mensajeRecordatorioRetiro(g) : mensajeRetiroListo(g)
              const wa = linkWhatsapp(g.celular, texto)
              return (
                <div key={g.key} className={`rotulo seguimiento-fila ${g.retiradoEl ? 'impreso' : ''}`}>
                  <div className="rotulo-quien">
                    <div className="seguimiento-nombre">
                      <b>{quien(g)}</b>
                      {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
                      {g.retiradoEl ? (
                        <span className="aviso-pill retirado">
                          <IconCheck /> Retirado {dia(g.retiradoEl)}
                        </span>
                      ) : retiroDemorado(g) ? (
                        <span className="aviso-pill no" title="Le avisamos y todavía no vino: mandale un recordatorio">
                          Sin retirar · avisado {hace(g.avisadoRetiro)}
                          {g.recordadoRetiro ? ` · recordado ${dia(g.recordadoRetiro)}` : ''}
                        </span>
                      ) : g.avisadoRetiro ? (
                        <span className="aviso-pill si">
                          <IconCheck /> Avisado {dia(g.avisadoRetiro)}
                          {g.recordadoRetiro ? ` · recordado ${dia(g.recordadoRetiro)}` : ''}
                        </span>
                      ) : (
                        <span className="aviso-pill no">Sin avisar</span>
                      )}
                    </div>
                    <div className="muted small">
                      {g.destino?.linea || 'Retira en persona'}
                      {g.date ? ` · compró ${hace(g.date)}` : ''}
                    </div>
                    <div style={{ marginTop: 4 }}>
                      <ChipCobro g={g} grande />
                    </div>
                    <NotaRetiro g={g} onNota={onNota} />
                    {g.retiradoEl && <FotoResena g={g} onCambio={onCambio} />}
                  </div>
                  {!g.retiradoEl && (
                    <>
                      <button className="btn btn-sm btn-ghost" onClick={() => copiar(g)} title="Copiar el mensaje para pegarlo donde quieras">
                        {copiado === g.key ? <><IconCheck /> Copiado</> : 'Copiar mensaje'}
                      </button>
                      {wa ? (
                        <a
                          className={`btn btn-sm ${g.avisadoRetiro && !demorado ? 'btn-ghost' : 'wa-aviso'}`}
                          href={wa}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => onCambio(g, demorado ? { recordadoRetiro: todayISO() } : { avisadoRetiro: g.avisadoRetiro || todayISO() })}
                        >
                          {demorado ? 'Recordarle' : g.avisadoRetiro ? 'WhatsApp otra vez' : 'WhatsApp'}
                        </a>
                      ) : (
                        <span className="muted small">sin celular</span>
                      )}
                    </>
                  )}
                  <button
                    className={`btn btn-sm ${g.retiradoEl ? 'btn-ghost' : ''}`}
                    onClick={() => onCambio(g, { retiradoEl: g.retiradoEl ? '' : todayISO() })}
                    title={g.retiradoEl ? 'Volver a pendiente de retirar' : 'Ya vino a buscarlo'}
                  >
                    {g.retiradoEl ? 'Deshacer' : <><IconCheck /> Ya lo retiró</>}
                  </button>
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )
}

/** Estado del envío en Fácil Uno: En camino / En sucursal / Entregado, con el último movimiento. */
// Preparando = el Correo todavía no lo recibió (si ya lo dejaste hace días, revisalo).
const ESTADO_ICONO = [[/entregad/i, '✅', 'ok'], [/sucursal/i, '🏤', 'suc'], [/camino|tr[aá]nsito|viaj/i, '🚚', 'camino'], [/prepar/i, '⏳', 'prep']]
// Tocándolo se abre su seguimiento: el de Fácil Uno si está, si no el del Correo con el código.
function EstadoEnvio({ g, info }) {
  const link = linkFacil(g.seguimientoFacil) || (g.seguimiento ? `${SEGUIMIENTO_CORREO}?id=${encodeURIComponent(g.seguimiento)}` : '')
  const abrir = (clase, contenido, title) =>
    link ? (
      <a className={`estado-envio ${clase}`} href={link} target="_blank" rel="noreferrer" title={title || 'Ver el seguimiento'}>
        {contenido} <span className="estado-envio-ir">↗</span>
      </a>
    ) : (
      <span className={`estado-envio ${clase}`} title={title}>{contenido}</span>
    )
  if (g.entregada) return abrir('ok', '✅ Entregado')
  if (!info?.estado) return link ? abrir('', '📦 Ver seguimiento') : null
  const [, icono, clase] = ESTADO_ICONO.find(([re]) => re.test(info.estado)) || [null, '📦', '']
  return abrir(
    clase,
    <>
      {icono} {info.estado}
      {info.evento && <span className="estado-envio-evento"> · {info.evento.toLowerCase()}{info.fecha ? ` (${info.fecha.split(' · ').slice(0, 2).join(' ')})` : ''}</span>}
    </>,
    info.evento ? `Último movimiento: ${info.evento}${info.fecha ? ` · ${info.fecha}` : ''} · tocá para ver el seguimiento` : undefined,
  )
}

/** Qué compró, cortito, para no tener que ir a buscarlo: "Combo aventura" o "2x Correa simple (celeste)". */
function resumenItems(g) {
  return (g.items || []).map((it) => `${it.cant > 1 ? `${it.cant}x ` : ''}${it.nombre}${it.opcion ? ` (${it.opcion})` : ''}`).join(' + ')
}

/**
 * Ya le llegó (o lo retiró): pedirle una foto o reseña a cambio de 10% en la próxima compra.
 * 1) «Pedile foto» abre WhatsApp con el pedido. 2) Cuando la manda, «Mandó foto → dar 10%» activa su código
 * en la web (GRACIAS-…, sirve una vez) y abre WhatsApp con el código. Solo para pedidos de la web (el código sale de ahí).
 */
function FotoResena({ g, onCambio }) {
  const { updateItem, notify } = useApp()
  if (!g.pedido?.id) return null
  const items = resumenItems(g)
  const pedir = linkWhatsapp(g.celular, mensajePedirFoto(g))
  const darCodigo = linkWhatsapp(g.celular, mensajeCupon(g))
  const activar = () => {
    updateItem('webOrders', g.pedido.id, { cuponActivo: true })
    onCambio(g, { fotoRecibidaAt: todayISO() })
    notify(`Código ${cuponDe(g)} activado: 10% en su próxima compra`)
  }
  // Por si quedó marcado por error (o de una prueba): solo mientras no haya usado el cupón.
  const deshacer = () => {
    updateItem('webOrders', g.pedido.id, { cuponActivo: false })
    onCambio(g, { fotoRecibidaAt: '' })
    notify(`Deshecho: el código ${cuponDe(g)} ya no está activo`)
  }
  return (
    <div className="foto-resena">
      {items && <div className="muted small foto-resena-items">🛍️ {items}</div>}
      {g.fotoRecibidaAt ? (
        <>
          <span className="aviso-pill si" title="Ya tiene su código de 10%">
            📸 Mandó foto {dia(g.fotoRecibidaAt)} · código {cuponDe(g)}
            {g.pedido?.cuponUsadoEn ? ` · usado en ${g.pedido.cuponUsadoEn}` : ''}
          </span>
          {!g.pedido?.cuponUsadoEn && (
            <button className="btn btn-sm btn-ghost" onClick={deshacer} title="No mandó la foto / fue un error: vaciar esta marca y desactivar el cupón">
              Deshacer
            </button>
          )}
        </>
      ) : (
        <>
          {pedir && (
            <a className={`btn btn-sm ${g.pedidoFotoAt ? 'btn-ghost' : 'wa-aviso'}`} href={pedir} target="_blank" rel="noreferrer" onClick={() => onCambio(g, { pedidoFotoAt: g.pedidoFotoAt || todayISO() })}>
              📸 {g.pedidoFotoAt ? `Foto pedida ${dia(g.pedidoFotoAt)} · otra vez` : 'Pedile foto o reseña (10% OFF)'}
            </a>
          )}
          {g.pedidoFotoAt &&
            (darCodigo ? (
              <a className="btn btn-sm btn-primary" href={darCodigo} target="_blank" rel="noreferrer" onClick={activar}>
                <IconCheck /> Mandó foto → darle el 10%
              </a>
            ) : (
              <button className="btn btn-sm btn-primary" onClick={activar}>
                <IconCheck /> Mandó foto → activar {cuponDe(g)}
              </button>
            ))}
        </>
      )}
    </div>
  )
}
