// -----------------------------------------------------------------------------
// Nuevo inicio de Sanzo (Renzo, 2026-12-21): Sanzo general, que lleva a cada marca (Pets, Grabados, 3D).
// Todo lo que se ve en el inicio y en los
// apartados nuevos se edita acá.
// Pendiente (Renzo): entrar / registrate y el buscador ("¿qué estás buscando?"), todavía no.
// -----------------------------------------------------------------------------

/** Menú de arriba, en este orden. `soloEn` = aparece únicamente en esas páginas (Promos es de Pets). */
export const menu: { href: string; label: string; soloEn?: string[] }[] = [
  { href: "/mascotas", label: "Sanzo Pets" },
  { href: "/promos", label: "Promos", soloEn: ["/mascotas", "/promos"] },
  { href: "/grabados", label: "Sanzo Grabados" },
  { href: "/3d", label: "Sanzo 3D" },
  { href: "/nosotros", label: "Nosotros" },
];

/**
 * Inicio = la puerta de entrada (Santi, 2026-12-22): solo te lleva a cada Sanzo, sin productos sueltos.
 * `foto` es la de la compu (vertical) y `fotoCelu` la del celu (apaisada). `encuadre` = qué parte se cuida al recortar.
 */
export const puertas = {
  titulo: "Elegí tu Sanzo",
  boton: "Entrar",
  marcas: [
    { link: "/mascotas", apellido: "Pets", texto: "Accesorios para perros y gatos.", foto: "/productos/hero/salchicha.jpg", encuadre: "50% 35%", fotoCelu: "/productos/hero/salchicha.jpg", encuadreCelu: "50% 32%" },
    { link: "/grabados", apellido: "Grabados", texto: "Tu frase, tu nombre o tu foto, con láser.", foto: "/inicio/grabados.jpg", encuadre: "50% 0%", fotoCelu: "/inicio/grabados-celu.jpg", encuadreCelu: "100% 50%" },
    { link: "/3d", apellido: "3D", texto: "Figuras impresas de tu perro y vos.", foto: "/inicio/figura.jpg", encuadre: "50% 8%", fotoCelu: "/inicio/figura-celu.jpg", encuadreCelu: "92% 40%", cartel: "Muy pronto" },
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
