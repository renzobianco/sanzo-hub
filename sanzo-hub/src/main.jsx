// Primero de todo: en el localhost, el modo prueba bloquea lo que guarda o manda algo.
import './lib/modoPrueba.js'
import './lib/sesion.js'
import Ingreso from './components/Ingreso.jsx'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import { AppProvider } from './context/AppContext.jsx'
import { LlamadaProvider } from './components/Llamada.jsx'
import './index.css'
import { iniciarTema } from './lib/tema.js'
import { iniciarColoresFondo, iniciarFondoHub } from './lib/coloresFondo.js'

iniciarTema()
iniciarColoresFondo()
iniciarFondoHub()

// Que el navegador lo encuentre escribiendo «bunker» (Santino, 2026-12-24): la dirección lo dice, además del título.
if (window.location.pathname === '/') window.history.replaceState(null, '', `/bunker${window.location.search}${window.location.hash}`)

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Ingreso>
      <AppProvider>
        <LlamadaProvider>
          <App />
        </LlamadaProvider>
      </AppProvider>
    </Ingreso>
  </React.StrictMode>,
)
