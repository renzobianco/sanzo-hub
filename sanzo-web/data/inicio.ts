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
 * La foto llena su lugar (cuadrado en el celu, media pantalla en la compu): sirven las cuadradas y las verticales 4:5.
 * `encuadre` = qué parte de la foto se cuida al recortar ("50% 40%": al medio, un poco arriba).
 */
export const slider = {
  cada: 5000,
  fotos: [
    {
      foto: "/productos/piezas/chapita-grabadas.jpg",
      encuadre: "50% 50%",
      previa: "Sanzo Grabados",
      titulo: "Grabalo con su nombre",
      texto: "Chapitas grabadas con láser, en la forma que elijas.",
      boton: "Ver grabados",
      link: "/grabados",
    },
    {
      foto: "/productos/hero/gorra.jpg",
      encuadre: "50% 25%",
      previa: "Gorras y pilusos",
      titulo: "Para los días de sol",
      texto: "Gorra y piluso, en cuatro colores.",
      boton: "Ver gorras",
      link: "/mascotas#productos",
    },
    {
      foto: "/productos/hero/salchicha.jpg",
      encuadre: "50% 40%",
      previa: "Mascotas",
      titulo: "Sacalo como se merece",
      texto: "Arnés, correa y todo lo que necesita para salir. Combinado.",
      boton: "Ver el kit",
      link: "/mascotas#kit",
    },
  ],
};

/**
 * "Nuestros productos": una tarjeta por sector (no cada producto), con su "Ver más" (Renzo, 2026-12-21).
 * Como miradaselementales.com: foto entera en un recuadro apaisado, título, una línea y el botón "Ver más" relleno (Renzo, 2026-12-22).
 */
export const nuestrosProductos = {
  titulo: "Nuestros productos",
  bajada: "Elegí qué buscás y hacelo tuyo.",
  boton: "Ver más",
  tarjetas: [
    { titulo: "Mascotas", texto: "Arnés, correa, collar y todo para el paseo.", foto: "/productos/kit/1-v2.jpg", link: "/mascotas" },
    { titulo: "Grabados", texto: "Chapitas grabadas con láser: su nombre, tu teléfono o su carita.", foto: "/productos/piezas/chapita-grabadas.jpg", link: "/grabados" },
    { titulo: "Gorras", texto: "Gorras y pilusos para los días de sol.", foto: "/productos/combo-sol/pana-cuatro.jpg", link: "/mascotas#productos" },
  ],
};

/** Apartado Grabados: arriba las chapitas (se compran con el carrito) y abajo la chapita de los dos lados, para armarla. */
export const grabados = {
  previa: "Sanzo Grabados",
  titulo: "Grabados",
  bajada: "Grabamos con láser lo que quieras: un nombre, una frase, una fecha o una foto.",
  chapitas: "Chapitas",
  dosLados: {
    previa: "Adelante y atrás",
    titulo: "Grabala de los dos lados",
    bajada: "Su nombre o su carita adelante, tu teléfono atrás. Elegí la forma, armala y mirá cómo queda antes de comprarla.",
    boton: "Armar mi chapita",
    otra: "¿Querés grabar otra cosa?",
    otraLink: "Escribinos",
    otraMensaje: "Hola sanzo! Quiero consultar por un grabado.",
    /** Lo que se ve de ejemplo en la vista. */
    ejemplo: { nombre: "Kala", atras: "Si me perdí, llamá", telefono: "11 2345 6789" },
  },
  resenas: "Lo que dicen de las chapitas",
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

/** "No te lo pierdas", abajo de todo del inicio (como miradaselementales.com). Los mails los guarda /api/suscribir. */
export const noTeLoPierdas = {
  titulo: "¡No te lo pierdas!",
  texto: "Dejanos tu mail y enterate primero de las novedades y promos.",
  boton: "Suscribirme",
  enviando: "Un segundo…",
  listo: "¡Listo! Te avisamos por mail. Mientras, seguinos en Instagram.",
  error: "No pudimos anotarte. Probá de nuevo en un rato.",
};

/** Botón "Registrate" de arriba a la derecha. Todavía no hay cuentas: lleva a una página que lo avisa. */
export const registro = {
  boton: "Registrate",
  titulo: "Registrate",
  texto: "Muy pronto vas a poder crear tu cuenta para seguir tus pedidos y comprar más rápido.",
};
