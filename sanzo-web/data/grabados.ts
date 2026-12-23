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
  id: "chapita" | "termo" | "vaso" | "pulsera" | "bombilla" | "tabla" | "cuchillo";
  nombre: string;
  detalle: string;
  colores: ColorPieza[];
  /** null = se confirma por WhatsApp. */
  precio: number | null;
  /** Lo que se ve de ejemplo hasta que escriben algo. */
  ejemplo: { adelante: string; atras: string; /** Un segundo renglón más chico, abajo del de adelante. */ abajo?: string };
  /** Largo máximo de cada texto. Sin esto, `largoMaximo`. */
  tope?: { adelante: number; atras: number };
  /** Se compra con el carrito (lib/chapita.ts) y tiene el combo 3x2. Entran hasta una imagen y dos textos por lado. */
  carrito?: boolean;
  /** Piezas finitas: cada texto va en un solo renglón y los elementos, uno al lado del otro. */
  finita?: boolean;
  /**
   * Cómo está en la foto, para que el 3D tenga el mismo fondo: `acostada` = sobre la piedra, vista de arriba; `mesa` = apoyada en la piedra, vista en diagonal.
   * Sin esto, parada contra la pared.
   */
  apoyo?: "acostada" | "mesa";
  /** Letra con la que arranca: la misma de la foto. */
  letra?: string;
  /** Formas para elegir. `precio` reemplaza al de la pieza (null = se confirma por WhatsApp). */
  formas?: { id: string; nombre: string; precio?: number | null; foto: string; /** Tamaño de la foto en el botón (1 = lo normal). */ escala: number }[];
  /** Lo que se ve en la galería. Tiene que coincidir con el fondo y la letra del 3D. */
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
    id: "chapita", carrito: true, apoyo: "acostada", tope: { adelante: 12, atras: 20 }, nombre: "Chapita", foto: "/grabados/chapitas-linea-3.jpg", detalle: "Acero, con argolla", colores: [acero], precio: chapita.precio, ejemplo: { adelante: "Kala", atras: "11 2345 6789" },
    // `escala`: entre sí miden como las de verdad (la placa es tan alta como ancho el huesito; Santi, 2026-12-23).
    // Los nombres tienen que ser iguales a los del Hub (sanzo-hub/src/lib/chapitas.js). Falta el precio de la XXL.
    formas: [
      { id: "Huesito", nombre: "Huesito", foto: "/productos/chapitas/recortes/huesito-frente-2.webp", escala: 0.64 },
      { id: "Circular", nombre: "Circular", foto: "/productos/chapitas/recortes/circular-frente.webp", escala: 0.85 },
      { id: "Circular XXL", nombre: "Circular XXL", precio: null, foto: "/productos/chapitas/recortes/circular-frente.webp", escala: 1.12 },
      { id: "Corazón", nombre: "Corazón", foto: "/productos/chapitas/recortes/corazon-frente-2.webp", escala: 0.85 },
      { id: "Placa", nombre: "Placa", foto: "/productos/chapitas/recortes/placa-frente-2.webp", escala: 0.88 },
    ],
  },
  { id: "termo", letra: "greatvibes", foto: "/grabados/termo-foto.jpg", nombre: "Termo", detalle: "Acero, 1 litro", colores: [verde, negro, arena, azul, acero], precio: null, ejemplo: { adelante: "Familia\nGómez", atras: "Desde 1998" } },
  { id: "vaso", letra: "greatvibes", foto: "/grabados/vaso-foto.jpg", nombre: "Vaso térmico", detalle: "Acero con tapa", colores: [arena, negro, verde, azul, acero], precio: null, ejemplo: { adelante: "Juli", abajo: "primero café", atras: "Desde siempre" } },
  { id: "tabla", letra: "greatvibes", foto: "/grabados/tabla-foto.jpg", nombre: "Tabla", detalle: "Madera", colores: [{ id: "clara", nombre: "Clara", hex: "#d9b485" }, { id: "oscura", nombre: "Oscura", hex: "#8a5a35" }], precio: null, ejemplo: { adelante: "Los asados\nde papá", atras: "Feliz día" } },
  { id: "cuchillo", apoyo: "acostada", letra: "greatvibes", foto: "/grabados/cuchillo-foto.jpg", nombre: "Cuchillo", detalle: "Hoja de acero", colores: [{ id: "clara", nombre: "Mango claro", hex: "#a5764c" }, { id: "oscura", nombre: "Mango oscuro", hex: "#59351f" }, { id: "negro", nombre: "Mango negro", hex: "#2a2623" }], precio: null, ejemplo: { adelante: "El asador", atras: "Martín" }, finita: true },
  { id: "bombilla", apoyo: "acostada", letra: "greatvibes", foto: "/grabados/bombilla-foto.jpg", nombre: "Bombilla", detalle: "Acero inoxidable", colores: [acero], precio: null, ejemplo: { adelante: "Santiago", atras: "Mi viejo" }, finita: true },
  { id: "pulsera", apoyo: "mesa", letra: "greatvibes", foto: "/grabados/pulsera-foto.jpg", nombre: "Pulsera", detalle: "Placa de acero", colores: [acero, { ...negro, metal: true, hex: "#34322f" }], precio: null, ejemplo: { adelante: "Mora", atras: "12.04.2021" }, finita: true },
];

export const estudioGrabados = {
  galeria: {
    boton: "Personalizar",
    destacada: "La más pedida",
    texto: "Su nombre, tu teléfono o su carita, de los dos lados. Brillosa adelante y opaca atrás.",
    una: "Armar mi chapita",
    tres: "Llevar 3 y pagar 2",
    resto: "También grabamos",
    otras: "Seguí viendo",
  },
  cuantas: { una: "Una chapita", tres: "Tres chapitas", tresDetalle: "La tercera va de regalo",
    /** Con qué forma y qué nombre de ejemplo arranca cada una del combo. */
    formas: ["Huesito", "Corazón", "Circular"], ejemplos: ["Kala", "Lila", "Toto"] },
  siguiente: "Seguir con la chapita",
  agregar: "Agregar al carrito",
  agregarTres: "Agregar las tres",
  subiendo: "Guardando tu imagen…",
  plazoPendiente: "Te confirmamos el precio y cuándo te llega por WhatsApp.",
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
  boton: "Pedir por WhatsApp",
  armandoPedido: "Armando tu pedido…",
  acomodo: {
    tamano: "Tamaño",
    lugar: "Lugar",
    ayuda: "También podés arrastrarlo con el dedo sobre la pieza.",
    solo: "Volver a centrar",
    encimados: "Ojo: hay dos cosas encimadas. Movelas un poco para que se lean.",
    tope: "Es lo más grande que entra ahí.",
  },
};
