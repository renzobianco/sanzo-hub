// -----------------------------------------------------------------------------
// Personalizador 3D de grabados (Santi, 2026-12-22): qué piezas se pueden grabar, en qué colores y los textos.
// A CONFIRMAR con Santi y Renzo: qué piezas y formas de mate se venden primero, materiales y precios. Todo se pide por la web (Santi, 2026-12-24): mientras no haya `precio`, la pieza dice "Muy pronto" y no se puede pedir.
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
  id: "chapita" | "termo" | "mate" | "mate-metal" | "mate-bombilla" | "vaso" | "pulsera" | "bombilla" | "tabla" | "cuchillo";
  nombre: string;
  detalle: string;
  colores: ColorPieza[];
  /** null = sin precio todavía: no se puede pedir. */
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
  /** Cuando los dos lados son cosas distintas (combo de mate y bombilla): cómo se llama cada uno. El segundo va en un solo renglón. */
  lados?: { adelante: string; atras: string };
  /** Combo: qué piezas trae, para mostrar cuánto saldrían por separado. */
  trae?: PiezaGrabable["id"][];
  /** Formas para elegir. `precio` reemplaza al de la pieza (null = no se puede pedir todavía). */
  formas?: { id: string; nombre: string; /** Se ve debajo del nombre. */ medida?: string; precio?: number | null; foto: string; /** Tamaño de la foto en el botón (1 = lo normal). */ escala: number; /** Colores de esa forma, si no son los de la pieza. */ colores?: ColorPieza[]; /** Combo: qué pieza suelta es, si no es la primera de `trae`. */ sola?: PiezaGrabable["id"] }[];
  /** Se le puede sumar una bombilla lisa, de este tipo (Santi, 2026-12-27). `foto`: sale del mismo dibujo 3D. */
  bombillas?: { id: string; nombre: string; detalle: string; precio: number | null; foto: string }[];
  /** Tiene ediciones con diseños ya hechos (data/ediciones.ts). */
  ediciones?: boolean;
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
    /** El texto va en el aro de metal del mate, siguiendo la curva: el centro es `lugar`, `radio` es el del renglón (parte del ancho de la foto) y `aplasta`, cuánto se achata por verlo en diagonal. */
    curva?: { radio: number; aplasta: number };
    /** Combo: dónde va lo del segundo lado, en la misma foto (la bombilla). */
    otro?: { lugar: [number, number]; letra: number; giro: number; tinta: string };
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

/**
 * PRECIOS INVENTADOS, para ver cómo queda la web (Santi, 2026-12-23: "agregá precios ficticios de todo, después te los pasamos").
 * En la web publicada no salen: ahí la pieza dice "Muy pronto". Con el precio real, se pone el número solo, sin `prueba()`.
 */
const prueba = (precio: number) => (process.env.PRECIOS_DE_PRUEBA ? precio : null);

/**
 * Los mates (Santi, 2026-12-23): los de calabaza llevan aro de metal arriba y se graban ahí; los de metal no tienen aro y se graban en el cuerpo.
 * `suma` = lo que agrega la bombilla en el combo.
 */
const calabaza: ColorPieza = { id: "calabaza", nombre: "Natural", hex: "#96694a" };
const DE_METAL = [verde, negro, arena, acero];
const formasMate = (suma = 0) =>
  [
    { id: "Imperial", precio: 28000 },
    { id: "Camionero", precio: 24000 },
    { id: "Torpedo", precio: 26000 },
  ].map((f) => ({ id: f.id, nombre: f.id, precio: prueba(f.precio + suma), foto: `/grabados/mates/calabaza-${f.id.toLowerCase()}.webp`, escala: 1 }));

/**
 * Las bombillas que se pueden sumar al termo (Santi, 2026-12-27: "un selector de tipo de bombilla"). Van lisas: la grabada es otra pieza.
 * A CONFIRMAR con Santi qué tipos se consiguen y a cuánto. El dibujo de cada una está en `bombillaLisa` (lib/piezas3d.ts), con el mismo id.
 */
const bombillas = [
  { id: "clasica", nombre: "Clásica", detalle: "Filtro redondo", precio: 8000 },
  { id: "loro", nombre: "Pico de loro", detalle: "Boquilla ancha y curva", precio: 11000 },
  { id: "resorte", nombre: "Resorte", detalle: "Se desarma para lavarla", precio: 9000 },
  { id: "paleta", nombre: "Paleta", detalle: "Filtro ancho y chato", precio: 9500 },
  { id: "curva", nombre: "Curva", detalle: "Caño inclinado", precio: 10000 },
].map((b) => ({ ...b, precio: prueba(b.precio), foto: `/grabados/bombillas/${b.id}.webp` }));

