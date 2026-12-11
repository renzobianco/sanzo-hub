// Los botones "Pegar nota" del Inicio y de Notas abren la misma ventana que el de la barra de arriba
// (NotasPegadas). Se puede pasar un texto para que ya venga escrito.
export const EVENTO_PEGAR_NOTA = 'sanzo-pegar-nota'
export const abrirPegarNota = (texto) => window.dispatchEvent(new CustomEvent(EVENTO_PEGAR_NOTA, { detail: typeof texto === 'string' ? texto.slice(0, 300) : '' }))
