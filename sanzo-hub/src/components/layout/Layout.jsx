import { useEffect, useRef, useState } from 'react'
import { useApp } from '../../context/AppContext.jsx'
import { ImageUpload, Avatar } from '../ui/ImageUpload.jsx'
import { Modal, ConfirmDialog, PawRow } from '../ui/Primitives.jsx'
import { BrandMark, IconDownload, IconUpload, IconMore, IconX, IconLogout, IconAlert, IconSettings, IconPaw, IconTrash, IconRefresh, IconEdit } from '../ui/Icons.jsx'
import { fmtDateTime, fmtNum } from '../../utils/format.js'
import { supabase, MEDIA_BUCKET } from '../../lib/supabase.js'
import { TEMAS, temaGuardado, elegirTema } from '../../lib/tema.js'
import { MusicaSync, useEscuchandoSocio, OndasMusica } from '../Musica.jsx'
import { LlamadaMini, useLlamada } from '../Llamada.jsx'
import { RUBROS, grabadosPorHacer } from '../../lib/rubro.js'
import NotasPegadas from '../NotasPegadas.jsx'
import { avisoPrendido, prenderAviso, habilitarSonido, sonarVenta, sonarCaja, pedirPermisoNotificaciones, notificar } from '../../lib/avisoVenta.js'

// ---------- Qué marca ver ----------
export function Rubros({ rubro, onRubro, className = '' }) {
  const { state } = useApp()
  const porHacer = grabadosPorHacer(state.sales)
  return (
    <div className={`rubros ${className}`} role="group" aria-label="Qué marca ver">
      {RUBROS.map((r) => (
        <button key={r.id} type="button" className={rubro === r.id ? 'on' : ''} aria-pressed={rubro === r.id} onClick={() => onRubro(r.id)}>
          {r.nombre}
          {r.id === 'grabados' && porHacer > 0 && <span title={`${porHacer} ${porHacer === 1 ? 'pedido' : 'pedidos'} de Grabados por hacer`}>{porHacer}</span>}
        </button>
      ))}
    </div>
  )
}

// ---------- Sidebar (desktop) ----------
export function Sidebar({ items, current, onNavigate, onEditMenu, rubro }) {
  const { state, updateSettings, exportBackup } = useApp()
  const noLeidos = useLlamada()?.noLeidos || 0
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <ImageUpload value={state.settings.logoImage} onChange={(v) => updateSettings({ logoImage: v })} shape="round" size={46} showText={false} maxSize={400} />
        <div>
          <div className="brand-name">El Búnker</div>
          <div className="brand-sub">SANZO</div>
        </div>
      </div>
      {items.map((it, i) => {
        const Icon = it.icon
        const tecla = i < 9 ? String(i + 1) : i === 9 ? '0' : null
        return (
          <button key={it.key} className={`nav-item ${current === it.key ? 'active' : ''} ${it.color ? 'has-color' : ''}`} style={navColorStyle(it)} onClick={() => onNavigate(it.key)} title={tecla ? `Atajo: tecla ${tecla}` : undefined}>
            <Icon />
            {it.label}
            {it.key === 'llamada' && noLeidos > 0 && <span className="nav-noleidos" title="Mensajes sin leer en el chat de la sala">{noLeidos}</span>}
            {tecla && <kbd className="nav-tecla">{tecla}</kbd>}
          </button>
        )
      })}
      {rubro === 'pets' && (
        <button className="nav-edit-link" onClick={onEditMenu}>
          <IconEdit /> Acomodar menú
        </button>
      )}
      <div className="sidebar-footer">
        <SyncStatus />
        <button className="btn btn-soft btn-sm btn-block" onClick={exportBackup}>
          <IconDownload /> Exportar backup
        </button>
        <BackupStatus />
      </div>
      <LlamadaMini onAbrir={() => onNavigate('llamada')} />
    </aside>
  )
}