export const piezasGrabables: PiezaGrabable[] = [
  {
    id: "chapita", carrito: true, apoyo: "acostada", tope: { adelante: 12, atras: 20 }, nombre: "Chapita", foto: "/grabados/chapitas-linea-3.jpg", detalle: "Acero, con argolla", colores: [acero], precio: chapita.precio, ejemplo: { adelante: "Kala", atras: "11 2345 6789" },
    // `escala`: entre sí miden como las de verdad (la placa es tan alta como ancho el huesito; Santi, 2026-12-23).
    // Los nombres tienen que ser iguales a los del Hub (sanzo-hub/src/lib/chapitas.js). Falta el precio de la XXL.
    formas: [
      { id: "Huesito", nombre: "Huesito", medida: "4,5 × 2 cm", foto: "/productos/chapitas/recortes/huesito-frente-2.webp", escala: 0.64 },
      { id: "Circular", nombre: "Circular", medida: "3 cm", foto: "/productos/chapitas/recortes/circular-frente.webp", escala: 0.79 },
      { id: "Circular XXL", nombre: "Circular XXL", medida: "4 cm", precio: prueba(10000), foto: "/productos/chapitas/recortes/circular-frente.webp", escala: 1.05 },
      { id: "Corazón", nombre: "Corazón", medida: "3,2 cm", foto: "/productos/chapitas/recortes/corazon-frente-2.webp", escala: 0.75 },
      { id: "Placa", nombre: "Placa", medida: "4,5 × 2,6 cm", foto: "/productos/chapitas/recortes/placa-frente-2.webp", escala: 0.88 },
    ],
  },
  { id: "termo", letra: "greatvibes", foto: "/grabados/termo-foto.jpg",
    demo: { lisa: "/grabados/lisas/termo.jpg", alto: 1, zoom: 1.2, foco: [0.54, 0.55], lugar: [0.5, 0.53], letra: 8.6, desde: [0.5, 0.64], tinta: "#b4b1ab" },
    nombre: "Termo", detalle: "Acero, 1 litro", bombillas, ediciones: true, colores: [verde, negro, arena, azul, acero], precio: prueba(45000), ejemplo: { adelante: "Familia\nGómez", atras: "Desde 1998" } },
  { id: "mate", apoyo: "mesa", finita: true, letra: "greatvibes", foto: "/grabados/mate-calabaza.jpg", formas: formasMate(),
    demo: { lisa: "/grabados/lisas/mate-calabaza.jpg", alto: 1, zoom: 1.35, foco: [0.5, 0.42], lugar: [0.5008, 0.3333], letra: 6.7, desde: [0.5008, 0.3333], tinta: "#26211e", curva: { radio: 0.226, aplasta: 0.62 } },
    nombre: "Mate de calabaza", detalle: "Se graba en el aro de metal", colores: [calabaza], precio: prueba(24000), tope: { adelante: 30, atras: 30 }, ejemplo: { adelante: "Abuelo Cacho", atras: "Te queremos" } },
  { id: "mate-metal", letra: "greatvibes", foto: "/grabados/mate-metal.jpg",
    demo: { lisa: "/grabados/lisas/mate-metal.jpg", alto: 1, zoom: 1.35, foco: [0.5, 0.54], lugar: [0.5, 0.57], letra: 9, desde: [0.5, 0.65], tinta: "#b4b1ab" },
    nombre: "Mate de metal", detalle: "Se graba en el cuerpo", colores: DE_METAL, precio: prueba(22000), ejemplo: { adelante: "Martina", atras: "Te queremos" } },
  { id: "mate-bombilla", apoyo: "mesa", finita: true, letra: "greatvibes", foto: "/grabados/mate-calabaza-bombilla.jpg", trae: ["mate", "bombilla"], lados: { adelante: "Mate", atras: "Bombilla" },
    formas: [...formasMate(9000), { id: "Metal", nombre: "De metal", precio: prueba(31000), foto: "/grabados/mates/metal.webp", escala: 1, colores: DE_METAL, sola: "mate-metal" }],
    demo: { lisa: "/grabados/lisas/mate-calabaza-bombilla.jpg", alto: 1, zoom: 1.2, foco: [0.52, 0.45], lugar: [0.5, 0.461], letra: 7.2, desde: [0.5, 0.461], tinta: "#26211e", curva: { radio: 0.24, aplasta: 0.682 }, otro: { lugar: [0.599, 0.279], letra: 3.6, giro: -74.3, tinta: "#26211e" } },
    nombre: "Mate y bombilla", detalle: "Combo, los dos grabados", colores: [calabaza], precio: prueba(31000), tope: { adelante: 30, atras: 18 }, ejemplo: { adelante: "Martina", atras: "Martina" } },
  { id: "bombilla", apoyo: "acostada", letra: "greatvibes", foto: "/grabados/bombilla-foto.jpg",
    demo: { lisa: "/grabados/lisas/bombilla.jpg", alto: 1.249, zoom: 1.75, foco: [0.5, 0.4], lugar: [0.497, 0.38], letra: 5.6, giro: -90, desde: [0.497, 0.41], tinta: "#3a3836" },
    nombre: "Bombilla", detalle: "Acero inoxidable", colores: [acero], precio: prueba(14000), ejemplo: { adelante: "Santiago", atras: "Mi viejo" }, finita: true },
  { id: "vaso", letra: "greatvibes", foto: "/grabados/vaso-foto.jpg",
    demo: { lisa: "/grabados/lisas/vaso.jpg", alto: 1, zoom: 1.12, foco: [0.5, 0.53], lugar: [0.5, 0.46], letra: 20, desde: [0.5, 0.6], tinta: "#79746d" },
    nombre: "Vaso térmico", detalle: "Acero con tapa", colores: [arena, negro, verde, azul, acero], precio: prueba(28000), ejemplo: { adelante: "Juli", abajo: "primero café", atras: "Desde siempre" } },
  { id: "tabla", letra: "greatvibes", foto: "/grabados/tabla-foto.jpg",
    demo: { lisa: "/grabados/lisas/tabla.jpg", alto: 1, zoom: 1.2, foco: [0.5, 0.58], lugar: [0.505, 0.55], letra: 9, desde: [0.5, 0.68], tinta: "#4a2813" },
    nombre: "Tabla", detalle: "Madera", colores: [{ id: "clara", nombre: "Clara", hex: "#d9b485" }, { id: "oscura", nombre: "Oscura", hex: "#8a5a35" }], precio: prueba(32000), ejemplo: { adelante: "Los asados\nde papá", atras: "Feliz día" } },
  { id: "cuchillo", apoyo: "acostada", letra: "greatvibes", foto: "/grabados/cuchillo-foto.jpg",
    demo: { lisa: "/grabados/lisas/cuchillo.jpg", alto: 1.249, zoom: 1.5, foco: [0.47, 0.47], lugar: [0.465, 0.478], letra: 6, giro: 45, desde: [0.33, 0.37], tinta: "#3a3836" },
    nombre: "Cuchillo", detalle: "Hoja de acero", colores: [{ id: "clara", nombre: "Mango claro", hex: "#a5764c" }, { id: "oscura", nombre: "Mango oscuro", hex: "#59351f" }, { id: "negro", nombre: "Mango negro", hex: "#2a2623" }], precio: prueba(38000), ejemplo: { adelante: "El asador", atras: "Martín" }, finita: true },
  { id: "pulsera", apoyo: "mesa", letra: "greatvibes", foto: "/grabados/pulsera-foto.jpg",
    demo: { lisa: "/grabados/lisas/pulsera.jpg", alto: 1.249, zoom: 1.25, foco: [0.5, 0.55], lugar: [0.41, 0.622], letra: 8, giro: 7, desde: [0.62, 0.635], tinta: "#3f3a35" },
    nombre: "Pulsera", detalle: "Placa de acero", colores: [acero, { ...negro, metal: true, hex: "#34322f" }], precio: prueba(18000), ejemplo: { adelante: "Mora", atras: "12.04.2021" }, finita: true },
];

