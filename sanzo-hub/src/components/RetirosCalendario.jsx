// Retiros en el Calendario: cuándo pasa cada cliente a buscar su pedido. Se arregla por chat y acá se pone
// día y hora; si cancela, se cambia a otro día. Lo guarda en la primera línea de la venta (retiroFecha/retiroHora).
import { useState } from 'react'
import { Modal } from './ui/Primitives.jsx'
import { fmtARS, fmtDate, todayISO } from '../utils/format.js'
import { linkWhatsapp } from '../lib/whatsapp.js'
import { BotonesCelu, arrastrable, soltable } from './CalendarioVistas.jsx'
import { cobroDe, ChipCobro, NotasPedido } from '../lib/cobro.jsx'

/** Compras que retiran en persona y todavía no pasaron a buscarla. */
export function retirosPendientes(compras) {
  return compras.filter((g) => g.destino?.retira && !g.retiradoEl && !(g.despachada && (g.despachadaEl || '') < '2026-12-02'))
}

const nombreDe = (g) => g.nombre || (g.handle ? `@${g.handle}` : 'Sin nombre')

export function RetiroPill({ g, onOpen }) {
  // Si te tiene que pagar, el retiro sale en rojo con 💵: se ve de un vistazo en el calendario.
  const cobro = cobroDe(g)
  return (
    <span
      {...arrastrable({ tipo: 'retiro', key: g.key })}
      className={`cal-post cal-retiro ${g.despachada ? 'listo' : ''} ${cobro.falta ? 'cobrar' : ''}`}
      title={`Retira ${nombreDe(g)}${g.retiroHora ? ` a las ${g.retiroHora}` : ''} · ${g.despachada ? 'listo para retirar' : 'todavía por preparar'} · ${cobro.texto}`}
      onClick={(e) => {
        e.stopPropagation()
        onOpen(g)
      }}
    >
      {/* 💵 adelante (no al final: en el mes se corta el nombre y no se vería). */}
      <span aria-hidden="true">{cobro.falta ? '💵' : '🛍️'}</span>
      <span className="txt">
        {g.retiroHora ? `${g.retiroHora} ` : ''}
        {nombreDe(g)}
      </span>
    </span>
  )
}

/** Franja con los retiros que todavía no tienen día: se tocan para agendarlos. */
export function RetirosSinFecha({ lista, onOpen, onSoltar }) {
  return (
    <div className="retiros-sin-fecha mb-12" title="Arrastralos a un día (o a una hora en Semana/Día), o tocalos para poner día y hora." {...soltable((dato) => onSoltar?.(dato))}>
      <span className="small strong">🛍️ Sin día ({lista.length}):</span>
      {!lista.length && <span className="small muted">ninguno · arrastrá uno acá para sacarle el día</span>}
      <div className="retiros-sin-fecha-lista">
        {lista.map((g) => (
          <RetiroPill key={g.key} g={g} onOpen={onOpen} />
        ))}
      </div>
    </div>
  )
}

export function RetiroModal({ g, onClose, onGuardar }) {
  const [fecha, setFecha] = useState(g.retiroFecha || todayISO())
  const [hora, setHora] = useState(g.retiroHora || '')
  const wa = linkWhatsapp(g.celular)
  return (
    <Modal open onClose={onClose} title={`Retira ${nombreDe(g)}`} subtitle={g.pedido?.numero ? `Pedido ${g.pedido.numero}` : g.canal}>
      <div className="retiro-modal">
        {/* Lo primero y bien grande: si te tiene que pagar o no. El detalle del pedido queda plegado. */}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <ChipCobro g={g} grande />
          {g.retiroHora && <span className="small">🕒 {g.retiroHora}</span>}
        </div>
        <NotasPedido g={g} />
        <details className="retiro-detalle">
          <summary>
            Qué lleva · {fmtARS(g.total)}
          </summary>
          <div className="retiro-que" style={{ marginTop: 6 }}>
            {g.items.map((it, i) => (
              <div key={i}>
                {it.cant > 1 ? `${it.cant}× ` : ''}
                {it.nombre}
                {it.opcion ? ` (${it.opcion})` : ''}
                {it.personalizacion ? <span className="muted"> · {it.personalizacion}</span> : null}
              </div>
            ))}
          </div>
          {g.destino?.linea && <div className="small muted">{g.destino.linea}</div>}
        </details>
        <div className={`small ${g.despachada ? 'pos' : 'warn'}`}>{g.despachada ? '✓ Listo para retirar' : '⏳ Todavía por preparar'}</div>

        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <label className="small muted">
            Día
            <input className="input" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>
          <label className="small muted">
            Hora
            <input className="input" type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </label>
        </div>

        {fecha && <BotonesCelu evento={{ titulo: `Retira ${nombreDe(g)}${g.pedido?.numero ? ` (${g.pedido.numero})` : ''}`, fecha, hora, duracion: 30, detalle: g.items.map((it) => `${it.cant > 1 ? `${it.cant}× ` : ''}${it.nombre}`).join(', ') + ` · ${cobroDe(g).texto}`, avisoMin: 60 }} />}

        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={!fecha} onClick={() => onGuardar({ retiroFecha: fecha, retiroHora: hora }, `Retiro de ${nombreDe(g)}: ${fmtDate(fecha)}${hora ? ` a las ${hora}` : ''}`)}>
            Guardar día y hora
          </button>
          {g.retiroFecha && (
            <button className="btn btn-ghost" onClick={() => onGuardar({ retiroFecha: '', retiroHora: '' }, 'Retiro sin día (vuelve a "Retiros sin día")')}>
              Sacar el día (canceló)
            </button>
          )}
          <button className="btn btn-soft" onClick={() => onGuardar({ retiradoEl: todayISO() }, `${nombreDe(g)} ya retiró su pedido`)}>
            ✓ Ya lo retiró
          </button>
          {wa && (
            <a className="btn btn-ghost" href={wa} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          )}
        </div>
      </div>
    </Modal>
  )
}
