import type { MetadataRoute } from "next";
import { urlSitio } from "@/lib/metadatos";

/** Las páginas que Google tiene que encontrar. Una página nueva para clientes se suma acá. */
export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/mascotas", "/grabados", "/promos", "/nosotros", "/privacidad", "/arrepentimiento"].map((ruta) => ({ url: `${urlSitio}${ruta}` }));
}
