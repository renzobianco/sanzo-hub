import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { PageHeader, Modal, ConfirmDialog, EmptyState, Field } from '../components/ui/Primitives.jsx'
import { IconPlus, IconSearch, IconEdit, IconCheck, IconX } from '../components/ui/Icons.jsx'
import { RESPUESTAS, CATEGORIAS } from '../data/respuestas.js'
import { buscarRespuestas } from '../lib/buscarRespuesta.js'
import { aMedida, conSaludo, nombreZona } from '../lib/respuestaAMedida.js'
import { armarCompras } from '../lib/compras.js'

/**
 * Respuestas rápidas para WhatsApp. Dos formas de llegar (Santino, 2026-12-13): pegar lo que escribió el cliente, y sale
 * la respuesta armada con sus datos (ciudad, producto, perro, número de pedido); o ir a una sección y elegirla.
 */
export default function Respuestas() {
  const { state, addItem, updateItem, removeItem, notify } = useApp()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [zona, setZona] = useState('') // cuando el lugar se repite en varias provincias
  const [copiada, setCopiada] = useState('')
  const [editando, setEditando] = useState(null)
  const [borrar, setBorrar] = useState(null)

  // Las del código + lo que editaron o agregaron (tabla de notas, tipo 'respuesta'; con `clave` = cambio sobre una del código).
  const { todas, ocultas } = useMemo(() => {
    const guardadas = (state.notes || []).filter((n) => n.tipo === 'respuesta')
    const cambios = new Map(guardadas.filter((n) => n.clave).map((n) => [n.clave, n]))
    const base = RESPUESTAS.map((b) => {
      const c = cambios.get(b.clave)
      return c ? { ...b, titulo: c.titulo, texto: c.texto, categoria: c.categoria, oculta: !!c.oculta, id: c.id, base: b } : { ...b, base: b }
    })
    const propias = guardadas.filter((n) => !n.clave).map((n) => ({ ...n, clave: n.id, buscar: '' }))
    const lista = [...propias, ...base]
    return { todas: lista.filter((x) => !x.oculta), ocultas: lista.filter((x) => x.oculta) }
  }, [state.notes])

  const buscando = q.trim().length > 0
  const compras = useMemo(() => armarCompras(state.sales, state.webOrders || [], () => ''), [state.sales, state.webOrders])
  const encontradas = useMemo(() => {
    if (!q.trim()) return []
    const propias = aMedida(q, { pedidos: state.webOrders || [], compras, zona })
    const sobran = new Set(propias.flatMap((x) => x.reemplaza))
    const generales = buscarRespuestas(todas, q).filter((x) => !sobran.has(x.clave))
    return [...propias.map((x) => ({ ...x, armada: true })), ...generales.slice(0, propias.length ? 2 : 4)].map((x) => ({ ...x, original: x, texto: conSaludo(q, x.texto) }))
  }, [todas, q, zona, compras, state.webOrders])
  const buscar = (v) => {
    setQ(v)
    setZona('')
  }
  const grupos = CATEGORIAS.map((c) => ({ c, items: todas.filter((x) => x.categoria === c) })).filter((x) => x.items.length)

  const copiar = async (x) => {
    try {
      await navigator.clipboard.writeText(x.texto)
      setCopiada(x.clave)
      setTimeout(() => setCopiada((k) => (k === x.clave ? '' : k)), 2000)
    } catch {
      notify('No se pudo copiar', 'error')
    }
  }

  // Cambio sobre una del código: la primera vez crea la fila; después la actualiza.
  const cambiarBase = (x, patch) => {
    if (x.id) updateItem('notes', x.id, patch)
    else addItem('notes', { tipo: 'respuesta', clave: x.clave, titulo: x.titulo, texto: x.texto, categoria: x.categoria, ...patch })
  }
  const guardar = () => {
    const datos = { titulo: editando.titulo.trim(), texto: editando.texto.trim(), categoria: editando.categoria }
    if (!datos.titulo || !datos.texto) return
    if (editando.base) cambiarBase(editando, datos)
    else if (editando.id) updateItem('notes', editando.id, datos)
    else addItem('notes', { tipo: 'respuesta', ...datos })
    notify('Respuesta guardada')
    setEditando(null)
  }
  const sacar = (x) => {
    if (x.base) cambiarBase(x, { oculta: true })
    else removeItem('notes', x.id)
    setEditando(null)
  }

  return (
    <div>
      <PageHeader eyebrow="WhatsApp" title="Respuestas" subtitle="Pegá el mensaje del cliente y te armo la respuesta, o elegila por sección.">
        <button className="btn btn-primary" onClick={() => setEditando({ titulo: '', texto: '', categoria: cat || CATEGORIAS[0] })}>
          <IconPlus /> Nueva respuesta
        </button>
      </PageHeader>

      <div className="respuestas-filtros">
        <div className="search">
          <IconSearch />
          <input
            className="input"
            autoFocus={window.matchMedia('(min-width: 901px)').matches}
            placeholder="Pegá acá lo que te escribió el cliente"
            value={q}
            onChange={(e) => buscar(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && encontradas[0]) copiar(encontradas[0])
              if (e.key === 'Escape') buscar('')
            }}
            aria-label="Buscar respuesta"
          />
          {buscando && (
            <button type="button" className="respuestas-limpiar" onClick={() => buscar('')} aria-label="Borrar la búsqueda">
              <IconX />
            </button>
          )}
        </div>
        {!buscando && (
          <div className="respuestas-cats">
            {['', ...CATEGORIAS].map((c) => (
              <button key={c} type="button" className={`respuestas-cat ${cat === c ? 'on' : ''}`} aria-pressed={cat === c} onClick={() => setCat(c)}>
                {c || 'Todas'}
              </button>
            ))}
          </div>
        )}
      </div>

      {buscando ? (
        encontradas.length ? (
          <div className="respuestas-encontradas">
            {encontradas.map((x, i) => (
              <Tarjeta key={x.clave} x={x} primera={i === 0} copiada={copiada === x.clave} onCopiar={() => copiar(x)} onEditar={x.armada ? null : () => setEditando({ ...x.original })} onZona={setZona} />
            ))}
          </div>
        ) : (
          <EmptyState compact title="No encontré una respuesta para eso" text="Probá con otra palabra, o guardala para la próxima." action={() => setEditando({ titulo: q.trim().slice(0, 80), texto: '', categoria: CATEGORIAS[0] })} actionLabel="Crear respuesta" />
        )
      ) : cat ? (
        <div className="respuestas-lista">
          {todas.filter((x) => x.categoria === cat).map((x) => (
            <Tarjeta key={x.clave} x={x} copiada={copiada === x.clave} onCopiar={() => copiar(x)} onEditar={() => setEditando({ ...x })} />
          ))}
        </div>
      ) : (
        <div className="respuestas-temas">
          {grupos.map(({ c, items }) => (
            <section key={c} className="card respuestas-tema">
              <h2>{c}</h2>
              {items.map((x) => (
                <div key={x.clave} className={`respuesta-fila ${copiada === x.clave ? 'copiada' : ''}`}>
                  <button type="button" className="respuesta-pregunta" onClick={() => copiar(x)} title={x.texto}>
                    {copiada === x.clave ? <><IconCheck /> Copiado</> : x.titulo}
                  </button>
                  <button type="button" className="btn btn-icon" onClick={() => setEditando({ ...x })} aria-label={`Ver o editar: ${x.titulo}`} title="Ver o editar">
                    <IconEdit />
                  </button>
                </div>
              ))}
            </section>
          ))}
        </div>
      )}

      {ocultas.length > 0 && (
        <div className="muted small respuestas-ocultas">
          Sacadas:{' '}
          {ocultas.map((x) => (
            <button key={x.clave} type="button" className="venta-rotulo-link" onClick={() => updateItem('notes', x.id, { oculta: false })} title="Volver a mostrarla">
              {x.titulo}
            </button>
          ))}
        </div>
      )}

      <Modal open={!!editando} onClose={() => setEditando(null)} title={editando?.clave ? 'Editar respuesta' : 'Nueva respuesta'} subtitle="La ven los dos.">
        {editando && (
          <div className="stack" style={{ gap: 14 }}>
            <Field label="Qué preguntan">
              <input className="input" value={editando.titulo} onChange={(e) => setEditando({ ...editando, titulo: e.target.value })} placeholder="Ej: ¿Hacen envíos a Rosario?" />
            </Field>
            <Field label="Tema">
              <select className="select" value={editando.categoria} onChange={(e) => setEditando({ ...editando, categoria: e.target.value })}>
                {CATEGORIAS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="Respuesta">
              <textarea className="textarea" rows={9} lang="es" spellCheck value={editando.texto} onChange={(e) => setEditando({ ...editando, texto: e.target.value })} />
            </Field>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-primary" disabled={!editando.titulo.trim() || !editando.texto.trim()} onClick={guardar}>
                Guardar
              </button>
              {editando.base && editando.id && (
                <button className="btn btn-ghost" onClick={() => setEditando({ ...editando, titulo: editando.base.titulo, texto: editando.base.texto, categoria: editando.base.categoria })}>
                  Volver al texto original
                </button>
              )}
              {editando.clave && (
                <button className="btn btn-ghost" onClick={() => (editando.base ? sacar(editando) : setBorrar(editando))}>
                  {editando.base ? 'Sacar de la lista' : 'Borrar'}
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!borrar} onClose={() => setBorrar(null)} onConfirm={() => { sacar(borrar); setBorrar(null) }} title="¿Borrar esta respuesta?" message={borrar ? `Se borra «${borrar.titulo}» para los dos.` : ''} />
    </div>
  )
}

function Tarjeta({ x, primera = false, copiada, onCopiar, onEditar, onZona }) {
  return (
    <article className={`card respuesta ${primera ? 'primera' : ''}`}>
      <div className="respuesta-cabeza">
        <h3>{x.titulo}</h3>
        {onEditar && (
          <button type="button" className="btn btn-icon" onClick={onEditar} aria-label={`Editar: ${x.titulo}`} title="Editar">
            <IconEdit />
          </button>
        )}
      </div>
      {x.otros?.length > 1 && (
        <div className="respuesta-zonas">
          <span className="muted small">Hay más de un lugar con ese nombre:</span>
          {x.otros.map((o) => (
            <button key={o.zona} type="button" className={`respuestas-cat ${o.zona === x.zona ? 'on' : ''}`} aria-pressed={o.zona === x.zona} onClick={() => onZona(o.zona)}>
              {nombreZona(o.zona)}
            </button>
          ))}
        </div>
      )}
      <p className="respuesta-texto">{x.texto}</p>
      <button type="button" className={`btn btn-sm ${!copiada && (primera || !onZona) ? 'btn-primary' : 'btn-soft'}`} onClick={onCopiar}>
        {copiada ? <><IconCheck /> Copiado</> : primera ? 'Copiar (Enter)' : 'Copiar'}
      </button>
    </article>
  )
}
