// -----------------------------------------------------------------------------
// Nuevo inicio de Sanzo (Renzo, 2026-12-21): Sanzo general con apartados (Mascotas, Grabados, ...),
// armado a partir de la forma de miradaselementales.com. Todo lo que se ve en el inicio y en los
// apartados nuevos se edita acá.
// Pendiente (Renzo): entrar / registrate y el buscador ("¿qué estás buscando?"), todavía no.
// -----------------------------------------------------------------------------

/** Menú de arriba, en este orden. */
export const menu = [
  { href: "/", label: "Inicio" },
  { href: "/mascotas", label: "Mascotas" },
  { href: "/grabados", label: "Grabados" },
  { href: "/promos", label: "Promos" },
  { href: "/nosotros", label: "Nosotros" },
];

/**
 * Fotos corredizas del principio del inicio. Pasan solas cada `cada` ms y se pueden deslizar con el dedo.
 * posicion: qué parte de la foto queda a la vista cuando se recorta (en la compu se ve apaisada).
 */
export const slider = {
  cada: 5000,
  fotos: [
    {
      foto: "/productos/piezas/chapita-grabadas.jpg",
      previa: "Sanzo Grabados",
      titulo: "Grabalo con su nombre",
      texto: "Chapitas grabadas con láser, en la forma que elijas.",
      boton: "Ver grabados",
      link: "/grabados",
      posicion: "50% 50%",
    },
    {
      foto: "/productos/hero/gorra.jpg",
      previa: "Gorras y pilusos",
      titulo: "Para los días de sol",
      texto: "Gorra y piluso, en cuatro colores.",
      boton: "Ver gorras",
      link: "/mascotas#productos",
      posicion: "50% 30%",
    },
    {
      foto: "/productos/combo-aventura/pasto.jpg",
      previa: "Arnés",
      titulo: "Sacalo como se merece",
      texto: "Arnés, correa y todo lo que necesita para salir. Combinado.",
      boton: "Ver arneses",
      link: "/mascotas#kit",
      posicion: "50% 25%",
    },
  ],
};

/** "Nuestros productos": una tarjeta por cada cosa que vendemos, con su "Ver más". */
export const nuestrosProductos = {
  titulo: "Nuestros productos",
  bajada: "Elegí lo que buscás y sumale lo tuyo.",
  boton: "Ver más",
  tarjetas: [
    { titulo: "Kit Completo", texto: "Arnés, correa, collar, moño, bandana y porta bolsitas.", foto: "/productos/kit/1-v2.jpg", link: "/mascotas#kit" },
    { titulo: "Combos", texto: "Estilo, Paseo, Aventura, Sol, Identidad y Manada.", foto: "/productos/combo-estilo/banco.jpg", link: "/promos" },
    { titulo: "Arneses", texto: "Liviano y a su medida, en talles S y M.", foto: "/productos/solo/arnes/1.jpg", link: "/mascotas#productos" },
    { titulo: "Correas y collares", texto: "Los que combinan con todo lo demás.", foto: "/productos/solo/correa/1.jpg", link: "/mascotas#productos" },
    { titulo: "Moños y bandanas", texto: "Para las fotos y para todos los días.", foto: "/productos/solo/bandana/1.jpg", link: "/mascotas#productos" },
    { titulo: "Gorras y pilusos", texto: "Gorra beige u océano, piluso granate o jade.", foto: "/productos/combo-sol/pana-cuatro.jpg", link: "/mascotas#productos" },
    { titulo: "Porta bolsitas", texto: "Las bolsitas siempre a mano en el paseo.", foto: "/productos/solo/poo-bag/1.jpg", link: "/mascotas#productos" },
    { titulo: "Chapitas grabadas", texto: "Su nombre, tu teléfono o su carita. 3x2.", foto: "/productos/combo-manada/sabana-juan.jpg", link: "/grabados" },
  ],
};

/** Apartado Grabados. Por ahora solo las chapitas; `pronto` = lo que viene (vacío = no se muestra). */
export const grabados = {
  previa: "Sanzo Grabados",
  titulo: "Grabados",
  bajada: "Grabamos con láser lo que quieras: su nombre, tu teléfono o su carita.",
  pronto: "Muy pronto, más cosas para grabar.",
};

/** Apartado Promos: arriba la lista de promos vigentes (salen de products.ts) y abajo los combos. */
export const promos = {
  previa: "Promos",
  titulo: "Promos",
  bajada: "Los combos salen menos que las piezas por separado y el descuento se arma solo en el carrito.",
};

/** Apartado Nosotros. BORRADOR: revisar el texto con Santi antes de publicar. */
export const nosotros = {
  previa: "Nosotros",
  titulo: "Somos Sanzo",
  parrafos: [
    "Sanzo nació en Buenos Aires en 2026 con una idea simple: que el paseo de todos los días se viva como una salida especial.",
    "Empezamos con Sanzo Pets, los accesorios para sacarlo como se merece. Ahora sumamos Sanzo Grabados y vamos por más: cada cosa que traigamos va a tener su propio apartado, con el mismo cuidado.",
    "Somos dos socios y armamos cada pedido nosotros. Si tenés una duda, escribinos por WhatsApp.",
  ],
};
