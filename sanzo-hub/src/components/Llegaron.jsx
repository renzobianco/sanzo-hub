import { useState } from 'react'
import { fmtDate, fmtARS, todayISO } from '../utils/format.js'
import { useApp } from '../context/AppContext.jsx'
import { costoRehacer } from '../lib/rehacer.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { linkFacil } from '../lib/seguimiento.js'
import { mensajeProblema } from '../lib/problemasEnvio.js'
import { queLleva } from './Rotulos.jsx'
import { IconCheck } from './ui/Icons.jsx'
import { ConfirmDialog, Field } from './ui/Primitives.jsx'

const quien = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')

function Problema({ g, p, onResuelto, onPedirRehacer }) {
  const texto = mensajeProblema(g, p)
  const wa = texto && linkWhatsapp(g.celular, texto)
  return (
    <div className={`envio-problema ${p.urgente ? 'urgente' : ''}`}>
      <div className="envio-problema-datos">
        <div className="envio-problema-titulo">{p.titulo}</div>
        <div>
          <b>{quien(g)}</b>
          {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
        </div>
        <div className="envio-problema-hacer">{p.hacer}</div>
        <div className="muted small">
          {p.evento.toLowerCase()}
          {p.iso && ` · ${fmtDate(p.iso).slice(0, 5)}`}
          {p.lugar && ` · ${p.lugar}`} · {g.seguimiento || g.seguimientoFacil.toUpperCase()}
        </div>
      </div>
      <div className="envio-problema-botones">
        {wa && (
          <a className="btn btn-sm wa-aviso" href={wa} target="_blank" rel="noreferrer" title="Abre WhatsApp con el mensaje escrito; lo mandás vos">
            WhatsApp
          </a>
        )}
        <a className="btn btn-sm" href={linkFacil(g.seguimientoFacil)} target="_blank" rel="noreferrer">
          Ver seguimiento
        </a>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={() => onPedirRehacer(g, p)}
          title="Se perdió, lo devolvieron o llegó roto: vuelve a 1 Pendientes para grabar y armar las piezas de nuevo. No se cobra de nuevo."
        >
          🔁 Rehacer pedido
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={onResuelto} title="Lo saca de la lista. Si pasa algo nuevo, vuelve a aparecer.">
          <IconCheck /> Ya me ocupé
        </button>
      </div>
    </div>
  )
}

/** 5 Llegaron: arriba los envíos que necesitan que hagamos algo; abajo los que ya llegaron. */
export default function Llegaron({ problemas, resueltos, llegaron, sinRespuesta, nombrePeriodo, onCambio, onRehacer }) {
  const [verTodos, setVerTodos] = useState(false)
  const { state } = useApp()
  const [rehaciendo, setRehaciendo] = useState(null) // { g, p, costo, envio } a confirmar
  const pedirRehacer = (g, p) => {
    const costo = costoRehacer(g, state.products, state.settings, todayISO())
    setRehaciendo({ g, p, costo, envio: String(costo.envio || '') })
  }
  const visibles = verTodos ? llegaron : llegaron.slice(0, 30)
  return (
    <div className="llegaron">
      <section>
        <div className="ventas-dia">
          <span className="ventas-dia-titulo">Hay que hacer algo</span>
          <span className={`aviso-pill ${problemas.length ? 'no' : 'si'}`}>{problemas.length ? `${problemas.length} ${problemas.length === 1 ? 'envío' : 'envíos'}` : <><IconCheck /> Ninguno</>}</span>
        </div>
        {problemas.map(({ g, p }) => (
          <Problema key={g.key} g={g} p={p} onResuelto={() => onCambio(g, { problemaVisto: p.clave })} onPedirRehacer={pedirRehacer} />
        ))}
        {!problemas.length && <div className="muted small llegaron-nota">Ningún envío con problemas en el seguimiento del Correo.</div>}
        {sinRespuesta > 0 && <div className="muted small llegaron-nota">No pude consultar {sinRespuesta} {sinRespuesta === 1 ? 'envío' : 'envíos'}: recargá en un rato.</div>}
        {resueltos.length > 0 && (
          <div className="muted small llegaron-nota">
            Ya te ocupaste de:{' '}
            {resueltos.map(({ g, p }) => (
              <button key={g.key} type="button" className="venta-rotulo-link" onClick={() => onCambio(g, { problemaVisto: '' })} title={`${p.titulo}. Tocá para volver a verlo.`}>
                {quien(g)}
              </button>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="ventas-dia">
          <span className="ventas-dia-titulo">Llegaron bien</span>
          <span className="muted small">{llegaron.length} {nombrePeriodo}</span>
        </div>
        <div className="rotulos-lista">
          {visibles.map((g) => {
            const dia = g.destino?.retira ? g.retiradoEl || g.despachadaEl : g.entregadoEl || g.despachadaEl
            return (
              <div key={g.key} className="rotulo">
                <div className="rotulo-quien">
                  <b>{quien(g)}</b>
                  {g.pedido?.numero && <span className="rotulo-num">{g.pedido.numero}</span>}
                  <div className="muted small">{queLleva(g)}</div>
                </div>
                <span className="estado-envio ok">
                  {g.destino?.retira ? '🤝 Retirado' : '✅ Entregado'}
                  {dia && ` ${fmtDate(dia).slice(0, 5)}`}
                </span>
                {g.seguimientoFacil && (
                  <a className="btn btn-sm btn-ghost" href={linkFacil(g.seguimientoFacil)} target="_blank" rel="noreferrer">
                    Ver
                  </a>
                )}
              </div>
            )
          })}
          {!llegaron.length && <div className="muted small llegaron-nota">Todavía no llegó ninguna de las ventas {nombrePeriodo}.</div>}
        </div>
        {llegaron.length > visibles.length && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setVerTodos(true)}>
            Ver las {llegaron.length}
          </button>
        )}
      </section>

      <ConfirmDialog
        open={!!rehaciendo}
        onClose={() => setRehaciendo(null)}
        onConfirm={() => rehaciendo && onRehacer(rehaciendo.g, rehaciendo.p, { ...rehaciendo.costo, envio: Number(rehaciendo.envio) || 0 })}
        title="¿Rehacer este pedido?"
        message={
          rehaciendo
            ? `Vuelve a 1 Pendientes con todo lo que pidió ${quien(rehaciendo.g)} (personalización, fotos, dirección): el circuito empieza de cero (grabar, armar, despachar). No se cobra de nuevo. El stock se descuenta otra vez y lo que perdimos se carga en Gastos → Pedidos rehechos, así la ganancia lo descuenta.`
            : ''
        }
        confirmLabel="Sí, rehacer"
        danger={false}
      >
        {rehaciendo && (
          <div style={{ display: 'grid', gap: 8, margin: '8px 0' }}>
            <div className="muted small">Lo que perdimos (va a Gastos):</div>
            <div>Material: <b>{fmtARS(rehaciendo.costo.material)}</b> · Packaging: <b>{fmtARS(rehaciendo.costo.packaging)}</b></div>
            <Field label="Envío de nuevo" hint="Si el envío nuevo no lo pagan ustedes, poné 0.">
              <input className="input" type="number" min="0" inputMode="numeric" value={rehaciendo.envio} onChange={(e) => setRehaciendo((r) => ({ ...r, envio: e.target.value }))} />
            </Field>
            <div>
              Total al gasto: <b>{fmtARS(rehaciendo.costo.material + rehaciendo.costo.packaging + (Number(rehaciendo.envio) || 0))}</b>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}
