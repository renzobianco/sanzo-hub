/**
 * Todo lo editable de la web madre de Sanzo va acá: marcas, textos, fotos y links.
 * Nada de contenido escrito a mano en los componentes.
 *
 * Reglas de copy: voseo, frases cortas. Nada inventado (reseñas, plazos, materiales, precios).
 * Prohibido: "cuero", "stock", "resistente", "edición limitada", % off.
 */

export const sitio = {
  nombre: "sanzo",
  bajada: "Una marca, varias formas de llevar lo tuyo. Desde Buenos Aires.",
  /** Línea chiquita arriba del logo en la portada. */
  etiqueta: "pets · grabados · y lo que viene",
  instagram: "sanzo_pets",
  tiktok: "https://www.tiktok.com/@sanzo_pets",
  /** Con código de país, sin + ni espacios. */
  whatsapp: "5491159694816",
  whatsappVisible: "11 5969 4816",
};

/** URL de la tienda de mascotas (la web que ya está online). En local se puede cambiar con NEXT_PUBLIC_URL_PETS. */
export const urlPets = process.env.NEXT_PUBLIC_URL_PETS || "https://sanzo-web.vercel.app";

export type Marca = {
  id: string;
  nombre: string;
  /** Lo que se lee en grande en la tarjeta. */
  apellido: string;
  bajada: string;
  foto: string;
  alt: string;
  boton: string;
  href: string;
  externo?: boolean;
  /** Próximamente: la tarjeta se ve, pero apagada y sin link. */
  proximamente?: boolean;
};

export const marcas: Marca[] = [
  {
    id: "pets",
    nombre: "sanzo",
    apellido: "pets",
    bajada: "Arnés, correa, collar, moño, bandana y chapitas. Todo combinado para salir.",
    foto: "/marcas/pets.jpg",
    alt: "Salchicha con collar y moño camel de sanzo",
    boton: "Entrar a la tienda",
    href: urlPets,
    externo: true,
  },
  {
    id: "grabados",
    nombre: "sanzo",
    apellido: "grabados",
    bajada: "Mates, termos, bombillas y chapitas grabados con láser, con lo que quieras.",
    foto: "/marcas/grabados-mate.jpg",
    alt: "Mate y termo negros con un nombre y una huella grabados",
    boton: "Ver grabados",
    href: "/grabados",
  },
  {
    id: "proximo",
    nombre: "sanzo",
    apellido: "· · ·",
    bajada: "Lo próximo está en el taller.",
    foto: "/marcas/pets-paseo.jpg",
    alt: "Perro paseando con collar y correa sanzo",
    boton: "Próximamente",
    href: "#",
    proximamente: true,
  },
];

/** Palabras que pasan en la cinta de la portada. */
export const cinta = ["sanzo pets", "sanzo grabados", "buenos aires", "grabado láser", "para salir juntos", "con nombre propio"];

export const grabados = {
  titulo: "sanzo grabados",
  bajada: "Grabamos con láser lo que quieras llevar con vos en el mate, el termo, la bombilla o la chapita: un nombre, una frase o la cara de tu perro.",
  foto: "/marcas/grabados-mate.jpg",
  alt: "Mate y termo negros con un nombre y una huella grabados",
  /** Cómo se pide. */
  pasos: [
    { titulo: "Elegís la pieza", texto: "Mate, termo, bombilla, vaso, llavero o chapita." },
    { titulo: "Nos pasás qué va", texto: "Nombre, teléfono o una foto de tu perro." },
    { titulo: "La grabamos", texto: "Pasamos la foto a dibujo y la grabamos con láser." },
  ],
  /** Piezas que hoy se graban (las mismas que en la tienda). */
  piezas: [
    { nombre: "Hueso", texto: "Nombre y teléfono" },
    { nombre: "Corazón", texto: "Nombre y teléfono" },
    { nombre: "Placa", texto: "Nombre, teléfono y cara" },
    { nombre: "Redonda", texto: "Nombre y teléfono" },
  ],
  /** Letras que usamos (mismo nombre que en la web de pets → fuente en LightBurn). */
  letras: [
    { nombre: "Moderna", fuente: "jost" },
    { nombre: "Clásica", fuente: "playfair" },
    { nombre: "Romana", fuente: "cinzel" },
    { nombre: "Firme", fuente: "bebas" },
    { nombre: "Redonda", fuente: "fredoka" },
    { nombre: "Máquina", fuente: "courier" },
    { nombre: "Cursiva", fuente: "greatVibes" },
    { nombre: "Divertida", fuente: "pacifico" },
    { nombre: "A mano", fuente: "caveat" },
  ],
  ejemploLetra: "Kala",
  cara: {
    titulo: "La cara de tu perro",
    texto: "Nos mandás una foto y la pasamos a dibujo para grabar. Queda él, no un perro cualquiera.",
    foto: "/marcas/perro-grabado.png",
    alt: "Dibujo de la cara de un perro listo para grabar",
  },
  comprar: {
    titulo: "¿Una chapita para tu perro?",
    texto: "Se piden desde la tienda de pets, con el personalizador.",
    boton: "Ir a las chapitas",
    href: urlPets,
  },
  consulta: {
    titulo: "¿Otra cosa para grabar?",
    texto: "Escribinos y vemos juntos qué se puede hacer.",
    boton: "Consultar por WhatsApp",
    mensaje: "Hola sanzo! Quiero consultar por un grabado.",
  },
};
