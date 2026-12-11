// Separador de días en los chats: "Hoy", "Ayer" o "Miércoles 9 de diciembre".
export const otroDia = (anterior, m) => !anterior || new Date(anterior.at).toDateString() !== new Date(m.at).toDateString()

export const nombreDelDia = (ms) => {
  const d = new Date(ms)
  const hoy = new Date()
  const ayer = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 1)
  if (d.toDateString() === hoy.toDateString()) return 'Hoy'
  if (d.toDateString() === ayer.toDateString()) return 'Ayer'
  const opciones = { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== hoy.getFullYear() && { year: 'numeric' }) }
  const texto = d.toLocaleDateString('es-AR', opciones).replace(',', '')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
