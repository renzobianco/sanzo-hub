// -----------------------------------------------------------------------------
// Tienda en pausa (Renzo, 2026-12-21). Con activa: true toda la web muestra "Estamos de actualización" y no se toman pedidos.
// Para volver a abrirla: activa: false y publicar.
// En local (npm run dev) no se aplica: se ve la tienda completa. La pantalla se mira en http://localhost:3000/pausa.
// -----------------------------------------------------------------------------
export const pausa = {
  activa: false,
  titulo: "Estamos de actualización",
  texto: "La tienda no está disponible por el momento. Estamos preparando novedades y volvemos pronto.",
  boton: "Seguinos en Instagram",
  bajadaBoton: "Ahí avisamos cuando volvemos.",
  foto: "/productos/hero/salchicha.jpg",
  /** Lo que ve quien tenía el checkout abierto de antes e intenta comprar. */
  errorPedido: "La tienda está en pausa por actualizaciones y no estamos tomando pedidos. Volvemos pronto.",
};

/** Siguen abiertas para quien ya compró, para el Hub y por lo legal. opengraph-image es la imagen al compartir el link. */
const ABIERTAS = ["/gracias", "/arrepentimiento", "/privacidad", "/vista-pedido", "/opengraph-image"];

/** Pedidos y pagos cerrados: en la web publicada y también en las vistas previas. */
export const pedidosEnPausa = pausa.activa && process.env.NODE_ENV === "production";
/** Páginas en pausa: las vistas previas de Vercel (ramas) se ven igual, para mirar lo nuevo antes de publicarlo (sin poder comprar). */
export const tiendaEnPausa = pedidosEnPausa && process.env.VERCEL_ENV !== "preview";

export function paginaEnPausa(ruta: string) {
  return tiendaEnPausa && !ABIERTAS.some((a) => ruta === a || ruta.startsWith(`${a}/`));
}
