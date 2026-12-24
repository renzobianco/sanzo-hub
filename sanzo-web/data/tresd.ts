// -----------------------------------------------------------------------------
// Sanzo 3D (Santi, 2026-12-22): PROTOTIPO. Se va ajustando a medida que usemos la impresora (llega el 15 de enero).
// A CONFIRMAR: colores de filamento que se compran, tamaños, precios y plazos. Mientras no haya precio, no se vende (cerrado como "Muy pronto"). Cuando se abra, se pide por la web como todo lo demás.
// Las formas están en public/3d/figura/ (scripts/figuras3d.py).
// -----------------------------------------------------------------------------

export interface Filamento {
  id: string;
  nombre: string;
  hex: string;
}

/** Colores de filamento (PLA mate). El id es lo que llega en el pedido. */
export const filamentos: Filamento[] = [
  { id: "marfil", nombre: "Marfil", hex: "#ece3d2" },
  { id: "arena", nombre: "Arena", hex: "#d3b68c" },
  { id: "caramelo", nombre: "Caramelo", hex: "#b77a45" },
  { id: "chocolate", nombre: "Chocolate", hex: "#5b3a27" },
  { id: "negro", nombre: "Negro", hex: "#232222" },
  { id: "gris", nombre: "Gris", hex: "#8b8c8c" },
  { id: "gris-claro", nombre: "Gris claro", hex: "#c4c3be" },
  { id: "canela", nombre: "Canela", hex: "#9c6f55" },
  { id: "jean", nombre: "Azul jean", hex: "#4a6582" },
  { id: "azul", nombre: "Azul noche", hex: "#2f435e" },
  { id: "celeste", nombre: "Celeste", hex: "#8fb1c6" },
  { id: "verde", nombre: "Verde oliva", hex: "#5f6b46" },
  { id: "salvia", nombre: "Salvia", hex: "#a3b096" },
  { id: "rojo", nombre: "Rojo", hex: "#a8322d" },
  { id: "terracota", nombre: "Terracota", hex: "#bf6644" },
  { id: "mostaza", nombre: "Mostaza", hex: "#d09a35" },
  { id: "rosa", nombre: "Rosa viejo", hex: "#d3a19a" },
  { id: "lila", nombre: "Lila", hex: "#a393bd" },
];

export const pieles: Filamento[] = [
  { id: "piel-clara", nombre: "Piel clara", hex: "#efc7a6" },
  { id: "piel-media", nombre: "Piel media", hex: "#d9a47b" },
  { id: "piel-morena", nombre: "Piel morena", hex: "#a56f49" },
  { id: "piel-oscura", nombre: "Piel oscura", hex: "#65412c" },
];

export type Oreja = "caida" | "larga" | "parada" | "rulos";

export interface EstiloPerro {
  id: string;
  nombre: string;
  oreja: Oreja;
  hocico: "corto" | "chato" | "largo";
  pelo: string;
  detalle: string;
}

/** Puntos de partida: después se cambian los colores. El cuerpo de cada uno es public/3d/figura/perro-<id>.bin.gz, con dónde va el segundo color (`detalle`). */
export const perros: EstiloPerro[] = [
  { id: "mestizo", nombre: "Mestizo", oreja: "caida", hocico: "corto", pelo: "caramelo", detalle: "marfil" },
  { id: "salchicha", nombre: "Salchicha", oreja: "larga", hocico: "largo", pelo: "negro", detalle: "caramelo" },
  { id: "caniche", nombre: "Caniche", oreja: "rulos", hocico: "corto", pelo: "arena", detalle: "arena" },
  { id: "golden", nombre: "Golden", oreja: "caida", hocico: "largo", pelo: "arena", detalle: "marfil" },
  { id: "frances", nombre: "Bulldog francés", oreja: "parada", hocico: "chato", pelo: "gris", detalle: "gris-claro" },
  { id: "ovejero", nombre: "Ovejero", oreja: "parada", hocico: "largo", pelo: "chocolate", detalle: "caramelo" },
];

export const orejas: { id: Oreja; nombre: string }[] = [
  { id: "caida", nombre: "Caídas" },
  { id: "larga", nombre: "Largas" },
  { id: "parada", nombre: "Paradas" },
  { id: "rulos", nombre: "Con rulos" },
];
export const accesorios = [
  { id: "bandana", nombre: "Bandana" },
  { id: "collar", nombre: "Collar" },
  { id: "mono", nombre: "Moño" },
  { id: "nada", nombre: "Nada" },
] as const;
export const peinados = [
  { id: "corto", nombre: "Corto" },
  { id: "rulos", nombre: "Rulos" },
  { id: "largo", nombre: "Largo" },
  { id: "rodete", nombre: "Rodete" },
  { id: "nada", nombre: "Sin pelo" },
] as const;
export const letrasNombre = [
  { id: "redonda", nombre: "Redonda" },
  { id: "moderna", nombre: "Moderna" },
  { id: "cursiva", nombre: "Cursiva" },
] as const;

export const tresd = {
  previa: "Sanzo 3D",
  titulo: "Tu perro y vos, en 3D",
  bajada: "Una figura impresa a color, armada a partir de tus fotos. Con tu ropa, su pelo y su nombre en la base.",
  cartel: "Muy pronto",
  estudio: {
    titulo: "Mirá cómo te quedaría",
    bajada: "Elegí los colores, girala y comparala con tu foto.",
    girar: "Girala con el dedo",
    ilustrativo: "A modo ilustrativo",
    productos: [
      { id: "figura", texto: "Figura" },
      { id: "nombre", texto: "Nombre en 3D" },
    ],
    quienes: [
      { id: "los-dos", nombre: "Los dos" },
      { id: "perro", nombre: "Solo mi perro" },
    ],
    largoNombre: 12,
    foto: "Subí tu foto y copiá los colores",
    fotoAyuda: "Elegí una parte y tocala en la foto: buscamos el filamento más parecido. La foto no sale de tu celular.",
    fotoSacar: "Sacar la foto",
    aviso: "La imagen es a modo ilustrativo: muestra el estilo y los colores. La figura final la modelamos con tus fotos y te la mostramos antes de imprimir.",
    boton: "Avisame cuando arranque",
    faltaNombre: "Escribí un nombre para verlo en 3D.",
  },
  como: {
    titulo: "Cómo va a ser",
    pasos: [
      { titulo: "Nos mandás las fotos", texto: "Una de frente de cada uno, con la ropa que quieras." },
      { titulo: "La modelamos y te la mostramos", texto: "Ves la figura terminada en pantalla y pedís cambios." },
      { titulo: "La imprimimos a color", texto: "Sale en plástico PLA mate, con los colores de la impresora. No va pintada a mano." },
    ],
  },
};
