/**
 * Personalizador de Sanzo Grabados: piezas, caras que se graban, letras e íconos.
 * Todo editable acá. Sin precios hasta que estén definidos: el pedido sale por WhatsApp con el diseño.
 *
 * Piezas sugeridas por Claude (20/12/2026) para arrancar; sacar las que no van.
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
  silueta: "mate" | "termo" | "bombilla" | "vaso" | "llavero" | "tabla" | "placa" | "hueso" | "corazon" | "redonda";
  /** Color del material y del grabado en la vista previa. */
  material: "acero" | "madera" | "calabaza" | "negro";
  caras: Cara[];
  /** Si se puede grabar la cara de tu perro (o una foto) en esta pieza. */
  aceptaFoto: boolean;
  /** Chapitas: se compran en la tienda de pets. */
  enTiendaPets?: boolean;
};

const frente = (lineas = 2, maxLetras = 14): Cara => ({ id: "frente", nombre: "Frente", lineas, maxLetras });
const dorso = (lineas = 2, maxLetras = 14): Cara => ({ id: "dorso", nombre: "Dorso", lineas, maxLetras });

export const piezas: Pieza[] = [
  {
    id: "mate",
    nombre: "Mate",
    bajada: "Tu nombre, una frase o la cara de tu perro.",
    silueta: "mate",
    material: "negro",
    caras: [frente(2, 12), dorso(2, 12)],
    aceptaFoto: true,
  },
  {
    id: "termo",
    nombre: "Termo",
    bajada: "Grabado a lo largo, de los dos lados.",
    silueta: "termo",
    material: "negro",
    caras: [frente(3, 14), dorso(3, 14)],
    aceptaFoto: true,
  },
  {
    id: "bombilla",
    nombre: "Bombilla",
    bajada: "Un nombre corto o iniciales en la caña.",
    silueta: "bombilla",
    material: "acero",
    caras: [frente(1, 10)],
    aceptaFoto: false,
  },
  {
    id: "vaso",
    nombre: "Vaso térmico",
    bajada: "Para el café de todos los días.",
    silueta: "vaso",
    material: "negro",
    caras: [frente(2, 12), dorso(2, 12)],
    aceptaFoto: true,
  },
  {
    id: "llavero",
    nombre: "Llavero",
    bajada: "De los dos lados: nombre adelante, lo que quieras atrás.",
    silueta: "llavero",
    material: "acero",
    caras: [frente(2, 10), dorso(2, 10)],
    aceptaFoto: true,
  },
  {
    id: "tabla",
    nombre: "Tabla de madera",
    bajada: "Para regalar: apellido, fecha o una frase.",
    silueta: "tabla",
    material: "madera",
    caras: [frente(3, 16)],
    aceptaFoto: true,
  },
  {
    id: "chapita",
    nombre: "Chapita para perro",
    bajada: "Nombre y teléfono adelante, lo que quieras atrás.",
    silueta: "placa",
    material: "acero",
    caras: [frente(2, 10), dorso(2, 12)],
    aceptaFoto: true,
    enTiendaPets: true,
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
  bajada: "Elegí la pieza, escribí lo que va y mirá cómo queda. Después nos lo mandás por WhatsApp y te pasamos el precio.",
  pasoPieza: "1 · La pieza",
  pasoTexto: "2 · Qué va grabado",
  pasoLetra: "3 · La letra",
  pasoIcono: "4 · Un ícono",
  foto: "Quiero grabar la cara de mi perro (la foto la mandás por WhatsApp)",
  aviso: "La vista es de referencia: el grabado real se ajusta a la pieza.",
  pedir: "Pedir por WhatsApp",
  pedirPets: "Armarla en la tienda de pets",
  vacio: "Tu texto",
  mensaje: "Hola sanzo! Quiero este grabado:",
};
