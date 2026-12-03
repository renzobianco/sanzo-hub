// Modo claro / oscuro / automático (según el celu o la compu). Se guarda en cada dispositivo.
const CLAVE = 'sanzo-tema'
export const TEMAS = [
  { valor: 'claro', texto: 'Claro' },
  { valor: 'oscuro', texto: 'Oscuro' },
  { valor: 'auto', texto: 'Automático' },
]

export function temaGuardado() {
  try {
    return localStorage.getItem(CLAVE) || 'claro'
  } catch {
    return 'claro'
  }
}

const oscuroDelSistema = () => window.matchMedia?.('(prefers-color-scheme: dark)').matches

function aplicar(valor) {
  const oscuro = valor === 'oscuro' || (valor === 'auto' && oscuroDelSistema())
  document.documentElement.dataset.theme = oscuro ? 'dark' : 'light'
}

/** Cambia el tema y lo recuerda en este dispositivo. */
export function elegirTema(valor) {
  try {
    localStorage.setItem(CLAVE, valor)
  } catch {
    /* sin almacenamiento: vale solo por ahora */
  }
  aplicar(valor)
}

/** Al arrancar: aplica el guardado y, en automático, sigue los cambios del sistema. */
export function iniciarTema() {
  aplicar(temaGuardado())
  window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (temaGuardado() === 'auto') aplicar('auto')
  })
}
