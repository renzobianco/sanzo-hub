import type { Metadata } from "next";

/** La dirección de la web (para el sitemap y las imágenes al compartir). */
export const urlSitio =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

/** Las fotos que se ven al compartir un link (public/compartir, 1200 x 630). */
const imagenes = { sanzo: "Sanzo", pets: "Sanzo Pets", grabados: "Sanzo Grabados" };

/** Título, descripción e imagen de una página, para Google y para cuando se comparte por WhatsApp o Instagram. */
export function metadatos(titulo: string, descripcion: string, ruta: string, imagen: keyof typeof imagenes = "sanzo"): Metadata {
  const foto = { url: `/compartir/${imagen}.jpg`, width: 1200, height: 630, alt: imagenes[imagen] };
  return {
    title: titulo,
    description: descripcion,
    alternates: { canonical: ruta },
    openGraph: { title: titulo, description: descripcion, url: ruta, type: "website", locale: "es_AR", siteName: "Sanzo", images: [foto] },
    twitter: { card: "summary_large_image", title: titulo, description: descripcion, images: [foto.url] },
  };
}
