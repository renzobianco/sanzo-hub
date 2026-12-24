// -----------------------------------------------------------------------------
// Nuevo inicio de Sanzo (Renzo, 2026-12-21): Sanzo general, que lleva a cada marca (Pets, Grabados, 3D).
// Todo lo que se ve en el inicio y en los
// apartados nuevos se edita acá.
// Pendiente (Renzo): entrar / registrate, todavía no. El buscador está en data/buscador.ts.
// -----------------------------------------------------------------------------

/** Las marcas de Sanzo: la barra finita de arriba (en todas las páginas menos el inicio). `rutas` = páginas que son de esa marca y llevan su logo.
 * `cerrada` = todavía no se puede entrar: en el inicio dice "Muy pronto" y su página manda al inicio (Santi, 2026-12-22: el 3D queda guardado para más adelante). Para abrirla, sacar `cerrada`. */
export const marcas: { href: string; nombre: string; logo: { src: string; ancho: number; alto: number }; /** Su o, sola (public/logo/). */ o: string; rutas: string[]; cerrada?: boolean }[] = [
  { href: "/mascotas", nombre: "Pets", logo: { src: "/logo-sanzo.png", ancho: 929, alto: 230 }, o: "/logo/o-pets.webp", rutas: ["/mascotas", "/promos", "/combos", "/kit"] },
  { href: "/grabados", nombre: "Grabados", logo: { src: "/logo-sanzo-grabados.png", ancho: 1160, alto: 288 }, o: "/logo/o-grabados.webp", rutas: ["/grabados"] },
  { href: "/3d", nombre: "3D", logo: { src: "/logo-sanzo-3d.png", ancho: 1160, alto: 288 }, o: "/logo/o-3d.webp", rutas: ["/3d"], cerrada: true },
];
export const marcaDe = (ruta: string) => marcas.find((m) => m.rutas.some((r) => ruta === r || ruta.startsWith(`${r}/`)));

const DE_PETS = ["/mascotas", "/promos"];
/** Menú de arriba, en este orden. `soloEn` = aparece únicamente en esas páginas (Promos es de Pets; las marcas, en el inicio, porque después están en la barra). */
export const menu: { href: string; label: string; soloEn?: string[] }[] = [
  ...marcas.filter((m) => !m.cerrada).map((m) => ({ href: m.href, label: `Sanzo ${m.nombre}`, soloEn: ["/"] })),
  { href: "/mascotas", label: "Productos", soloEn: DE_PETS },
  { href: "/promos", label: "Promos", soloEn: DE_PETS },
  { href: "/grabados", label: "Piezas", soloEn: ["/grabados"] },
  { href: "/nosotros", label: "Nosotros" },
];

/**
 * Inicio = la puerta de entrada (Santi, 2026-12-22): solo te lleva a cada Sanzo, sin productos sueltos.
 * `foto` es la de la compu (vertical) y `fotoCelu` la del celu (apaisada). `encuadre` = qué parte se cuida al recortar.
 */
interface Puerta {
  link: string;
  apellido: string;
  texto: string;
  foto: string;
  encuadre: string;
  fotoCelu: string;
  encuadreCelu: string;
  cartel?: string;
  /** Las que todavía no tienen página propia: su logo, su botón y el mensaje de WhatsApp. */
  logo?: { src: string; ancho: number; alto: number };
  boton?: string;
  mensaje?: string;
}
export const puertas = {
  titulo: "Elegí tu Sanzo",
  boton: "Entrar",
  marcas: <Puerta[]>[
    { link: "/mascotas", apellido: "Pets", texto: "Accesorios para perros y gatos.", foto: "/productos/hero/salchicha.jpg", encuadre: "50% 35%", fotoCelu: "/productos/hero/salchicha.jpg", encuadreCelu: "50% 32%" },
    { link: "/grabados", apellido: "Grabados", texto: "Tu frase, tu nombre o tu foto, con láser.", foto: "/inicio/grabados-puerta.jpg", encuadre: "50% 0%", fotoCelu: "/inicio/grabados-puerta-celu-2.jpg", encuadreCelu: "60% 40%" },
    // Por ahora lleva a WhatsApp, con el mensaje ya escrito; después va a tener su página (Santi, 2026-12-24).
    { link: "whatsapp", apellido: "Mayorista", texto: "Para revender o comprar en cantidad.", logo: { src: "/logo-sanzo-mayorista.png", ancho: 1160, alto: 288 }, boton: "Pedir el catálogo", mensaje: "Hola sanzo! Quiero comprar por mayor. ¿Me pasan el catálogo mayorista?", foto: "/inicio/mayorista.jpg", encuadre: "50% 50%", fotoCelu: "/inicio/mayorista.jpg", encuadreCelu: "50% 60%" },
    { link: "/3d", apellido: "3D", texto: "Figuras impresas de tu perro y vos.", foto: "/inicio/figura.jpg", encuadre: "50% 8%", fotoCelu: "/inicio/figura-celu.jpg", encuadreCelu: "92% 40%", cartel: "Muy pronto" },
  ],
};

/** Apartado Grabados (Santi, 2026-12-22): primero el personalizador y después lo demás. Las chapitas sueltas van al final. */
export const grabados = {
  previa: "Sanzo Grabados",
  titulo: "¿Qué querés grabar?",
  bajada: "Elegí una pieza y armala con tus textos e imágenes.",
  resenas: "Lo que dicen de las chapitas",
  resenasTienda: "Lo que dicen de sanzo",
};

/** Lo que se ve si el link no existe. */
export const noEncontrada = {
  previa: "Error 404",
  titulo: "Esta página no está",
  texto: "Puede que el link haya cambiado o esté mal escrito. Seguí por acá:",
};

/** Apartado Promos: arriba la lista de promos vigentes (salen de products.ts) y abajo los combos. */
export const promos = {
  previa: "Sanzo Pets",
  titulo: "Promos",
  chapitas: { titulo: "Llevá 3 chapitas, pagá\u00a02", texto: "Las tres iguales o todas distintas.", boton: "Armar las tres" },
  kits: { titulo: "3 Kits Completos", texto: "Pagando por transferencia. El descuento se hace solo en el carrito.", boton: "Ver el kit" },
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

/** El cierre de la portada y de Pets, arriba de la suscripción. */
export const cierre = {
  titulo: "Nos vemos en la plaza",
  alt: "Ilustración de una plaza de Buenos Aires: una mujer toma mate al lado de su perro con arnés, un gato con moño y un frenchie con pañuelo",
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
