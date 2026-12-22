// -----------------------------------------------------------------------------
// Personalizador 3D de grabados (Santi, 2026-12-22): qué piezas se pueden grabar, en qué colores y los textos.
// A CONFIRMAR con Santi y Renzo: qué piezas se venden primero, materiales y precios. Mientras no haya `precio`, se pide por WhatsApp.
// -----------------------------------------------------------------------------

export interface ColorPieza {
  id: string;
  nombre: string;
  hex: string;
  /** true = acero a la vista (brilla como metal). */
  metal?: boolean;
}

export interface PiezaGrabable {
  /** El dibujo 3D de cada una está en lib/piezas3d.ts, con el mismo id. */
  id: "llavero" | "termo" | "vaso" | "pulsera" | "bombilla" | "tabla";
  nombre: string;
  detalle: string;
  colores: ColorPieza[];
  /** null = se confirma por WhatsApp. */
  precio: number | null;
  /** Lo que se ve de ejemplo hasta que escriben algo. */
  ejemplo: { adelante: string; atras: string };
  /** Piezas finitas: entra solo una línea, sin foto. */
  soloTexto?: boolean;
}

const acero: ColorPieza = { id: "acero", nombre: "Acero", hex: "#c9c6c1", metal: true };
const negro: ColorPieza = { id: "negro", nombre: "Negro", hex: "#1d1c1b" };
const verde: ColorPieza = { id: "verde", nombre: "Verde", hex: "#4b5a43" };
const arena: ColorPieza = { id: "arena", nombre: "Arena", hex: "#d8c6aa" };
const azul: ColorPieza = { id: "azul", nombre: "Azul", hex: "#2f4257" };

export const piezasGrabables: PiezaGrabable[] = [
  { id: "llavero", nombre: "Llavero", detalle: "Acero inoxidable", colores: [acero, { ...negro, metal: true, hex: "#34322f" }], precio: null, ejemplo: { adelante: "Casa", atras: "Volvé siempre" } },
  { id: "termo", nombre: "Termo", detalle: "Acero, 1 litro", colores: [verde, negro, arena, azul, acero], precio: null, ejemplo: { adelante: "Familia\nGómez", atras: "Desde 1998" } },
  { id: "vaso", nombre: "Vaso térmico", detalle: "Acero con tapa", colores: [arena, negro, verde, azul, acero], precio: null, ejemplo: { adelante: "Juli", atras: "Primero café" } },
  { id: "pulsera", nombre: "Pulsera", detalle: "Placa de acero", colores: [acero, { ...negro, metal: true, hex: "#34322f" }], precio: null, ejemplo: { adelante: "Mora", atras: "12.04.2021" }, soloTexto: true },
  { id: "tabla", nombre: "Tabla", detalle: "Madera", colores: [{ id: "clara", nombre: "Clara", hex: "#d2a673" }, { id: "oscura", nombre: "Oscura", hex: "#8a5a35" }], precio: null, ejemplo: { adelante: "Los asados\nde papá", atras: "Feliz día" } },
  { id: "bombilla", nombre: "Bombilla", detalle: "Acero inoxidable", colores: [acero], precio: null, ejemplo: { adelante: "Santiago", atras: "Mi viejo" }, soloTexto: true },
];

export const estudioGrabados = {
  previa: "Más que chapitas",
  titulo: "Personalizá tu grabado",
  bajada: "Elegí la pieza, escribí lo que quieras y girala para ver cómo queda de los dos lados.",
  pasos: { pieza: "Pieza", adelante: "Adelante", atras: "Atrás", letra: "Letra" },
  textoPlaceholder: { adelante: "Un nombre, una frase…", atras: "Una fecha, un teléfono…" },
  largoMaximo: 60,
  largoMaximoCorto: 18,
  foto: "Sumar una foto o un dibujo",
  fotoCargando: "Pasando tu foto a grabado…",
  fotoError: "No pudimos usar esa imagen. Probá con otra.",
  sacarFoto: "Sacar la imagen",
  girar: "Girala con el dedo",
  aviso: "La vista es ilustrativa: antes de grabar te mandamos cómo queda.",
  precioPendiente: "Te pasamos el precio por WhatsApp.",
  boton: "Pedir por WhatsApp",
  faltaTexto: "Escribí algo o sumá una imagen para grabar.",
  tamanos: [
    { id: 0.75, nombre: "Chica" },
    { id: 1, nombre: "Mediana" },
    { id: 1.25, nombre: "Grande" },
  ],
};