// ---------- Estado de sincronización con la base compartida ----------
function SyncStatus() {
  const { state, online, activePartners, currentUser } = useApp()
  const others = activePartners.filter((p) => p !== currentUser)
  const escuchando = useEscuchandoSocio()
  const conMusica = online && escuchando && others.includes(escuchando.por)
  return (
    <div className="row" style={{ justifyContent: 'center', gap: 6, padding: '2px 0 8px', flexWrap: 'wrap' }}>
      <span
        className="small"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: online ? 'var(--green)' : 'var(--terra)', fontWeight: 600 }}
        title={online ? 'Conectado a la base compartida' : 'Sin conexión: los cambios no se están guardando'}
      >
        <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor', display: 'inline-block' }} />
        {online ? 'En vivo' : 'Sin conexión'}
      </span>
      {conMusica && (() => {
        const p = state.partners[escuchando.por]
        const nombre = p?.name || (escuchando.por === 'santino' ? 'Santino' : 'Renzo')
        return (
          <span className="musica-quien" title={escuchando.set ? `${escuchando.genero}: ${escuchando.set}` : undefined}>
            <Avatar src={p?.photo} name={nombre} size={20} />
            <span className="musica-quien-texto">
              <span>
                <OndasMusica /> {nombre} está escuchando <b>{escuchando.genero}</b>
              </span>
              {escuchando.set && <span className="musica-quien-set">{escuchando.set}</span>}
            </span>
          </span>
        )
      })()}
      {online && others.length > 0 && !conMusica && (
        <span className="small muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          ·
          {others.map((o) => {
            const p = state.partners[o]
            const nombre = p?.name || (o === 'santino' ? 'Santino' : 'Renzo')
            return (
              <span key={o} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }} title={`${nombre} también está en el búnker`}>
                <Avatar src={p?.photo} name={nombre} size={20} />
                {nombre}
              </span>
            )
          })}
          también está
        </span>
      )}
    </div>
  )
}

function BackupStatus() {
  const { state } = useApp()
  // El más nuevo entre el exportado a mano y el automático semanal (antes mostraba solo el manual).
  const manual = state.settings.lastBackupExport
  const auto = state.settings.lastBackupAuto
  const last = [manual, auto].filter(Boolean).sort().pop()
  const esAuto = last && last === auto
  return (
    <div className="small muted" style={{ textAlign: 'center', padding: '4px 0' }}>
      {last ? `Último backup: ${fmtDateTime(last)}${esAuto ? ' (automático)' : ''}` : 'Todavía no hay backups'}
      <div className="hub-version" title={`Publicada el ${fmtDateTime(__HUB_BUILD__)}`}>
        Versión {__HUB_VERSION__}
      </div>
    </div>
  )
}

// ---------- Bottom nav (mobile) ----------
export function BottomNav({ items, current, onNavigate, onEditMenu }) {
  const [more, setMore] = useState(false)
  const primary = items.slice(0, 4)
  const secondary = items.slice(4)
  const secondaryActive = secondary.some((i) => i.key === current)
  return (
    <>
      {more && (
        <div className="more-sheet">
          {secondary.map((it) => {
            const Icon = it.icon
            return (
              <button
                key={it.key}
                className={`nav-item ${current === it.key ? 'active' : ''} ${it.color ? 'has-color' : ''}`}
                style={navColorStyle(it)}
                onClick={() => {
                  onNavigate(it.key)
                  setMore(false)
                }}
              >
                <Icon /> {it.label}
              </button>
            )
          })}
          <button
            className="nav-edit-link more"
            onClick={() => {
              setMore(false)
              onEditMenu?.()
            }}
          >
            <IconEdit /> Acomodar menú
          </button>
        </div>
      )}
      <nav className="bottom-nav">
        {primary.map((it) => {
          const Icon = it.icon
          return (
            <button
              key={it.key}
              className={`${current === it.key && !more ? 'active' : ''} ${it.color ? 'has-color' : ''}`}
              style={navColorStyle(it)}
              onClick={() => {
                onNavigate(it.key)
                setMore(false)
              }}
            >
              <Icon />
              {it.short || it.label}
            </button>
          )
        })}
        <button className={secondaryActive || more ? 'active' : ''} onClick={() => setMore((m) => !m)}>
          {more ? <IconX /> : <IconMore />}
          Más
        </button>
      </nav>
    </>
  )
}

