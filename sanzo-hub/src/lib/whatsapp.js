/** Link para abrir el chat de WhatsApp con ese celular. `texto`: mensaje que ya queda escrito al abrir el chat. */
export function linkWhatsapp(celular, texto) {
  let d = String(celular || '').replace(/\D/g, '')
  if (!d) return null
  if (!d.startsWith('54')) d = '549' + d.replace(/^0/, '')
  // api.whatsapp.com/send y no wa.me: la redirección de wa.me rompe los emojis (🐾 llegaba como �).
  return `https://api.whatsapp.com/send?phone=${d}${texto ? `&text=${encodeURIComponent(texto)}` : ''}`
}
