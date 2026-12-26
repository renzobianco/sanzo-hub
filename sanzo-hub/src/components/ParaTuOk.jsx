// «Para tu OK» (Santino, 2026-12-24): Claude arma piezas con el material que le pasan y las deja acá en tandas de una semana.
// El OK de un socio las manda a Buffer para su día y hora; sin OK no sale nada. Claude las carga por api/contenido.js.
import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { ConfirmDialog, EmptyState } from './ui/Primitives.jsx'
import InstagramPreviewPanel from './ui/InstagramPreview.jsx'
import { IconCheck, IconEdit, IconEye, IconTrash, IconUpload } from './ui/Icons.jsx'
import { contentCode, sortContent } from '../utils/calc.js'
import { fmtDate } from '../utils/format.js'
import { deleteContentMedia } from '../lib/supabase.js'
import { bufferReady } from '../lib/buffer.js'
import { programarPost, nombreRed } from '../lib/programar.js'
import { deMarca, instagramDe, useRubro } from '../lib/rubro.js'

/** Dónde dejan ellos las fotos y los videos de cada marca (carpetas de «Sanzo — Contenido» en Drive). */
const CARPETAS = {
  madre: 'https://drive.google.com/drive/folders/1jBt1lpvmZlj_BwFFRoPhm38hPX0lHrCA',
  pets: 'https://drive.google.com/drive/folders/17-y7JJrJLxxl7BO-yh2odvRsV0evRlUc',
  grabados: 'https://drive.google.com/drive/folders/1qmKjZ7LmOOOSwqUNRF743u_xFayiPtIK',
}
const esVideo = (url) => /\.(mp4|mov|webm|m4v)(\?|$)/i.test(url || '')
const yaPaso = (p) => new Date(`${p.date}T${p.time}:00`).getTime() < Date.now() + 5 * 60 * 1000

export const paraAprobar = (posts) => sortContent(posts.filter((p) => p.porClaude && ['En revisión', 'En edición'].includes(p.status)))

export default function ParaTuOk() {
  const { state, updateItem, removeItem, notify } = useApp()
  const rubro = useRubro()
  const piezas = paraAprobar(deMarca(state.contentPosts, rubro))
  const listas = piezas.filter((p) => p.status === 'En revisión')
  const enCambios = piezas.filter((p) => p.status === 'En edición')
  const [mandando, setMandando] = useState(false)
  const [viendo, setViendo] = useState(null)
  const [aBorrar, setABorrar] = useState(null)

  const aprobar = async (tanda) => {
    const vencidas = tanda.filter(yaPaso)
    if (vencidas.length) return notify(`${vencidas.map((p) => contentCode(p.seq)).join(', ')}: ese horario ya pasó. Elegí otro y volvé a dar el OK.`, 'error')
    setMandando(true)
    let programadas = 0
    const fallas = []
    for (const p of tanda) {
      // autoBufferAt: que la programación automática no la mande también mientras tanto.
      updateItem('contentPosts', p.id, { status: 'Listo para publicar', autoBufferAt: new Date().toISOString() })
      if (!bufferReady()) continue
      const { ok, fail } = await programarPost(p)
      if (ok.length) updateItem('contentPosts', p.id, { status: 'Cargado en Buffer', bufferPostIds: ok })
      if (ok.length && !fail.length) programadas++
      fallas.push(...fail.map((f) => `${contentCode(p.seq)} ${f}`))
    }
    setMandando(false)
    if (fallas.length) notify(`Con tu OK, pero no se pudo programar: ${[...new Set(fallas)].join(' · ')}. Quedó en el Calendario.`, 'error')
    else if (programadas) notify(programadas === 1 ? 'Programada en Buffer' : `${programadas} programadas en Buffer`)
    else notify('Con tu OK. Esta compu no tiene la clave de Buffer: programala desde el Calendario en la que la tiene.')
  }

  const descartar = (p) => {
    for (const u of [p.assetUrl, p.thumbnailUrl, ...(p.assetUrls || [])]) deleteContentMedia(u)
    removeItem('contentPosts', p.id)
    notify('Pieza descartada')
  }

  return (
    <div className="mt-16">
      <div className="row between mb-16" style={{ gap: 12, flexWrap: 'wrap' }}>
        <div>
          <strong>{listas.length ? `${listas.length} ${listas.length === 1 ? 'pieza espera' : 'piezas esperan'} tu OK` : 'Nada espera tu OK'}</strong>
          <span className="muted small">
            {enCambios.length > 0 && ` · ${enCambios.length} con cambios pedidos`} · @{instagramDe(rubro)}
          </span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <a className="btn btn-soft" href={CARPETAS[rubro]} target="_blank" rel="noreferrer">
            <IconUpload /> Pasarle material a Claude
          </a>
          {listas.length > 1 && (
            <button className="btn btn-primary" onClick={() => aprobar(listas)} disabled={mandando}>
              <IconCheck /> {mandando ? 'Programando…' : `OK a las ${listas.length}`}
            </button>
          )}
        </div>
      </div>

      {piezas.length === 0 && (
        <div className="card">
          <EmptyState title="No hay piezas nuevas" text="Dejá fotos o videos en la carpeta de esta cuenta. Claude arma la tanda de la semana y la vas a ver acá antes de que salga." />
        </div>
      )}

      <div className="okp-grilla">
        {[...listas, ...enCambios].map((p) => (
          <Pieza key={p.id} p={p} mandando={mandando} onCambiar={(patch) => updateItem('contentPosts', p.id, patch)} onOk={() => aprobar([p])} onVer={() => setViendo(p)} onDescartar={() => setABorrar(p)} />
        ))}
      </div>

      {viendo && <InstagramPreviewPanel post={viendo} onClose={() => setViendo(null)} />}
      <ConfirmDialog
        open={!!aBorrar}
        onClose={() => setABorrar(null)}
        onConfirm={() => descartar(aBorrar)}
        title="¿Descartar esta pieza?"
        message="Se borra del búnker con su archivo. El material original sigue en el Drive."
      />
    </div>
  )
}

