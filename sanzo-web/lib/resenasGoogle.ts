import { resenasGoogle } from "@/data/products";

export type ResenaGoogle = {
  autor: string;
  foto?: string;
  estrellas: number;
  cuando: string;
  texto: string;
  /** Link a la reseña en Google Maps. */
  link: string;
};

export type DatosResenas = {
  promedio: number;
  cantidad: number;
  resenas: ResenaGoogle[];
  /** Ficha completa con todas las reseñas. */
  linkTodas: string;
  /** Abre directo el formulario para dejar una reseña. */
  linkDejar: string;
};

/** Cada cuánto se vuelve a consultar a Google (segundos). 4 consultas por día: entra en lo gratis de Google. */
export const CADA = 6 * 60 * 60;

type RespuestaPlaces = {
  rating?: number;
  userRatingCount?: number;
  reviews?: {
    rating?: number;
    relativePublishTimeDescription?: string;
    text?: { text?: string };
    originalText?: { text?: string };
    authorAttribution?: { displayName?: string; photoUri?: string };
    googleMapsUri?: string;
  }[];
};

/**
 * Promedio, cantidad y reseñas de la ficha de Google Maps (API de Places, versión nueva).
 * Sin GOOGLE_PLACES_API_KEY o si Google falla, devuelve la copia de `resenasGoogle.respaldo`.
 */
export async function traerResenasGoogle(): Promise<DatosResenas | null> {
  const { placeId, respaldo, ocultarAutores } = resenasGoogle;
  if (!placeId) return null;
  const linkTodas = `https://search.google.com/local/reviews?placeid=${placeId}`;
  const linkDejar = `https://search.google.com/local/writereview?placeid=${placeId}`;
  const visible = (autor: string) => !ocultarAutores.includes(autor);

  const copia: DatosResenas = {
    promedio: respaldo.promedio,
    cantidad: respaldo.cantidad,
    resenas: respaldo.resenas.filter((r) => visible(r.autor)).map((r) => ({ ...r, link: linkTodas })),
    linkTodas,
    linkDejar,
  };

  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!key) return copia;

  try {
    const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}?languageCode=es&regionCode=AR`, {
      headers: {
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "rating,userRatingCount,reviews",
      },
      next: { revalidate: CADA },
    });
    if (!res.ok) {
      console.error("Reseñas de Google:", res.status, await res.text().catch(() => ""));
      return copia;
    }
    const d = (await res.json()) as RespuestaPlaces;
    if (!d.rating || !d.userRatingCount) return copia;
    const resenas = (d.reviews ?? [])
      .map((r) => ({
        autor: r.authorAttribution?.displayName ?? "",
        foto: r.authorAttribution?.photoUri,
        estrellas: r.rating ?? 5,
        cuando: r.relativePublishTimeDescription ?? "",
        texto: (r.originalText?.text ?? r.text?.text ?? "").trim(),
        link: r.googleMapsUri ?? linkTodas,
      }))
      .filter((r) => r.texto && visible(r.autor));
    return { promedio: d.rating, cantidad: d.userRatingCount, resenas, linkTodas, linkDejar };
  } catch (e) {
    console.error("Reseñas de Google:", e);
    return copia;
  }
}