const navColorStyle = (it) => (it.color ? { '--nav-color': it.color } : undefined)

// ---------- Topbar ----------
export function TopBar({ title, accent, children, rubro, onRubro }) {
  const { state, updateSettings, exportBackup, importBackup, resetAll, setPartnerPhoto, setCurrentUser, online } = useApp()
  const [menu, setMenu] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const fileRef = useRef(null)
  const user = state.settings.currentUser
  const partner = user ? state.partners[user] : null

  const onImport = async (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    try {
      await importBackup(f)
    } catch {
      /* el toast ya avisa */
    }
    setMenu(false)
  }

  return (
    <header className={`topbar ${accent ? 'has-accent' : ''}`} style={accent ? { '--nav-color': accent } : undefined}>
      <div className="topbar-left">
        <div className="topbar-brand">
          <ImageUpload value={state.settings.logoImage} onChange={(v) => updateSettings({ logoImage: v })} shape="round" size={38} showText={false} maxSize={400} />
          <span className="brand-name">El Búnker</span>
        </div>
        <span className="muted small" style={{ display: 'none' }}>
          {title}
        </span>
        <Rubros rubro={rubro} onRubro={onRubro} className="rubros-arriba" />
      </div>
      <div className="topbar-right">
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden-input" onChange={onImport} />
        {!online && (
          <span className="chip terra" title="Sin conexión con la base compartida">
            <IconRefresh style={{ width: 12, height: 12 }} /> <span className="hide-mobile">Sin conexión</span>
          </span>
        )}
        <NotasPegadas />
        {children}
        <BotonAviso />
        <MusicaSync />
        <AvisoVentas />
        <BotonTema />
        <Avatar src={partner?.photo} name={partner?.name || '?'} onClick={() => setMenu(true)} />
      </div>

      <Modal open={menu} onClose={() => setMenu(false)} title={partner ? `Hola, ${partner.name}` : 'El Búnker'} subtitle="Tu perfil, backups y ajustes generales" size="narrow">
        {partner && (
          <div className="row" style={{ gap: 16, marginBottom: 18 }}>
            <ImageUpload value={partner.photo} onChange={(v) => setPartnerPhoto(user, v)} shape="round" size={84} text="Tu foto" maxSize={400} canClear={false} />
            <div>
              <div className="strong" style={{ fontSize: 17 }}>
                {partner.name}
              </div>
              <div className="muted small">Socio de Sanzo</div>
              <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => setCurrentUser(null)}>
                <IconLogout /> Cambiar de socio
              </button>
            </div>
          </div>
        )}
        <div className="divider" />
        <div className="stack" style={{ gap: 10 }}>
          <button className="btn btn-primary btn-block" onClick={exportBackup}>
            <IconDownload /> Exportar backup (JSON)
          </button>
          <button className="btn btn-soft btn-block" onClick={() => fileRef.current?.click()}>
            <IconUpload /> Importar backup
          </button>
          <BackupStatus />
          {state.settings.lastBackupAutoPath && (
            <a
              className="btn btn-ghost btn-sm btn-block"
              href={supabase?.storage.from(MEDIA_BUCKET).getPublicUrl(state.settings.lastBackupAutoPath).data.publicUrl}
              target="_blank"
              rel="noreferrer"
              download
              title="Se guarda solo una vez por semana"
            >
              <IconDownload /> Bajar el backup automático ({new Date(state.settings.lastBackupAuto).toLocaleDateString('es-AR')})
            </a>
          )}
        </div>
        <div className="divider" />
        <TemaBlock />
        <div className="divider" />
        <SettingsBlock />
        <div className="divider" />
        <button className="btn btn-ghost btn-sm btn-block" onClick={() => setConfirmReset(true)}>
          <IconTrash /> Borrar todos los datos
        </button>
      </Modal>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          resetAll()
          setMenu(false)
        }}
        title="¿Borrar todo?"
        message="Se van a borrar ventas, gastos, stock, pedidos, clientes y fotos para los dos socios, en la base compartida. Exportá un backup antes si no querés perder nada."
        confirmLabel="Sí, borrar todo"
      />
    </header>
  )
}