/**
 * Los combos de Grabados, como los de Sanzo Pets (Santi, 2026-12-24): más baratos que comprar cada pieza por separado.
 * Los nombres y el ahorro son una propuesta, A CONFIRMAR. Sin el precio de todas sus piezas, el combo dice "Muy pronto".
 * `arma`: qué se personaliza, en orden; el mate con bombilla se arma de una vez. También se cobran solos si alguien junta las piezas en el carrito (lib/grabado.ts).
 */
export interface ComboGrabado {
  id: "manada" | "matero" | "ruta" | "asador";
  nombre: string;
  detalle: string;
  arma: PiezaGrabable["id"][];
  /** Cuántas de cada una (las tres chapitas). */
  veces?: 3;
  /** Lo que se ahorra, además de lo que ya ahorran entre sí el mate y la bombilla. */
  ahorro: number | null;
  /** Una foto, o dos juntas. */
  fotos: string[];
}
export const combosGrabados: ComboGrabado[] = [
  { id: "manada", nombre: "Combo Manada", detalle: "Tres chapitas, cada una con su grabado. La tercera va de regalo.", arma: ["chapita"], veces: 3, ahorro: chapita.precio, fotos: ["/grabados/chapitas-combo.jpg"] },
  { id: "matero", nombre: "Combo Matero", detalle: "Mate y bombilla, los dos grabados.", arma: ["mate-bombilla"], ahorro: 0, fotos: ["/grabados/mate-calabaza-bombilla.jpg"] },
  { id: "ruta", nombre: "Combo Ruta", detalle: "Termo, mate y bombilla, los tres grabados.", arma: ["termo", "mate-bombilla"], ahorro: prueba(7000), fotos: ["/grabados/termo-foto.jpg", "/grabados/mate-calabaza-bombilla.jpg"] },
  { id: "asador", nombre: "Combo Asador", detalle: "Tabla y cuchillo, los dos grabados.", arma: ["tabla", "cuchillo"], ahorro: prueba(8000), fotos: ["/grabados/tabla-foto.jpg", "/grabados/cuchillo-foto.jpg"] },
];