function Pieza({ p, mandando, onCambiar, onOk, onVer, onDescartar }) {
  const [texto, setTexto] = useState(p.title)
  const [pidiendo, setPidiendo] = useState(false)
  const [cambio, setCambio] = useState('')
  // Si Claude corrige la pieza mientras está abierta, se ve el texto nuevo.
  const [base, setBase] = useState(p.title)
  if (base !== p.title) {
    setBase(p.title)
    setTexto(p.title)
  }
  const espera = p.status === 'En edición'
  const archivo = p.assetUrls?.[0] || p.assetUrl

  return (
    <article className="card okp">
      <button type="button" className="okp-foto" onClick={onVer} aria-label="Ver cómo queda en Instagram">
        {esVideo(archivo) ? <video src={archivo} poster={p.thumbnailUrl || undefined} muted playsInline preload="metadata" /> : <img src={archivo} alt="" />}
        <span className="okp-ver">
          <IconEye /> Ver como en Instagram
        </span>
      </button>
      <div className="okp-datos">
        <div className="small muted">
          {contentCode(p.seq)} · {p.format}
          {p.assetUrls?.length > 1 ? ` de ${p.assetUrls.length}` : ''} · {(p.networks || []).map(nombreRed).join(', ')}
        </div>
        {espera ? (
          <>
            <p className="okp-texto">{p.title}</p>
            <div className="okp-porque">
              <strong>Pediste:</strong> {p.correccion}
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onCambiar({ status: 'En revisión', correccion: '' })}>
              Dejarla como estaba
            </button>
          </>
        ) : (
          <>
            <textarea className="textarea" rows={3} aria-label="Texto de la publicación" value={texto} onChange={(e) => setTexto(e.target.value)} onBlur={() => (texto.trim() ? texto !== p.title && onCambiar({ title: texto.trim() }) : setTexto(p.title))} />
            {p.hashtags && <div className="small muted">{p.hashtags}</div>}
            <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
              <input className="input" type="date" aria-label="Día" value={p.date} onChange={(e) => e.target.value && onCambiar({ date: e.target.value })} />
              <input className="input" type="time" aria-label="Hora" value={p.time} onChange={(e) => e.target.value && onCambiar({ time: e.target.value })} />
            </div>
            {p.porQue && (
              <div className="okp-porque">
                <strong>Por qué esta:</strong> {p.porQue}
              </div>
            )}
            {pidiendo ? (
              <form
                className="stack"
                style={{ gap: 8 }}
                onSubmit={(e) => {
                  e.preventDefault()
                  if (cambio.trim()) onCambiar({ status: 'En edición', correccion: cambio.trim() })
                }}
              >
                <textarea className="textarea" rows={2} autoFocus aria-label="Qué cambiar" placeholder="Qué cambiarías" value={cambio} onChange={(e) => setCambio(e.target.value)} />
                <div className="row" style={{ gap: 8 }}>
                  <button className="btn btn-primary btn-sm" disabled={!cambio.trim()}>
                    Pedir el cambio
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPidiendo(false)}>
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              <div className="row okp-botones">
                <button type="button" className="btn btn-primary" onClick={onOk} disabled={mandando || texto !== p.title} title={`Sale el ${fmtDate(p.date)} a las ${p.time}`}>
                  <IconCheck /> OK
                </button>
                <button type="button" className="btn btn-soft" onClick={() => setPidiendo(true)}>
                  <IconEdit /> Cambiar algo
                </button>
                <button type="button" className="btn btn-icon danger" onClick={onDescartar} aria-label="Descartar" title="Descartar">
                  <IconTrash />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </article>
  )
}