function SettingsBlock() {
  const { state, updateSettings } = useApp()
  const s = state.settings
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 8 }}>
        <IconSettings style={{ width: 16, height: 16, color: 'var(--caramel)' }} />
        <span className="strong small">Ajustes</span>
      </div>
      <div className="field">
        <label>Inversión inicial (USD)</label>
        <input className="input" type="number" min="0" value={s.initialInvestmentUSD} onChange={(e) => updateSettings({ initialInvestmentUSD: Number(e.target.value) || 0 })} />
      </div>
      <div className="field">
        <label>Alerta de stock bajo (unidades)</label>
        <input className="input" type="number" min="0" value={s.stockThreshold} onChange={(e) => updateSettings({ stockThreshold: Number(e.target.value) || 0 })} />
        <span className="hint">Se marca en rojo cuando un producto queda con menos de {fmtNum(s.stockThreshold)} unidades.</span>
      </div>
    </div>
  )
}

// ---------- Aviso de backup ----------
export function BackupBanner() {
  const { state, exportBackup, online } = useApp()
  // Cuenta el último backup, exportado a mano o automático (el más nuevo).
  const last = [state.settings.lastBackupExport, state.settings.lastBackupAuto].filter(Boolean).sort().pop()
  const hasData = state.sales.length + state.expenses.length + state.orders.length + state.clients.length > 0
  const days = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : null
  const stale = hasData && (days === null || days >= 7)

  if (!online) {
    return (
      <div className="banner warn">
        <IconAlert />
        <span>Sin conexión con la base compartida. Lo que veas puede estar desactualizado y lo que cargues ahora no se va a guardar hasta que vuelva la conexión.</span>
      </div>
    )
  }
  if (!stale) return null
  return (
    <div className="banner">
      <IconPaw style={{ width: 16, height: 16 }} />
      <span>{days === null ? 'Todavía no exportaste ningún backup.' : `Hace ${days} días que no exportás un backup.`} Pasáselo a tu socio y guardalo por las dudas.</span>
      <span className="spacer" />
      <button className="btn btn-soft btn-sm" onClick={exportBackup}>
        <IconDownload /> Exportar
      </button>
    </div>
  )
}