export const estudioGrabados = {
  /** La sección de combos y la barra de arriba mientras se arma uno. */
  combos: {
    previa: "Armados para combinar",
    titulo: "Combos",
    texto: "Juntos salen menos que por separado.",
    separado: "Por separado",
    desde: "Desde",
    pagas: "Pagás",
    ahorras: "Ahorrás",
    armar: "Armar el combo",
    paso: "Pieza",
    seguir: "Agregar y seguir",
    salir: "Dejar el combo",
    sugerencia: "Completá el",
    sumar: "Sumar",
  },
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
  guardando: "Guardando tu diseño…",
  /** La demo de arriba del personalizador: cómo se arma, con cada pieza (Santi, 2026-12-23). `lugar` no va en la chapita, que se acomoda sola. */
  demo: {
    titulo: "Así se arma",
    boton: "Armar el mío",
    /** En la galería, donde todavía no eligieron: muestra estas, una atrás de la otra. */
    elegir: "Elegir mi pieza",
    galeria: ["chapita", "termo", "mate", "mate-metal", "tabla"],
    otraVez: "Ver de nuevo",
    foto: "+ Foto",
    pasos: {
      escribir: { titulo: "Escribí o subí una foto", texto: "Un nombre, una frase, un teléfono o la imagen que quieras." },
      letra: { titulo: "Elegí la letra", texto: "Y grabá de los dos lados: adelante y atrás.", combo: "Y grabá los dos: el mate y la bombilla." },
      lugar: { titulo: "Ponelo donde quieras", texto: "Lo arrastrás con el dedo y le cambiás el tamaño." },
      ver: { titulo: "Mirá cómo queda", texto: "La girás en 3D y la pedís." },
    },
  },
  volver: "Todas las piezas",
  pasos: { forma: "Forma", color: "Color", bombilla: "Bombilla", edicion: "Edición", adelante: "Adelante", atras: "Atrás", letra: "Letra" },
  textoPlaceholder: { adelante: "Un nombre, una frase…", atras: "Una fecha, un teléfono…" },
  largoMaximo: 60,
  largoMaximoCorto: 18,
  sumarTexto: "+ Texto",
  sinBombilla: { nombre: "Sin bombilla", detalle: "Solo el termo" },
  bombillaLisa: "Va lisa. La grabada se elige aparte, en Bombilla.",
  sumarImagen: "+ Imagen",
  vacioLado: { adelante: "Sumá textos e imágenes, en el orden que quieras.", atras: "Si lo dejás vacío, atrás queda liso.", bombilla: "Un nombre o una frase corta. Si lo dejás vacío, va lisa." },
  porSeparado: "Por separado",
  /** En el carrito: mate sin bombilla, o al revés (Santi, 2026-12-24). */
  sugerencia: {
    bombilla: { titulo: "Armá el combo", nombre: "Bombilla grabada", texto: "Sumale la bombilla a tu mate y pagás menos que comprándolas por separado.", ver: "Elegir otro grabado", verSolo: "Grabar la bombilla" },
    mate: { titulo: "Armá el combo", nombre: "Mate grabado", texto: "Sumale un mate a tu bombilla y pagás menos que comprándolos por separado.", ver: "Elegir otro grabado", verSolo: "Elegir el mate" },
    igual: "Sumar con",
    sumando: "Sumando…",
  },
  /** Después de elegir la foto: se marca la cara, porque muchas son de lejos o de cuerpo entero (Santi, 2026-12-24). */
  encuadre: {
    titulo: "Poné la cara en el círculo",
    ayuda: "Mové la foto con el dedo y acercala hasta que entre toda la cara, con las orejas.",
    tamano: "Acercar",
    cara: "Grabar la cara",
    entera: "Usar la imagen entera",
    enteraAyuda: "Para un logo, una firma o un dibujo.",
    cerrar: "Cancelar",
    chica: "La cara se ve muy chiquita en esta foto. Con una más de cerca queda mejor.",
  },
  fotoCargando: "Pasando tu foto a grabado…",
  tuImagen: "Tu imagen",
  fotoTuImagen: "Con esta foto no podemos mostrarte bien cómo queda. Nos llega la original y la preparamos nosotros. Si tenés otra más nítida y de cerca, probá con esa.",
  fotoError: "No pudimos usar esa imagen. Probá con otra.",
  girar: "Girala con el dedo",
  aviso: "La vista es ilustrativa: el grabado final puede variar un poco.",
  /** Debajo de la pieza, cuando subió una foto (Santi, 2026-12-24). */
  avisoFoto: "Así se vería tu foto, a modo ilustrativo. El grabado final lo preparamos nosotros y puede variar un poco.",
  /** El botón de una pieza que todavía no tiene precio. */
  sinPrecio: "Muy pronto",
  acomodo: {
    tamano: "Tamaño",
    lugar: "Lugar",
    ayuda: "También podés arrastrarlo con el dedo sobre la pieza.",
    solo: "Volver a centrar",
    encimados: "Ojo: hay dos cosas encimadas. Movelas un poco para que se lean.",
    tope: "Es lo más grande que entra ahí.",
  },
};

