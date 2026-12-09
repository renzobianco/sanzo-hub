// Primero de todo: en el localhost, el modo prueba bloquea lo que guarda o manda algo.
import './lib/modoPrueba.js'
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

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppProvider>
      <LlamadaProvider>
        <App />
      </LlamadaProvider>
    </AppProvider>
  </React.StrictMode>,
)
