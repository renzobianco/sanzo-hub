// -----------------------------------------------------------------------------
// Personalizador 3D de grabados (Santi, 2026-12-22): qué piezas se pueden grabar, en qué colores y los textos.
// A CONFIRMAR con Santi y Renzo: qué piezas se venden primero, materiales y precios. Mientras no haya `precio`, se pide por WhatsApp.
// -----------------------------------------------------------------------------

import { chapita } from "./products";

export interface ColorPieza {
  id: string;
  nombre: string;
  hex: string;
  /** true = acero a la vista (brilla como metal). */
  metal?: boolean;
}

export interface PiezaGrabable {
  /** El dibujo 3D de cada una está en lib/piezas3d.ts, con el mismo id. */
  id: "chapita" | "llavero" | "termo" | "vaso" | "pulsera" | "bombilla" | "tabla";
  nombre: string;
  detalle: string;
  colores: ColorPieza[];
  /** null = se confirma por WhatsApp. */
  precio: number | null;
  /** Lo que se ve de ejemplo hasta que escriben algo. */
  ejemplo: { adelante: string; atras: string };
  /** Piezas finitas: cada texto va en un solo renglón y los elementos, uno al lado del otro. */
  finita?: boolean;
  /** Formas para elegir. `precio` reemplaza al de la pieza (null = se confirma por WhatsApp). */
  formas?: { id: string; nombre: string; precio?: number | null; foto: string; /** Tamaño de la foto en el botón (1 = lo normal). */ escala: number }[];
  /** Lo que se ve en la galería. Las de public/grabados/ son capturas del mismo 3D. */
  foto: string;
}

const acero: ColorPieza = { id: "acero", nombre: "Acero", hex: "#c9c6c1", metal: true };
const negro: ColorPieza = { id: "negro", nombre: "Negro", hex: "#1d1c1b" };
const verde: ColorPieza = { id: "verde", nombre: "Verde", hex: "#4b5a43" };
const arena: ColorPieza = { id: "arena", nombre: "Arena", hex: "#d8c6aa" };
const azul: ColorPieza = { id: "azul", nombre: "Azul", hex: "#2f4257" };

/**
 * Lo que está incluido en el precio y lo que suma cada cosa de más (Santi, 2026-12-22: "a partir de 3 elementos le salga más").
 * Cuenta textos e imágenes de los dos lados. PROVISORIO: el monto lo tiene que confirmar Santi.
 */
export const extraGrabado = { incluidos: 2, precio: 2000, maximoPorLado: 4 };

export const piezasGrabables: PiezaGrabable[] = [
  {
    id: "chapita", nombre: "Chapita", foto: "/productos/piezas/chapita-grabadas.jpg", detalle: "Acero, con argolla", colores: [acero], precio: chapita.precio, ejemplo: { adelante: "Kala", atras: "11 2345 6789" },
    // Los nombres tienen que ser iguales a los del Hub (sanzo-hub/src/lib/chapitas.js). Falta el precio de la XXL.
    formas: [
      { id: "Huesito", nombre: "Huesito", foto: "/productos/chapitas/recortes/huesito-frente.webp", escala: 0.85 },
      { id: "Circular", nombre: "Circular", foto: "/productos/chapitas/recortes/circular-frente.webp", escala: 0.75 },
      { id: "Circular XXL", nombre: "Circular XXL", precio: null, foto: "/productos/chapitas/recortes/circular-frente.webp", escala: 1 },
      { id: "Corazón", nombre: "Corazón", foto: "/productos/chapitas/recortes/corazon-frente.webp", escala: 0.85 },
      { id: "Placa", nombre: "Placa", foto: "/productos/chapitas/recortes/placa-frente.webp", escala: 0.9 },
    ],
  },
  { id: "llavero", foto: "/grabados/llavero.jpg", nombre: "Llavero", detalle: "Acero inoxidable", colores: [acero, { ...negro, metal: true, hex: "#34322f" }], precio: null, ejemplo: { adelante: "Casa", atras: "Volvé siempre" } },
  { id: "termo", foto: "/grabados/termo.jpg", nombre: "Termo", detalle: "Acero, 1 litro", colores: [verde, negro, arena, azul, acero], precio: null, ejemplo: { adelante: "Familia\nGómez", atras: "Desde 1998" } },
  { id: "vaso", foto: "/grabados/vaso.jpg", nombre: "Vaso térmico", detalle: "Acero con tapa", colores: [arena, negro, verde, azul, acero], precio: null, ejemplo: { adelante: "Juli", atras: "Primero café" } },
  { id: "pulsera", foto: "/grabados/pulsera.jpg", nombre: "Pulsera", detalle: "Placa de acero", colores: [acero, { ...negro, metal: true, hex: "#34322f" }], precio: null, ejemplo: { adelante: "Mora", atras: "12.04.2021" }, finita: true },
  { id: "tabla", foto: "/grabados/tabla.jpg", nombre: "Tabla", detalle: "Madera", colores: [{ id: "clara", nombre: "Clara", hex: "#d2a673" }, { id: "oscura", nombre: "Oscura", hex: "#8a5a35" }], precio: null, ejemplo: { adelante: "Los asados\nde papá", atras: "Feliz día" } },
  { id: "bombilla", foto: "/grabados/bombilla.jpg", nombre: "Bombilla", detalle: "Acero inoxidable", colores: [acero], precio: null, ejemplo: { adelante: "Santiago", atras: "Mi viejo" }, finita: true },
];

export const estudioGrabados = {
  galeria: { boton: "Personalizar" },
  volver: "Todas las piezas",
  pasos: { forma: "Forma", color: "Color", adelante: "Adelante", atras: "Atrás", letra: "Letra" },
  textoPlaceholder: { adelante: "Un nombre, una frase…", atras: "Una fecha, un teléfono…" },
  largoMaximo: 60,
  largoMaximoCorto: 18,
  sumarTexto: "+ Texto",
  sumarImagen: "+ Imagen",
  vacioLado: { adelante: "Sumá textos e imágenes, en el orden que quieras.", atras: "Si lo dejás vacío, atrás queda liso." },
  fotoCargando: "Pasando tu foto a grabado…",
  fotoError: "No pudimos usar esa imagen. Probá con otra.",
  girar: "Girala con el dedo",
  aviso: "La vista es ilustrativa: antes de grabar te mandamos cómo queda.",
  precioPendiente: "Te pasamos el precio por WhatsApp.",
  boton: "Pedir por WhatsApp",
  tamanos: [
    { id: 0.75, nombre: "Chica" },
    { id: 1, nombre: "Mediana" },
    { id: 1.25, nombre: "Grande" },
  ],
};