// ---------- ¿Quién está usando? ----------
export function UserPicker() {
  const { state, setCurrentUser, setPartnerPhoto } = useApp()
  return (
    <div className="user-picker">
      <div className="user-picker-card">
        {state.settings.logoImage ? (
          <img src={state.settings.logoImage} alt="Sanzo" style={{ width: 84, height: 84, borderRadius: '50%', objectFit: 'cover', margin: '0 auto', display: 'block', boxShadow: 'var(--shadow-md)' }} />
        ) : (
          <BrandMark size={84} style={{ display: 'block', margin: '0 auto' }} />
        )}
        <h1>¿Quién está usando?</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          Elegí tu perfil para entrar al búnker. Podés subir tu foto tocando el círculo.
        </p>
        <div className="options">
          {Object.entries(state.partners).map(([key, p]) => (
            <div key={key} className="user-option" onClick={() => setCurrentUser(key)}>
              <ImageUpload value={p.photo} onChange={(v) => setPartnerPhoto(key, v)} shape="round" size={110} text="Subí tu foto" maxSize={400} canClear={false} />
              <div className="name">{p.name}</div>
              <button className="btn btn-primary btn-sm">Entrar</button>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 26 }}>
          <PawRow n={5} />
        </div>
      </div>
    </div>
  )
}

export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · El Búnker` : 'El Búnker'
  }, [title])
}

/**
 * Mira los pedidos de la web en vivo y avisa en la compu:
 * pedido nuevo -> tres notitas; pedido que pasa a venta (pagado o confirmado en el hub) -> "cash" de caja.
 */
function AvisoVentas() {
  const { state } = useApp()
  const visto = useRef(null) // Map id -> ¿ya era venta?; null hasta la primera carga
  useEffect(() => {
    habilitarSonido()
  }, [])
  useEffect(() => {
    const pedidos = state.webOrders || []
    const esVenta = (o) => !!(o.aplicado || o.estado === 'pagado')
    if (visto.current === null) {
      if (pedidos.length) visto.current = new Map(pedidos.map((o) => [o.id, esVenta(o)]))
      return
    }
    for (const o of pedidos) {
      const antes = visto.current.get(o.id)
      const ahora = esVenta(o)
      visto.current.set(o.id, ahora)
      if (!avisoPrendido()) continue
      const quien = o.cliente?.nombre ? ` de ${o.cliente.nombre}` : ''
      const monto = o.total ? ` · $${Math.round(o.total).toLocaleString('es-AR')}` : ''
      const texto = `${o.numero || ''}${quien}${monto}`
      if (antes === undefined && !ahora) {
        sonarVenta()
        notificar('Nuevo pedido en la web', texto)
      } else if (!antes && ahora) {
        sonarCaja()
        notificar('¡Nueva venta!', texto)
      }
    }
  }, [state.webOrders])
  return null
}

/** 🔔 / 🔕: prende o apaga el sonido de ventas en esta compu. Al prenderlo pide permiso para notificar. */
function BotonAviso() {
  const [on, setOn] = useState(avisoPrendido)
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      title={on ? 'Suena cuando entra una venta en la web (tocá para silenciar)' : 'Sonido de ventas apagado (tocá para prender)'}
      aria-label={on ? 'Silenciar aviso de ventas' : 'Prender aviso de ventas'}
      onClick={() => {
        const nuevo = !on
        prenderAviso(nuevo)
        setOn(nuevo)
        if (nuevo) {
          pedirPermisoNotificaciones()
          sonarVenta()
        }
      }}
    >
      {on ? '🔔' : '🔕'}
    </button>
  )
}

/** Botón rápido en la barra de arriba: pasa de claro a oscuro y al revés. */
function BotonTema() {
  const [oscuro, setOscuro] = useState(() => document.documentElement.dataset.theme === 'dark')
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      title={oscuro ? 'Pasar a modo claro' : 'Pasar a modo oscuro'}
      aria-label={oscuro ? 'Pasar a modo claro' : 'Pasar a modo oscuro'}
      onClick={() => {
        elegirTema(oscuro ? 'claro' : 'oscuro')
        setOscuro(!oscuro)
      }}
    >
      {oscuro ? '☀️' : '🌙'}
    </button>
  )
}

/** Claro / oscuro / automático: se guarda en este dispositivo. */
function TemaBlock() {
  const [tema, setTema] = useState(temaGuardado)
  return (
    <div>
      <div className="kpi-label" style={{ marginBottom: 8 }}>Apariencia (en este dispositivo)</div>
      <div className="segmented" role="radiogroup">
        {TEMAS.map((t) => (
          <button
            key={t.valor}
            type="button"
            className={tema === t.valor ? 'active' : ''}
            onClick={() => {
              setTema(t.valor)
              elegirTema(t.valor)
            }}
          >
            {t.valor === 'oscuro' ? '🌙 ' : t.valor === 'claro' ? '☀️ ' : ''}
            {t.texto}
          </button>
        ))}
      </div>
    </div>
  )
}
