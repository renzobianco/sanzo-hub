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
  /** La demo de arriba del personalizador (components/tresd/DemoGrabado.tsx). La chapita usa la suya. */
  demo?: {
    /** La misma foto, sin grabar. */
    lisa: string;
    /** Alto / ancho de la foto. */
    alto: number;
    /** Cuánto se acerca y qué punto queda en el medio (partes de la foto, de 0 a 1). */
    zoom: number;
    foco: [number, number];
    /** Dónde queda el grabado, cuánto mide la letra (% del ancho de la foto) y cómo está girado. */
    lugar: [number, number];
    letra: number;
    giro?: number;
    /** Desde dónde lo arrastra en el paso "Ponelo donde quieras". */
    desde: [number, number];
    tinta: string;
  };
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
  { id: "termo", letra: "greatvibes", foto: "/grabados/termo-foto.jpg",
    demo: { lisa: "/grabados/lisas/termo.jpg", alto: 1, zoom: 1.2, foco: [0.54, 0.55], lugar: [0.5, 0.53], letra: 8.6, desde: [0.5, 0.64], tinta: "#dedad2" },
    nombre: "Termo", detalle: "Acero, 1 litro", colores: [verde, negro, arena, azul, acero], precio: null, ejemplo: { adelante: "Familia\nGómez", atras: "Desde 1998" } },
  { id: "vaso", letra: "greatvibes", foto: "/grabados/vaso-foto.jpg",
    demo: { lisa: "/grabados/lisas/vaso.jpg", alto: 1, zoom: 1.12, foco: [0.5, 0.53], lugar: [0.5, 0.46], letra: 20, desde: [0.5, 0.6], tinta: "#857d73" },
    nombre: "Vaso térmico", detalle: "Acero con tapa", colores: [arena, negro, verde, azul, acero], precio: null, ejemplo: { adelante: "Juli", abajo: "primero café", atras: "Desde siempre" } },
  { id: "tabla", letra: "greatvibes", foto: "/grabados/tabla-foto.jpg",
    demo: { lisa: "/grabados/lisas/tabla.jpg", alto: 1, zoom: 1.2, foco: [0.5, 0.58], lugar: [0.505, 0.55], letra: 9, desde: [0.5, 0.68], tinta: "#4a2813" },
    nombre: "Tabla", detalle: "Madera", colores: [{ id: "clara", nombre: "Clara", hex: "#d9b485" }, { id: "oscura", nombre: "Oscura", hex: "#8a5a35" }], precio: null, ejemplo: { adelante: "Los asados\nde papá", atras: "Feliz día" } },
  { id: "cuchillo", apoyo: "acostada", letra: "greatvibes", foto: "/grabados/cuchillo-foto.jpg",
    demo: { lisa: "/grabados/lisas/cuchillo.jpg", alto: 1.249, zoom: 1.5, foco: [0.47, 0.47], lugar: [0.465, 0.478], letra: 6, giro: 45, desde: [0.33, 0.37], tinta: "#3a3836" },
    nombre: "Cuchillo", detalle: "Hoja de acero", colores: [{ id: "clara", nombre: "Mango claro", hex: "#a5764c" }, { id: "oscura", nombre: "Mango oscuro", hex: "#59351f" }, { id: "negro", nombre: "Mango negro", hex: "#2a2623" }], precio: null, ejemplo: { adelante: "El asador", atras: "Martín" }, finita: true },
  { id: "bombilla", apoyo: "acostada", letra: "greatvibes", foto: "/grabados/bombilla-foto.jpg",
    demo: { lisa: "/grabados/lisas/bombilla.jpg", alto: 1.249, zoom: 1.75, foco: [0.5, 0.4], lugar: [0.497, 0.38], letra: 5.6, giro: -90, desde: [0.497, 0.41], tinta: "#3a3836" },
    nombre: "Bombilla", detalle: "Acero inoxidable", colores: [acero], precio: null, ejemplo: { adelante: "Santiago", atras: "Mi viejo" }, finita: true },
  { id: "pulsera", apoyo: "mesa", letra: "greatvibes", foto: "/grabados/pulsera-foto.jpg",
    demo: { lisa: "/grabados/lisas/pulsera.jpg", alto: 1.249, zoom: 1.25, foco: [0.5, 0.55], lugar: [0.41, 0.622], letra: 8, giro: 7, desde: [0.62, 0.635], tinta: "#3f3a35" },
    nombre: "Pulsera", detalle: "Placa de acero", colores: [acero, { ...negro, metal: true, hex: "#34322f" }], precio: null, ejemplo: { adelante: "Mora", atras: "12.04.2021" }, finita: true },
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
  plazoPendiente: "El precio te lo confirmamos por WhatsApp.",
  /** La demo de arriba del personalizador: cómo se arma, con cada pieza (Santi, 2026-12-23). `lugar` no va en la chapita, que se acomoda sola. */
  demo: {
    titulo: "Así se arma",
    boton: "Armar el mío",
    otraVez: "Ver de nuevo",
    foto: "+ Foto",
    pasos: {
      escribir: { titulo: "Escribí o subí una foto", texto: "Un nombre, una frase, un teléfono o la imagen que quieras." },
      letra: { titulo: "Elegí la letra", texto: "Y grabá de los dos lados: adelante y atrás." },
      lugar: { titulo: "Ponelo donde quieras", texto: "Lo arrastrás con el dedo y le cambiás el tamaño." },
      ver: { titulo: "Mirá cómo queda", texto: "La girás en 3D y la pedís. Antes de grabarla con láser te mandamos el diseño." },
    },
  },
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
