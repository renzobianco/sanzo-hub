// Notas pegadas, como en la heladera: un socio le deja un post-it al otro y al otro le aparece encima del
// Inicio apenas entra, hasta que lo saca; si está en otra sección le avisa. Se guardan en la tabla de notas con tipo: 'heladera' (la página de
// Notas no las muestra).
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../context/AppContext.jsx'
import { Modal } from './ui/Primitives.jsx'
import { ImageUpload } from './ui/ImageUpload.jsx'
import { fmtRelative } from '../utils/format.js'
import { EVENTO_PEGAR_NOTA } from '../lib/pegarNota.js'
import { notificar } from '../lib/avisoVenta.js'

// Para ver cómo le queda al otro sin mandar nada: agregar ?nota a la dirección.
const prueba = new URLSearchParams(window.location.search).has('nota')

const enInicio = () => ['', '#', '#dashboard'].includes(window.location.hash)
const alCambiarSeccion = (fn) => {
  window.addEventListener('hashchange', fn)
  return () => window.removeEventListener('hashchange', fn)
}

export default function NotasPegadas() {
  const { state, currentUser, addItem, removeItem, notify } = useApp()
  const [escribiendo, setEscribiendo] = useState(false)
  const [texto, setTexto] = useState('')
  const [foto, setFoto] = useState(null)
  const [ejemplo, setEjemplo] = useState(prueba)
  const inicio = useSyncExternalStore(alCambiarSeccion, enInicio)

  useEffect(() => {
    const abrir = (e) => {
      if (e.detail) setTexto(e.detail)
      setEscribiendo(true)
    }
    window.addEventListener(EVENTO_PEGAR_NOTA, abrir)
    return () => window.removeEventListener(EVENTO_PEGAR_NOTA, abrir)
  }, [])

  const otro = Object.keys(state.partners || {}).find((p) => p !== currentUser)
  const nombre = (id) => state.partners[id]?.name || 'tu socio'
  const pegadas = (state.notes || []).filter((n) => n.tipo === 'heladera').sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
  const paraMi = pegadas.filter((n) => n.para === currentUser)
  if (ejemplo && otro) paraMi.push({ id: 'ejemplo', authorId: otro, content: 'Acordate de despachar los pedidos antes de las 18', createdAt: new Date().toISOString() })
  const sacar = (id) => (id === 'ejemplo' ? setEjemplo(false) : removeItem('notes', id))
  const ultima = paraMi[paraMi.length - 1]

  // Si la pestaña está de fondo, además salta el aviso del navegador (si tiene las notificaciones permitidas).
  useEffect(() => {
    if (!ultima || ultima.id === 'ejemplo' || document.visibilityState === 'visible') return
    notificar(`📌 ${nombre(ultima.authorId)} te pegó una nota`, ultima.content || 'Te dejó una foto')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultima?.id])
  const queDeje = pegadas.filter((n) => n.authorId === currentUser && n.para !== currentUser)

  if (!currentUser || !otro) return null

  const pegar = (e) => {
    e.preventDefault()
    if (!texto.trim() && !foto) return
    addItem('notes', { tipo: 'heladera', para: otro, authorId: currentUser, content: texto.trim(), foto })
    notify(`Le quedó pegada a ${nombre(otro)}: la ve apenas entre`)
    setTexto('')
    setFoto(null)
    setEscribiendo(false)
  }

  return (
    <>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEscribiendo(true)} title={`Dejarle una nota pegada a ${nombre(otro)}`}>
        📌 <span className="hide-mobile">Pegar nota</span>
        {queDeje.length > 0 && <span className="pegada-cuenta">{queDeje.length}</span>}
      </button>

      {paraMi.length > 0 &&
        !inicio &&
        createPortal(
          <div className="pegada-aviso" role="alert">
            <span className="pegada-aviso-pin" aria-hidden="true">📌</span>
            <span>
              <b>{nombre(ultima.authorId)} te pegó {paraMi.length > 1 ? `${paraMi.length} notas` : 'una nota'}</b>
              <span className="pegada-aviso-texto">{ultima.content || 'Te dejó una foto'}</span>
            </span>
            <button type="button" onClick={() => (window.location.hash = 'dashboard')}>
              Ver
            </button>
          </div>,
          document.body,
        )}

      {paraMi.length > 0 &&
        inicio &&
        createPortal(
          <div className="pegadas">
            {paraMi.map((n) => (
              <div key={n.id} className="pegada" role="alert">
                <span className="pegada-cinta" aria-hidden="true" />
                <div className="pegada-de">{nombre(n.authorId)} te dejó una nota</div>
                {n.content && <div className="pegada-texto">{n.content}</div>}
                {n.foto && <img src={n.foto} alt="" className="pegada-foto" />}
                <div className="pegada-pie">
                  <span>{fmtRelative(n.createdAt)}</span>
                  <button type="button" onClick={() => sacar(n.id)}>
                    ✓ Ya la vi, sacar
                  </button>
                </div>
              </div>
            ))}
          </div>,
          document.body,
        )}

      <Modal open={escribiendo} onClose={() => setEscribiendo(false)} title={`Nota para ${nombre(otro)}`} subtitle="Le aparece pegada en su Inicio hasta que la saque. Si está en otra sección, le avisa." size="narrow">
        <form onSubmit={pegar} className="stack" style={{ gap: 12 }}>
          <textarea className="textarea" rows={4} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={`${nombre(otro)}, acordate de…`} maxLength={300} autoFocus />
          <ImageUpload value={foto} onChange={setFoto} size={90} text="Foto (opcional)" maxSize={700} />
          <button type="submit" className="btn btn-primary btn-block" disabled={!texto.trim() && !foto}>
            📌 Pegársela a {nombre(otro)}
          </button>
        </form>
        {queDeje.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <div className="small strong">Todavía no la sacó</div>
            {queDeje.map((n) => (
              <div key={n.id} className="row between" style={{ gap: 10, marginTop: 8, flexWrap: 'nowrap' }}>
                <span className="small">{n.content || '📷 Foto'}</span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeItem('notes', n.id)}>
                  Despegar
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </>
  )
}
