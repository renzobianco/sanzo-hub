import { chapita, ofertaChapita } from "./products";
import { formatearPrecio } from "@/lib/formato";

// -----------------------------------------------------------------------------
// "Lo nuestro y lo de siempre" (Santi, 2026-12-22): cuadros que comparan con la forma tradicional. En /mascotas y /grabados.
// Solo cosas ciertas de lo nuestro y generales de lo otro: nunca nombrar otra marca ni inventar números.
// -----------------------------------------------------------------------------
export type DatosComparacion = {
  id: string;
  previa: string;
  titulo: string;
  nuestro: string;
  otro: string;
  filas: { que: string; nuestro: string; otro: string }[];
  nota?: string;
};

export const comparaciones = {
  arnes: {
    id: "arnes",
    previa: "Arnés o solo collar",
    titulo: "¿Qué cambia en el paseo?",
    nuestro: "Con arnés sanzo",
    otro: "Solo con collar",
    filas: [
      { que: "Cuando tira", nuestro: "La fuerza se reparte en el pecho", otro: "Toda la fuerza va al cuello" },
      { que: "Dónde va la correa", nuestro: "En la espalda", otro: "En el cuello" },
      { que: "Cómo se ajusta", nuestro: "En el cuello y en el pecho", otro: "Solo en el cuello" },
      { que: "Cómo se ve", nuestro: "Combina con la correa, la bandana y el moño", otro: "Cada cosa de un lado distinto" },
    ],
    nota: "El collar suma igual: ahí va la chapita con tu teléfono.",
  },
  chapita: {
    id: "chapita",
    previa: "Nuestras chapitas",
    titulo: "¿En qué se diferencian?",
    nuestro: "Chapita sanzo",
    otro: "Chapita de siempre",
    filas: [
      { que: "Precio", nuestro: formatearPrecio(chapita.precio ?? ofertaChapita.precio), otro: "Unos $ 40.000 grabada" },
      { que: "Qué se graba", nuestro: "Nombre, teléfono, su carita o un dibujo", otro: "Casi siempre, solo texto" },
      { que: "Antes de comprar", nuestro: "La armás y ves cómo queda", otro: "La ves recién cuando la retirás" },
      { que: "Si se gasta o se rompe", nuestro: "Te la reemplazamos durante 6 meses", otro: "Hay que comprar otra" },
    ],
  },
} satisfies Record<string, DatosComparacion>;

/** La de la chapita en tres frases, en su personalizador de Grabados. */
export const chapitaEnCorto = {
  titulo: "Por qué una sanzo",
  puntos: [
    { nuestro: formatearPrecio(chapita.precio ?? ofertaChapita.precio), otro: "En otros lados, unos $ 40.000" },
    { nuestro: "La ves antes de comprar", otro: "Las demás, recién al retirarlas" },
    { nuestro: "6 meses de garantía", otro: "Si se gasta o se rompe, te la reemplazamos" },
  ],
};

/** Qué comparación va adentro de cada producto (Santi, 2026-12-23): la del arnés en todo lo que lleva arnés y en el collar. */
export const comparacionDe = (p: { id: string; incluye: string[] }) =>
  p.id === "chapita" ? comparaciones.chapita : p.id === "arnes" || p.id === "collar" || p.incluye.includes("arnes") ? comparaciones.arnes : null;
