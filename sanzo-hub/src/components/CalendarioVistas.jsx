// Calendario tipo Google: vistas de Semana y Día con las horas, eventos propios y el recordatorio al celu
// (se agrega a Google Calendar o se baja como .ics, y el calendario del teléfono avisa).
// Los eventos se guardan en la tabla de notas con tipo: 'evento' (la página de Notas no los muestra).
import { useState } from 'react'
import { Modal } from './ui/Primitives.jsx'
import { addDays, fmtDate, todayISO } from '../utils/format.js'

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
const HORAS = Array.from({ length: 16 }, (_, i) => i + 7) // 7 a 22 h

export const TIPOS_EVENTO = [
  { value: 'cliente', label: 'Clientes' },
  { value: 'contenido', label: 'Contenido' },
  { value: 'otro', label: 'Otro' },
]
export const QUIEN_EVENTO = [
  { value: 'ambos', label: 'Los dos' },
  { value: 'santino', label: 'Santino' },
  { value: 'renzo', label: 'Renzo' },
]

/** Lunes de la semana de una fecha. */
export function lunesDe(iso) {
  const d = new Date(`${iso}T12:00:00`)
  return addDays(iso, -((d.getDay() + 6) % 7))
}

const diaLargo = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })

// ---------- Recordatorio al celu ----------
const compacta = (fecha, hora) => `${fecha.replaceAll('-', '')}T${(hora || '09:00').replace(':', '')}00`
function finDe(fecha, hora, minutos) {
  const d = new Date(`${fecha}T${hora || '09:00'}:00`)
  d.setMinutes(d.getMinutes() + (Number(minutos) || 30))
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(d.getHours())}${p(d.getMinutes())}00`
}

/** Link que abre Google Calendar con el evento cargado: al guardarlo, Google avisa en el celu. */
export function linkGoogleCalendar({ titulo, fecha, hora, duracion = 30, detalle = '' }) {
  const dates = hora ? `${compacta(fecha, hora)}/${finDe(fecha, hora, duracion)}` : `${fecha.replaceAll('-', '')}/${addDays(fecha, 1).replaceAll('-', '')}`
  const q = new URLSearchParams({ action: 'TEMPLATE', text: titulo, dates, details: detalle, ctz: 'America/Argentina/Buenos_Aires' })
  return `https://calendar.google.com/calendar/render?${q}`
}

/** Archivo .ics con alarma (para el calendario del iPhone o cualquier otro). */
export function bajarIcs({ titulo, fecha, hora, duracion = 30, detalle = '', avisoMin = 30 }) {
  const esc = (s) => String(s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n')
  const inicio = hora ? `DTSTART;TZID=America/Argentina/Buenos_Aires:${compacta(fecha, hora)}` : `DTSTART;VALUE=DATE:${fecha.replaceAll('-', '')}`
  const fin = hora ? `DTEND;TZID=America/Argentina/Buenos_Aires:${finDe(fecha, hora, duracion)}` : `DTEND;VALUE=DATE:${addDays(fecha, 1).replaceAll('-', '')}`
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Sanzo Hub//Calendario//ES',
    'BEGIN:VEVENT',
    `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@sanzo-hub`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    inicio,
    fin,
    `SUMMARY:${esc(titulo)}`,
    `DESCRIPTION:${esc(detalle)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(titulo)}`,
    `TRIGGER:-PT${Number(avisoMin) || 0}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${titulo.replace(/[^\w\sáéíóúñ-]/gi, '').trim() || 'evento'}.ics` })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function BotonesCelu({ evento }) {
  return (
    <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
      <a className="btn btn-soft btn-sm" href={linkGoogleCalendar(evento)} target="_blank" rel="noreferrer" title="Lo agrega a tu Google Calendar: el celu te avisa antes">
        📲 Recordatorio al celu (Google)
      </a>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => bajarIcs(evento)} title="Para el calendario del iPhone u otro: abrís el archivo y queda con aviso">
        Bajar para iPhone (.ics)
      </button>
    </div>
  )
}

