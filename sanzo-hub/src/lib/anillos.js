// Anillos de las chapitas: se anota cuántos hay en un momento y cada chapita vendida desde ahí gasta uno.
// El primer conteo son los 90 comprados el 10/12/2026.
const PRIMER_CONTEO = { cantidad: 90, desde: '2026-12-10T20:35:00.000Z' }

export function anillosQueQuedan(state) {
  const { cantidad, desde } = state.settings.anillos || PRIMER_CONTEO
  const usados = state.sales
    .filter((s) => s.productId === 'chapita' && s.status !== 'Cancelado' && String(s.createdAt || '') > desde)
    .reduce((a, s) => a + (Number(s.qty) || 0), 0)
  return { quedan: Math.max(0, cantidad - usados), usados }
}
