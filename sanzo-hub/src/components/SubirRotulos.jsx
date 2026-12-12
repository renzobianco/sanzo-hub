// Subir de una vez los PDF de Fácil Uno (se bajan de a uno y sin el nombre del cliente). El búnker lee cada
// uno, propone de quién es y NO guarda nada hasta que se confirma: un rótulo mal puesto es un envío mal hecho.
import { useState } from 'react'
import { useApp } from '../context/AppContext.jsx'
import { Modal } from './ui/Primitives.jsx'
import { IconUpload } from './ui/Icons.jsx'
import { detectarRotulos } from '../lib/rotulos.js'
import { cargarRotulo } from './Rotulos.jsx'

const quien = (g) => [g.nombre, g.pedido?.numero].filter(Boolean).join(' · ')

export default function SubirRotulos({ compras, onCambio, onListo }) {
  const { notify } = useApp()
  const [leidos, setLeidos] = useState(null) // [{ file, archivo, g, seguro, motivo, para }]
  const [ocupado, setOcupado] = useState('')

  const elegir = async (files) => {
    if (!files.length) return
    setOcupado('Leyendo…')
    try {
      const res = await detectarRotulos(files, compras)
      // Solo vienen puestos los que son seguros; los dudosos los elige la persona.
      setLeidos(res.map((r) => ({ ...r, para: r.seguro ? r.g.key : '' })))
    } catch (e) {
      notify('No se pudo leer el PDF: ' + e.message, 'error')
    }
    setOcupado('')
  }

  const asignados = (leidos || []).filter((r) => r.para)
  const repetidos = new Set(asignados.map((r) => r.para).filter((k, i, a) => a.indexOf(k) !== i))

  const guardar = async () => {
    setOcupado('Guardando…')
    const listos = []
    const fallaron = []
    const sinCodigo = []
    for (const r of asignados) {
      const g = compras.find((x) => x.key === r.para)
      // Ya se confirmó en esta ventana de quién es cada PDF: el código se guarda aunque el nombre no coincida.
      const res = g ? await cargarRotulo(g, r.file, onCambio, () => {}, { confirmado: true }) : { ok: false }
      if (!res.ok) fallaron.push(r.archivo)
      else {
        listos.push(g.key)
        if (!res.codigo) sinCodigo.push(g.nombre || r.archivo)
      }
    }
    if (fallaron.length) notify(`No se pudieron subir: ${fallaron.join(', ')}`, 'error')
    else if (sinCodigo.length) notify(`Cargados, pero no pude leer el código de seguimiento de ${sinCodigo.join(', ')}: cargalo a mano en 4 Avisar.`, 'error')
    else notify(listos.length === 1 ? 'Rótulo cargado, con su seguimiento' : `${listos.length} rótulos cargados, cada uno con su seguimiento`)
    onListo?.(listos)
    setLeidos(null)
    setOcupado('')
  }

  const ver = (file) => window.open(URL.createObjectURL(file), '_blank')

  return (
    <>
      <label className="btn btn-sm" title="Podés elegir varios PDF a la vez">
        <IconUpload /> {ocupado || 'Subir PDF de Fácil Uno'}
        <input
          type="file"
          accept="application/pdf,.pdf"
          multiple
          hidden
          disabled={!!ocupado}
          onChange={(e) => {
            elegir([...e.target.files])
            e.target.value = ''
          }}
        />
      </label>
      <Modal open={!!leidos} onClose={() => !ocupado && setLeidos(null)} title="¿Está bien cada rótulo?" subtitle="Revisá de quién es cada PDF. No se guarda nada hasta que confirmes.">
        {leidos && (
          <>
            <div className="subir-rotulos">
              {leidos.map((r, i) => (
                <div key={i} className={`subir-rotulo ${!r.para ? 'sin' : repetidos.has(r.para) ? 'mal' : 'ok'}`}>
                  <div className="subir-rotulo-cabeza">
                    <span className="small muted">{r.archivo}</span>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => ver(r.file)}>
                      Ver PDF
                    </button>
                  </div>
                  <select className="select" value={r.para} onChange={(e) => setLeidos(leidos.map((x, j) => (j === i ? { ...x, para: e.target.value } : x)))}>
                    <option value="">No asignar</option>
                    {compras.map((g) => (
                      <option key={g.key} value={g.key}>
                        {quien(g)}
                        {g.rotulo ? ' (ya tiene rótulo)' : ''}
                      </option>
                    ))}
                  </select>
                  <div className="small">
                    {repetidos.has(r.para) ? '⛔ Hay dos PDF para este mismo pedido' : r.seguro && r.para === r.g.key ? `✓ ${r.motivo}` : r.para ? '✋ Lo elegiste vos' : `⚠ ${r.motivo}`}
                  </div>
                </div>
              ))}
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" className="btn btn-ghost" disabled={!!ocupado} onClick={() => setLeidos(null)}>
                Cancelar
              </button>
              <button type="button" className="btn btn-primary" disabled={!!ocupado || !asignados.length || repetidos.size > 0} onClick={guardar}>
                {ocupado || (asignados.length === 1 ? 'Guardar 1 rótulo' : `Guardar ${asignados.length} rótulos`)}
              </button>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}