// ---------- Eventos ----------
export function EventoPill({ ev, onOpen }) {
  return (
    <span
      {...arrastrable({ tipo: 'evento', id: ev.id })}
      className={`cal-post cal-evento t-${ev.tipoEvento || 'otro'}`}
      title={`${ev.hora ? `${ev.hora} · ` : ''}${ev.titulo}${ev.quien && ev.quien !== 'ambos' ? ` · ${ev.quien === 'santino' ? 'Santino' : 'Renzo'}` : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        onOpen(ev)
      }}
    >
      <span aria-hidden="true">📌</span>
      <span className="txt">
        {ev.hora ? `${ev.hora} ` : ''}
        {ev.titulo}
      </span>
    </span>
  )
}

export function EventoModal({ evento, inicial, onClose, onGuardar, onBorrar }) {
  const [f, setF] = useState(() => ({ titulo: '', fecha: todayISO(), hora: '', duracion: 30, tipoEvento: 'otro', quien: 'ambos', detalle: '', avisoMin: 30, ...(inicial || {}), ...(evento || {}) }))
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  const listo = f.titulo.trim() && f.fecha
  return (
    <Modal open onClose={onClose} title={evento?.id ? 'Evento' : 'Nuevo evento'} subtitle="Queda en el Calendario de los dos. Para que te avise el celu, tocá Recordatorio al celu.">
      <div className="retiro-modal">
        <label className="small muted">
          Qué es
          <input className="input" autoFocus value={f.titulo} onChange={(e) => set('titulo', e.target.value)} placeholder="Ej: pasa Juan a buscar el collar / grabar reel del arnés" />
        </label>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <label className="small muted">
            Día
            <input className="input" type="date" value={f.fecha} onChange={(e) => set('fecha', e.target.value)} />
          </label>
          <label className="small muted">
            Hora (opcional)
            <input className="input" type="time" value={f.hora} onChange={(e) => set('hora', e.target.value)} />
          </label>
          <label className="small muted">
            Dura
            <select className="select" value={f.duracion} onChange={(e) => set('duracion', Number(e.target.value))}>
              {[15, 30, 60, 90, 120, 180].map((m) => (
                <option key={m} value={m}>
                  {m < 60 ? `${m} min` : `${m / 60} h`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <label className="small muted">
            Es de
            <select className="select" value={f.tipoEvento} onChange={(e) => set('tipoEvento', e.target.value)}>
              {TIPOS_EVENTO.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="small muted">
            Para
            <select className="select" value={f.quien} onChange={(e) => set('quien', e.target.value)}>
              {QUIEN_EVENTO.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="small muted">
            Avisar (iPhone)
            <select className="select" value={f.avisoMin} onChange={(e) => set('avisoMin', Number(e.target.value))}>
              {[
                [0, 'A la hora'],
                [10, '10 min antes'],
                [30, '30 min antes'],
                [60, '1 h antes'],
                [1440, '1 día antes'],
              ].map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="small muted">
          Notas
          <textarea className="input" rows={2} value={f.detalle} onChange={(e) => set('detalle', e.target.value)} />
        </label>
        {listo && <BotonesCelu evento={f} />}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-primary" disabled={!listo} onClick={() => onGuardar({ ...f, titulo: f.titulo.trim() }, evento?.id)}>
            Guardar
          </button>
          {evento?.id && (
            <button className="btn btn-ghost" onClick={() => onBorrar(evento)}>
              Borrar
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}

// ---------- Semana y Día ----------
/** Todo lo de un día ordenado por hora: [{ hora, nodo }] (hora '' = sin hora). */
function enHoras(cosas) {
  const sinHora = cosas.filter((c) => !c.hora)
  const porHora = new Map()
  for (const c of cosas.filter((x) => x.hora)) {
    const h = Number(c.hora.slice(0, 2))
    const k = Math.min(Math.max(h, HORAS[0]), HORAS[HORAS.length - 1])
    if (!porHora.has(k)) porHora.set(k, [])
    porHora.get(k).push(c)
  }
  for (const arr of porHora.values()) arr.sort((a, b) => a.hora.localeCompare(b.hora))
  return { sinHora, porHora }
}

/**
 * Grilla de horas para `dias` (1 = vista Día, 7 = vista Semana). `cosasDe(fecha)` devuelve
 * [{ key, hora, nodo }] con la pastilla ya armada (publicación, retiro o evento).
 */
export function GrillaHoras({ dias, today, cosasDe, onDia, onHora, onSoltar }) {
  const porDia = dias.map((d) => ({ d, ...enHoras(cosasDe(d)) }))
  const haySinHora = porDia.some((x) => x.sinHora.length)
  return (
    <div className={`grilla-horas ${dias.length === 1 ? 'un-dia' : ''}`} style={{ '--cols': dias.length }}>
      <div className="gh-esquina" />
      {porDia.map(({ d }, i) => (
        <button key={d} type="button" className={`gh-cabeza ${d === today ? 'hoy' : ''}`} onClick={() => onDia(d)}>
          {dias.length === 1 ? diaLargo(d) : `${DIAS[i]} ${Number(d.slice(8, 10))}`}
        </button>
      ))}
      {haySinHora && (
        <>
          <div className="gh-hora">Todo el día</div>
          {porDia.map(({ d, sinHora }) => (
            <div key={d} className="gh-celda sin-hora" {...soltable((dato) => onSoltar?.(dato, d, ''))}>
              {sinHora.map((c) => (
                <div key={c.key}>{c.nodo}</div>
              ))}
            </div>
          ))}
        </>
      )}
      {HORAS.map((h) => (
        <div key={h} className="gh-fila">
          <div className="gh-hora">{`${String(h).padStart(2, '0')}:00`}</div>
          {porDia.map(({ d, porHora }) => (
            <div key={d} className={`gh-celda ${d === today ? 'hoy' : ''}`} onClick={() => onHora(d, `${String(h).padStart(2, '0')}:00`)} {...soltable((dato) => onSoltar?.(dato, d, `${String(h).padStart(2, '0')}:00`))}>
              {(porHora.get(h) || []).map((c) => (
                <div key={c.key}>{c.nodo}</div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function diasDeSemana(fecha) {
  const l = lunesDe(fecha)
  return Array.from({ length: 7 }, (_, i) => addDays(l, i))
}

export function tituloRango(vista, fecha) {
  if (vista === 'dia') return diaLargo(fecha)
  const dias = diasDeSemana(fecha)
  return `Semana del ${fmtDate(dias[0]).slice(0, 5)} al ${fmtDate(dias[6]).slice(0, 5)}`
}

// ---------- Arrastrar y soltar (retiros y eventos) ----------
const TIPO_ARRASTRE = 'application/x-sanzo-cal'
/** Props para que una pastilla se pueda arrastrar: `dato` = { tipo: 'retiro', key } o { tipo: 'evento', id }. */
export const arrastrable = (dato) => ({
  draggable: true,
  onDragStart: (e) => {
    e.stopPropagation()
    e.dataTransfer.setData(TIPO_ARRASTRE, JSON.stringify(dato))
    e.dataTransfer.effectAllowed = 'move'
  },
})
/** Props para un lugar donde se puede soltar. `alSoltar(dato)` recibe lo que se arrastró. */
export const soltable = (alSoltar) => ({
  onDragOver: (e) => {
    if (!e.dataTransfer.types.includes(TIPO_ARRASTRE)) return
    e.preventDefault()
    e.currentTarget.classList.add('soltar-aca')
  },
  onDragLeave: (e) => e.currentTarget.classList.remove('soltar-aca'),
  onDrop: (e) => {
    e.currentTarget.classList.remove('soltar-aca')
    const raw = e.dataTransfer.getData(TIPO_ARRASTRE)
    if (!raw) return
    e.preventDefault()
    try {
      alSoltar(JSON.parse(raw))
    } catch {
      /* nada */
    }
  },
})
