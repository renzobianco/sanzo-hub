import VerificarTransferencias from './components/VerificarTransferencias.jsx'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useApp } from './context/AppContext.jsx'
import { Sidebar, BottomNav, TopBar, BackupBanner, Rubros, UserPicker, useDocumentTitle } from './components/layout/Layout.jsx'
import { Toast } from './components/ui/Primitives.jsx'
import { IconHome, IconTag, IconReceipt, IconBox, IconChart, IconShip, IconTarget, IconUsers, IconCalendar, IconSettings, IconNote, IconSend, IconTrendUp, IconInstagramGlyph, IconHeadphones, IconWhatsApp } from './components/ui/Icons.jsx'
import Dashboard from './pages/Dashboard.jsx'
import { applyMenuLayout } from './lib/menu.js'
import { useRubro, elegirRubro, SECCIONES } from './lib/rubro.js'
import { MenuEditor } from './components/layout/MenuEditor.jsx'
import Buscador from './components/Buscador.jsx'
import AutoBuffer from './components/AutoBuffer.jsx'
import Globitos from './components/Globitos.jsx'
import { ChatFlotante } from './components/Llamada.jsx'
import { MusicaFlotante } from './components/Musica.jsx'

// Las demás pestañas se cargan recién cuando se abren: el Inicio arranca más rápido.
const Ventas = lazy(() => import('./pages/Ventas.jsx'))
const Gastos = lazy(() => import('./pages/Gastos.jsx'))
const Productos = lazy(() => import('./pages/Productos.jsx'))
const Graficos = lazy(() => import('./pages/Graficos.jsx'))
const Pedidos = lazy(() => import('./pages/Pedidos.jsx'))
const Objetivos = lazy(() => import('./pages/Objetivos.jsx'))
const Clientes = lazy(() => import('./pages/Clientes.jsx'))
const Calendario = lazy(() => import('./pages/Calendario.jsx'))
const Ajustes = lazy(() => import('./pages/Ajustes.jsx'))
const Notas = lazy(() => import('./pages/Notas.jsx'))
const PedidosWeb = lazy(() => import('./pages/PedidosWeb.jsx'))
const Ads = lazy(() => import('./pages/Ads.jsx'))
const Contenido = lazy(() => import('./pages/Contenido.jsx'))
const MercadoLibre = lazy(() => import('./pages/MercadoLibre.jsx'))
const Respuestas = lazy(() => import('./pages/Respuestas.jsx'))
const WhatsApp = lazy(() => import('./pages/WhatsApp.jsx'))
const Resumen = lazy(() => import('./pages/Resumen.jsx'))
const Llamada = lazy(() => import('./pages/Llamada.jsx'))

const NAV = [
  { key: 'dashboard', label: 'Inicio', icon: IconHome, page: Dashboard },
  { key: 'ventas', label: 'Ventas', icon: IconTag, page: Ventas },
  { key: 'web', label: 'Pedidos web', short: 'Web', icon: IconSend, page: PedidosWeb },
  { key: 'respuestas', label: 'Respuestas', icon: IconSend, page: Respuestas },
  { key: 'whatsapp', label: 'WhatsApp', icon: IconWhatsApp, page: WhatsApp },
  { key: 'ml', label: 'Mercado Libre', short: 'ML', icon: IconTag, page: MercadoLibre },
  { key: 'gastos', label: 'Gastos', icon: IconReceipt, page: Gastos },
  { key: 'productos', label: 'Productos y stock', short: 'Stock', icon: IconBox, page: Productos },
  { key: 'calendario', label: 'Calendario', icon: IconCalendar, page: Calendario },
  { key: 'notas', label: 'Notas', icon: IconNote, page: Notas },
  { key: 'llamada', label: 'Llamada', icon: IconHeadphones, page: Llamada },
  { key: 'ads', label: 'Ads', icon: IconTrendUp, page: Ads },
  { key: 'contenido', label: 'Contenido', icon: IconInstagramGlyph, page: Contenido },
  { key: 'graficos', label: 'Gráficos', icon: IconChart, page: Graficos },
  { key: 'pedidos', label: 'Pedidos a China', short: 'Pedidos', icon: IconShip, page: Pedidos },
  { key: 'objetivos', label: 'Objetivos y fases', short: 'Objetivos', icon: IconTarget, page: Objetivos },
  { key: 'clientes', label: 'Clientes', icon: IconUsers, page: Clientes },
  { key: 'ajustes', label: 'Ajustes', icon: IconSettings, page: Ajustes },
]

