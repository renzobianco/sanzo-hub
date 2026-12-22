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
      { que: "Si se gasta o se rompe", nuestro: "Te la reemplazamos durante 1 año", otro: "Hay que comprar otra" },
    ],
  },
} satisfies Record<string, DatosComparacion>;
