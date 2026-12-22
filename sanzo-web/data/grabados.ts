/**
 * "Armá tu grabado", en /grabados: piezas, caras que se graban, íconos y textos.
 * Sin precios hasta que estén definidos: el pedido sale por WhatsApp con el diseño escrito.
 * Las chapitas no van acá: se compran arriba, con su propio personalizador y el carrito.
 * Las letras son las mismas de las chapitas (`personalizacion.fuentes` en data/products.ts).
 *
 * PIEZAS A CONFIRMAR con Santi antes de publicar: sacar las que no van. La primera es la que se ve de entrada.
 */

export type Cara = {
  id: "frente" | "dorso";
  nombre: string;
  /** Hasta cuántas líneas entran. */
  lineas: number;
  /** Máximo de letras por línea. */
  maxLetras: number;
};

export type Pieza = {
  id: string;
  nombre: string;
  bajada: string;
  /** Dibujo de la pieza (ver components/grabados/Siluetas.tsx). */
  silueta: "mate" | "termo" | "bombilla" | "vaso" | "llavero" | "tabla";
  /** Color del material y del grabado en la vista previa. */
  material: "acero" | "madera" | "calabaza" | "negro";
  caras: Cara[];
  /** Si se puede grabar una foto en esta pieza. */
  aceptaFoto: boolean;
  /** Ejemplos que se ven en los campos vacíos, por línea. */
  ejemplos: string[];
};

const frente = (lineas = 2, maxLetras = 14): Cara => ({ id: "frente", nombre: "Frente", lineas, maxLetras });
const dorso = (lineas = 2, maxLetras = 14): Cara => ({ id: "dorso", nombre: "Dorso", lineas, maxLetras });

export const piezas: Pieza[] = [
  {
    id: "llavero",
    ejemplos: ["Casa", "Juli y Kala"],
    nombre: "Llavero",
    bajada: "De los dos lados: nombre adelante, lo que quieras atrás.",
    silueta: "llavero",
    material: "acero",
    caras: [frente(2, 10), dorso(2, 10)],
    aceptaFoto: true,
  },
  {
    id: "termo",
    ejemplos: ["Juli", "Buenos Aires", "2027"],
    nombre: "Termo",
    bajada: "Grabado a lo largo, de los dos lados.",
    silueta: "termo",
    material: "negro",
    caras: [frente(3, 14), dorso(3, 14)],
    aceptaFoto: true,
  },
  {
    id: "tabla",
    ejemplos: ["Familia Pérez", "Desde 2019", "Buen provecho"],
    nombre: "Tabla de madera",
    bajada: "Para regalar: apellido, fecha o una frase.",
    silueta: "tabla",
    material: "madera",
    caras: [frente(3, 16)],
    aceptaFoto: true,
  },
  {
    id: "vaso",
    ejemplos: ["Juli", "Primero el café"],
    nombre: "Vaso térmico",
    bajada: "Para el café de todos los días.",
    silueta: "vaso",
    material: "negro",
    caras: [frente(2, 12), dorso(2, 12)],
    aceptaFoto: true,
  },
  {
    id: "bombilla",
    ejemplos: ["J.M."],
    nombre: "Bombilla",
    bajada: "Un nombre corto o iniciales en la caña.",
    silueta: "bombilla",
    material: "acero",
    caras: [frente(1, 10)],
    aceptaFoto: false,
  },
  {
    id: "mate",
    ejemplos: ["Juli", "Mate de la tarde"],
    nombre: "Mate",
    bajada: "Tu nombre, una frase o una foto.",
    silueta: "mate",
    material: "negro",
    caras: [frente(2, 12), dorso(2, 12)],
    aceptaFoto: true,
  },
];

/** Íconos que se pueden sumar al grabado (dibujos en components/grabados/Iconos.tsx). */
export const iconos = [
  { id: "ninguno", nombre: "Sin ícono" },
  { id: "huella", nombre: "Huella" },
  { id: "corazon", nombre: "Corazón" },
  { id: "estrella", nombre: "Estrella" },
  { id: "hueso", nombre: "Hueso" },
  { id: "hoja", nombre: "Hoja" },
] as const;

export type IconoId = (typeof iconos)[number]["id"];

export const textos = {
  titulo: "Armá tu grabado",
  previa: "Más cosas para grabar",
  bajada: "Elegí la pieza, escribí lo que va y mirá cómo queda. Después nos lo mandás por WhatsApp y te pasamos el precio.",
  pasoPieza: "1 · Elegí la pieza",
  pasoTexto: "2 · Escribí qué va",
  pasoLetra: "3 · Elegí la letra",
  pasoIcono: "4 · Sumá un ícono (opcional)",
  foto: "Quiero grabar una foto (la mandás por WhatsApp)",
  aviso: "La vista es de referencia: el grabado real se ajusta a la pieza.",
  pedir: "Pedir por WhatsApp",
  vacio: "Tu texto",
  resumen: "Tu grabado",
  borrar: "Empezar de nuevo",
  conFoto: "Con una foto",
  mensajeFoto: "Con una foto (ahora se las mando)",
  faltaTexto: "Escribí qué va grabado para poder pedirlo.",
  mensaje: "Hola sanzo! Quiero este grabado:",
};