/** Precio de una pieza con esa forma (null = no se puede pedir todavía). */
export const precioPieza = (p: PiezaGrabable, forma?: string) => {
  const f = p.formas?.find((x) => x.id === forma)?.precio;
  return f !== undefined ? f : p.precio;
};
/** Los colores para elegir: los de la forma, si tiene propios. */
export const coloresDe = (p: PiezaGrabable, forma?: string) => p.formas?.find((f) => f.id === forma)?.colores ?? p.colores;
/** Lo que saldría un combo comprando cada cosa sola. */
export function precioSeparado(p: PiezaGrabable, forma?: string) {
  if (!p.trae) return null;
  const sola = p.formas?.find((f) => f.id === forma)?.sola;
  const precios = p.trae.map((id, i) => precioPieza(piezasGrabables.find((x) => x.id === (i ? id : (sola ?? id)))!, forma));
  return precios.includes(null) ? null : precios.reduce<number>((a, b) => a + b!, 0);
}

/** La forma más barata de una pieza (undefined si no tiene formas). */
const masBarata = (p: PiezaGrabable) => p.formas?.filter((f) => precioPieza(p, f.id) === p.precio)[0]?.id;
/** Lo que sale el combo y lo que saldría cada cosa sola, con la forma más barata de cada pieza. null = todavía no se vende. */
export function precioCombo(c: ComboGrabado): { separado: number; paga: number; /** Según la forma que elijan puede salir más. */ desde: boolean } | null {
  let [separado, paga] = [0, 0];
  let desde = false;
  if (c.ahorro === null) return null;
  for (const id of c.arma) {
    const p = piezasGrabables.find((x) => x.id === id)!;
    if (p.precio === null) return null;
    paga += p.precio * (c.veces ?? 1);
    separado += (precioSeparado(p, masBarata(p)) ?? p.precio) * (c.veces ?? 1);
    if (!p.carrito && p.formas?.some((f) => f.precio !== undefined && f.precio !== p.precio)) desde = true;
  }
  return { separado, paga: paga - c.ahorro, desde };
}