// Solo en Sanzo madre: cómo vienen todas las marcas. No va en el menú de Pets ni en «Acomodar menú».
const RESUMEN = { key: 'resumen', label: 'Resumen', icon: IconHome, page: Resumen }
const TODAS = [...NAV, RESUMEN]

function readHash() {
  const h = window.location.hash.replace('#', '')
  return TODAS.some((n) => n.key === h) ? h : 'dashboard'
}

export default function App() {
  const { state, toast } = useApp()
  const [current, setCurrent] = useState(readHash)
  const [editMenu, setEditMenu] = useState(false)
  const user = state.settings.currentUser
  const layout = state.settings.navLayout?.[user]
  const nav = useMemo(() => applyMenuLayout(NAV, layout), [layout])
  // En el menú van solo las que no ocultó; la sección actual se sigue pudiendo abrir por link.
  // En Sanzo madre y Grabados están solo sus secciones, aunque las tenga ocultas en Pets.
  const rubro = useRubro()
  const navVisible = useMemo(() => (SECCIONES[rubro] ? SECCIONES[rubro].map((k) => (k === 'resumen' ? RESUMEN : nav.find((n) => n.key === k))) : nav.filter((n) => !n.hidden)), [nav, rubro])
  // Las secciones compartidas (gastos, calendario…) se ven desde Pets.
  useEffect(() => {
    if (current === 'resumen') elegirRubro('madre')
    else if (SECCIONES[rubro] && !SECCIONES[rubro].includes(current)) elegirRubro('pets')
  }, [rubro, current])

  useEffect(() => {
    const onHash = () => setCurrent(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const navigate = (key) => {
    window.location.hash = key
    setCurrent(key)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cambiarRubro = (r) => {
    if (SECCIONES[r] ? !SECCIONES[r].includes(current) : current === 'resumen') navigate(SECCIONES[r]?.[0] || 'dashboard')
    elegirRubro(r)
  }

  // Atajos: 1 = primera sección del menú, 2 = la segunda… (0 = la décima). No actúan mientras se escribe.
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const t = e.target
      if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return
      if (document.querySelector('.modal-backdrop, .buscador-fondo')) return
      if (!/^[0-9]$/.test(e.key)) return
      const i = e.key === '0' ? 9 : Number(e.key) - 1
      const destino = navVisible[i]
      if (!destino) return
      e.preventDefault()
      window.location.hash = destino.key
      setCurrent(destino.key)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navVisible])

  const item = (current === 'resumen' ? RESUMEN : nav.find((n) => n.key === current)) || nav[0]
  useDocumentTitle(item.label)

  if (!state.settings.currentUser) {
    return (
      <>
        <UserPicker />
        <Toast toast={toast} />
      </>
    )
  }

  const Page = item.page
  return (
    <div className="app-shell">
      <Globitos user={state.settings.currentUser} />
      <Sidebar items={navVisible} current={current} onNavigate={navigate} onEditMenu={() => setEditMenu(true)} rubro={rubro} />
      <div className="main">
        {/* Música y chat van en la barra de arriba: flotando abajo tapaban lo que había detrás (Santino, 2026-12-13). */}
        <TopBar title={item.label} accent={item.color} rubro={rubro} onRubro={cambiarRubro}>
          <MusicaFlotante />
          <ChatFlotante enSala={current === 'llamada'} onAbrirSala={() => navigate('llamada')} />
        </TopBar>
        <main className="page" key={`${current}-${rubro}`}>
          <Rubros rubro={rubro} onRubro={cambiarRubro} className="rubros-celu" />
          <BackupBanner />
          <Suspense fallback={<div className="muted small" style={{ padding: 24 }}>Cargando…</div>}>
            <Page navigate={navigate} />
          </Suspense>
        </main>
      </div>
      <BottomNav items={navVisible} current={current} onNavigate={navigate} onEditMenu={() => setEditMenu(true)} />
      <MenuEditor open={editMenu} onClose={() => setEditMenu(false)} baseItems={NAV} />
      <Buscador nav={nav} onNavigate={navigate} />
      <AutoBuffer />
      <VerificarTransferencias />
      <Toast toast={toast} />
    </div>
  )
}
