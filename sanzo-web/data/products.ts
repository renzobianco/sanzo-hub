import { retiro } from "./envios";
// =============================================================================
// SANZO — todo lo editable de la tienda vive acá.
// Precios: number en pesos (sin puntos ni signo) o null → "Precio próximamente".
// Imágenes: rutas dentro de /public, ej. "/productos/kit/1.jpg". Array vacío → placeholder.
// linkPago: link de Mercado Pago del producto (vacío por ahora).
// =============================================================================

export type TipoProducto = "kit" | "combo" | "individual";

export interface Producto {
  id: string;
  nombre: string;
  tipo: TipoProducto;
  /** 1-2 líneas. */
  descripcion: string;
  /**
   * Piezas que incluye. Si un texto coincide con el `id` de un producto
   * individual, se muestra su foto en miniatura; si no, se muestra el texto.
   */
  incluye: string[];
  precio: number | null;
  imagenes: string[];
  /**
   * Video vertical de cómo viene (el unboxing), al final de la galería, después de las fotos.
   * Ruta al .mp4; la tapa es el .jpg con el mismo nombre.
   */
  video?: string;
  /**
   * Foto del artículo solo (fondo claro, sin logo) para las miniaturas redondas de "Incluye X piezas".
   * Vacío → usa la primera de `imagenes`. Se reemplaza por la foto definitiva cuando esté.
   */
  miniatura?: string;
  /** Foto para los círculos de "qué incluye" en el kit y los combos: la pieza recortada, centrada y entera sobre fondo crema. */
  circulo?: string;
  envioGratis: boolean;
  linkPago: string;
  disponible: boolean;
  /**
   * Opción que el cliente elige al agregar (talle o color). Opcional.
   * colores: muestra de color de cada valor (hex). fotos: índice de `imagenes` que se muestra al elegir ese valor.
   * galeria: índices de `imagenes` que muestra la ficha con ese valor elegido (ej. adelante y atrás de ese color).
   */
  opcion?: {
    nombre: string;
    valores: string[];
    /** Se muestran apagados y sin poder tocar (ej. talle L agotado). No entran al carrito. */
    agotados?: string[];
    colores?: Record<string, string>;
    fotos?: Record<string, number>;
    galeria?: Record<string, number[]>;
  };
  /**
   * Talle además del color (gorra, piluso): se elige aparte y va al carrito como "Beige · M".
   * agotados: se avisan con un texto chico ("L agotado"), no se pueden elegir.
   */
  opcionTalle?: { valores: string[]; agotados?: string[] };
  /**
   * Pros del ítem: 2-3 líneas simples y REALES (se ven en la ficha que sube al tocar la tarjeta).
   * Vacío → no aparece la lista.
   */
  pros?: string[];
  /**
   * Medidas oficiales del proveedor (se ven en la ficha). Una fila por talle, o una sola sin talle.
   * Sin cargar → no aparece. Nada de material ni de durabilidad acá: solo medidas.
   */
  medidas?: { talle?: string; texto: string }[];
  /** Cómo elegir el talle (texto corto, se ve en la ficha debajo de las medidas). */
  guiaTalle?: string;
  /** Lo que trae adentro, dicho corto (ej. "+ rollito"). Se ve como etiqueta chiquita sobre el círculo de la pieza en combos, ficha y kit. */
  incluyeExtra?: string;
  /** Foto chiquita de lo que trae adentro (ej. el rollito de bolsitas), va dentro de la etiqueta de incluyeExtra. */
  incluyeExtraFoto?: string;
  /** Cartelito arriba de la foto, ej. "Más vendido". Vacío → no aparece. */
  etiqueta?: string;
  /**
   * Solo combos: foto de cada pieza en la galería que se desliza. Clave "pieza" o "pieza:Color"
   * (ej. "gorra:Beige"). Sin cargar → usa la foto de la pieza suelta.
   */
  fotosPiezas?: Record<string, string>;
  /**
   * Solo combos con piezas de color (Combo Sol): una foto por combinación, con clave "Océano + Granate"
   * (color de cada pieza, en el orden de `incluye`). Se usa en el carrito, el checkout y la ficha.
   */
  fotosColores?: Record<string, string>;
  /**
   * Solo combos de chapitas (Combo Manada): cuántas chapitas trae. Al agregarlo se graba una por una y entran
   * al carrito como chapitas sueltas, así el 3x2 de `ofertaChapita.tresPorDos` hace el descuento.
   */
  chapitas?: number;
}

/**
 * Pieza que se puede personalizar (todas menos el moño y la bandana) y cómo se ve la vista previa:
 * la foto del artículo con el parche elegido encima y el nombre escrito.
 * Medidas en píxeles de la foto.
 */
export interface PiezaPersonalizable {
  /** Foto real de la pieza. Sin fondo (PNG/WebP transparente) → se ve sobre lino con una sombra suave. */
  imagen: string;
  tam: { ancho: number; alto: number };
  /** Parte de la foto que se muestra (x, y, ancho, alto). Vacío → la foto entera. */
  recorte?: [number, number, number, number];
  /** true → la foto no tiene fondo. */
  sinFondo?: boolean;
  /** Cuántos píxeles de la foto es 1 cm en la pieza real (para dibujar el parche a escala). */
  pxCm: number;
  /** Dónde arranca el parche (centro, en píxeles de la foto). Después lo mueven arrastrando. */
  inicial: { x: number; y: number };
  /** Giro del parche en grados (para piezas fotografiadas en diagonal). */
  giro?: number;
  /** Lo máximo que entra en esta pieza, en cm. En las piezas con zona, además tiene que caber en la zona. */
  cm: { ancho: number; alto: number };
  /** Imagen suave de la zona donde puede ir el parche (se ve mientras lo arrastran). */
  zona?: string;
  /** Lugares fijos para elegir con un toque (estilo Away), en píxeles de la foto. Igual se puede arrastrar a mano. */
  lugares?: { id: string; nombre: string; x: number; y: number }[];
  /** Piezas largas (correa, collar): abajo de la pieza entera se ve un acercamiento del parche para moverlo fino. */
  lupa?: boolean;
}

/** Material del parche. proximamente: se muestra pero todavía no se puede elegir. */
export interface MaterialParche {
  id: string;
  nombre: string;
  /** Suma al precio por cada pieza personalizada (además de `precioExtra`). 0 = nada. */
  precioExtra: number;
  proximamente?: boolean;
}

/**
 * Forma del parche (la recorta el láser, así que puede ser cualquiera). El dibujo de cada id está en
 * `lib/formas.ts`. libre: se estira (ancho y alto por separado); si no, mantiene su proporción.
 */
export interface FormaParche {
  id: string;
  nombre: string;
  /** "silueta": sigue el contorno de su imagen (solo con imagen). "otra": la describe con sus palabras. */
  especial?: "silueta" | "otra";
}

/** Color de la cuerina. grabado: cómo se ve lo quemado por el láser; borde: el canto cortado (también se quema). */
export interface ColorParche {
  id: string;
  nombre: string;
  color: string;
  grabado: string;
  borde: string;
  /** Cuánto manchado/envejecido tiene la cuerina (0 = parejo, 1 = muy veteado). El grano va siempre. */
  veteado?: number;
  /** false → se ve apagado con "Agotado" y no se puede elegir. */
  disponible?: boolean;
}

/** Letra para el grabado. La fuente en sí se carga en `lib/fuentes.ts` (mismo id). */
export interface FuenteGrabado {
  id: string;
  nombre: string;
  /** true → se graba en mayúsculas (letras que solo quedan bien así). */
  mayusculas?: boolean;
  /** true → "Tu letra": el cliente escribe el nombre con el dedo y se graba eso. */
  propia?: boolean;
}

/** Precio según el tamaño: el primer tramo cuyo `hastaCm2` alcanza el área del parche (ancho × alto). */
export interface TramoTamano {
  nombre: string;
  hastaCm2: number;
  /** Suma al precio por cada pieza personalizada. */
  precioExtra: number;
}

/** Todo lo que lleva talle (arnés, collar, kit y combos) viene solo en S y M. */
const TALLES = ["S", "M"];
const TALLES_ARNES = TALLES;
/** Talles que se muestran apagados ("agotado"): se ven pero no se pueden tocar. */
const TALLES_AGOTADOS = ["L"];

// -----------------------------------------------------------------------------
// Textos generales
// -----------------------------------------------------------------------------
export const sitio = {
  /** Vacío = no se muestra la barra. */
  barraSuperior: "",
  /**
   * Cuenta regresiva en la portada, debajo de las estrellas (2026-12-16: se toman pedidos hasta el sábado 19 de
   * diciembre a las 23:59; antes a las 14 h). Se esconde sola cuando llega `hasta`. activa: false → no se muestra.
   */
  cuentaRegresiva: {
    activa: true,
    hasta: "2026-12-19T23:59:00-03:00",
    /** Frase corta arriba de los números (Santino: "algo más simple"). aviso: línea de abajo, vacía = no va. */
    titulo: "Pedidos hasta el 19 a las 23:59",
    aviso: "",
  },
  /**
   * Principio de la página: la frase grande arriba sobre el crema y abajo la foto con el botón.
   * Las fotos van cambiando solas con un fundido. link: a qué parte de la página lleva el botón.
   */
  hero: {
    /** El título va en dos partes: la primera palabra grande y el cierre más chico, en marrón. */
    titulo: "Sacalo",
    cierre: "como se merece",
    bajada: "Accesorios para mascotas, pensados para salir juntos.",
    boton: "Ver el kit",
    link: "#kit",
    /** Estrellas debajo del botón (0 = no se muestran), al lado va "+150 clientes satisfechos" (sale de `clientes`). */
    estrellas: 4.5, // acepta medias (4.5 → cuatro llenas y una a la mitad)
    fotos: ["/productos/hero/gato.jpg", "/productos/hero/gorra.jpg", "/productos/hero/salchicha.jpg"],
  },
  kit: {
    bajada: "",
    boton: "Comprar el kit",
    /** Precio de las piezas sueltas (se calcula solo, tachado) y cuánto se ahorra con el kit. */
    porSeparado: "Por separado",
    ahorro: "Ahorrás",
  },
  /** Redes que se muestran en el footer. Vacío → no se muestra. */
  redes: {
    /** Usuarios de Instagram, sin @. El de Pets es el que atiende los mensajes: es el que va en los mails. */
    instagram: "sanzo_pets",
    instagramMadre: "sanzo_arg",
    instagramGrabados: "sanzo_grabados",
    facebook: "https://www.facebook.com/1305322009339079", // página "Sanzo | Caba", la misma de los anuncios
    tiktok: "https://www.tiktok.com/@sanzo_pets",
    x: "https://x.com/sanzo_pets",
    /** Número de WhatsApp con código de área, sin 0 ni 15 (ej. "11 5969 4816"). */
    whatsapp: "11 5969 4816",
  },
  email: "", // mail de contacto que se muestra en el footer
  /**
   * Botón flotante de WhatsApp. numero: con código de país, sin + ni espacios (ej. "5491122334455").
   * Vacío → el botón no aparece.
   */
  whatsapp: {
    numero: "5491159694816",
    titulo: "¿Dudas?",
    texto: "Escribinos y te respondemos por WhatsApp.",
    mensaje: "Hola sanzo! Tengo una consulta",
    rapidas: ["¿Qué talle le va a mi perro?", "¿Cuánto tarda el envío?", "¿Cómo va mi pedido?"],
  },
};

// -----------------------------------------------------------------------------
// Contador de escasez del kit: "Quedan X de 50 kits".
// Poné `restantes: null` para ocultarlo.
// -----------------------------------------------------------------------------
export const contadorKits: { restantes: number | null; total: number } = {
  restantes: null,
  total: 50,
};

// -----------------------------------------------------------------------------
// Personalización: parche de cuerina recortado y grabado con láser, pegado a la pieza.
// Forma, color, medida, letra y grabado (nombre o imagen propia) a elección.
// En kits y combos el mismo parche va en todas sus piezas (menos el moño y la bandana).
// Precio por pieza personalizada = precioExtra + material + tramo de tamaño + imagen propia.
// Renzo (2026-11-01): $5.000 fijo por pieza; tramos e imagen en 0.
// -----------------------------------------------------------------------------
export const personalizacion: {
  boton: string;
  /** En el kit va como link debajo de "Comprar": pregunta + acción subrayada. */
  link: { pregunta: string; accion: string };
  titulo: string;
  bajada: string;
  precioExtra: number;
  /** Lo que suma por pieza si sube su propia imagen. 0 = nada. */
  precioImagen: number;
  /** Texto debajo de la imagen subida. */
  avisoImagen: string;
  /** Si la imagen no se pudo subir (sin internet, Hub sin configurar): cómo nos la manda. */
  avisoImagenSinSubir: string;
  /** Mensaje de WhatsApp cuando piden ayuda con el diseño u otra forma. */
  mensajeAyuda: string;
  /** Ejemplos que se muestran en "Tu imagen" para que se animen. */
  /** Debajo de "Subir imagen": la vista es orientativa (Santino, 2026-10-30). */
  ilustrativo: string;
  ideasImagen: string[];
  maxNombre: number;
  formas: FormaParche[];
  colores: ColorParche[];
  fuentes: FuenteGrabado[];
  materiales: MaterialParche[];
  /** Medida libre en cm: mínimo, de a cuánto se mueve y con cuál arranca. El máximo sale de cada pieza (`piezas[x].cm`). */
  medidas: { minCm: number; pasoCm: number; inicial: { ancho: number; alto: number } };
  tamanos: TramoTamano[];
  piezas: Record<string, PiezaPersonalizable>;
} = {
  boton: "Personalizar",
  link: { pregunta: "¿Con su nombre?", accion: "Personalizalo" },
  titulo: "Hacelo suyo",
  bajada: "Diseñá su parche: forma, color, medida y lo que quieras grabar.",
  /** Lo que suma personalizar CADA pieza (un kit con 4 piezas personalizables suma 4 veces). */
  precioExtra: 5000,
  /** Por grabar su propia imagen, por pieza. 0 = nada. */
  precioImagen: 0,
  avisoImagen: "La grabamos con tu imagen original, en alta calidad.",
  mensajeAyuda: "Hola sanzo! Quiero personalizar un parche y necesito ayuda con el diseño",
  ilustrativo: "Es a modo ilustrativo, para que veas cómo se previsualiza. El grabado real puede variar y quedar todavía mejor.",
  ideasImagen: ["Una foto tuya con tu perro", "Su carita", "El escudo de tu club", "Su huellita", "Un dibujo de tus hijos", "Tu logo"],
  avisoImagenSinSubir: "No pudimos subir la imagen. Podés seguir igual: después del pedido mandala por WhatsApp con tu número de pedido.",
  /** Máximo de letras del nombre. */
  maxNombre: 14,
  /** Formas, en el orden en que se muestran (el dibujo de cada una está en lib/formas.ts). */
  formas: [
    { id: "rectangulo", nombre: "Rectángulo" },
    { id: "redondeado", nombre: "Redondeado" },
    { id: "capsula", nombre: "Cápsula" },
    { id: "ovalo", nombre: "Óvalo" },
    { id: "circulo", nombre: "Círculo" },
    { id: "hueso", nombre: "Hueso" },
    { id: "corazon", nombre: "Corazón" },
    { id: "escudo", nombre: "Escudo" },
    { id: "banderin", nombre: "Banderín" },
    { id: "huella", nombre: "Huellita" },
    { id: "estrella", nombre: "Estrella" },
    { id: "silueta", nombre: "Su silueta", especial: "silueta" },
    { id: "otra", nombre: "Otra", especial: "otra" },
  ],
  /**
   * Colores de cuerina. `grabado` y `borde` son aproximados: ajustarlos con fotos de muestras reales.
   * El primero disponible queda elegido de entrada. Hoy solo hay negro y natural (Santi, 2026-10-29).
   */
  colores: [
    { id: "negro", nombre: "Negro", color: "#2a2726", grabado: "#0c0b0a", borde: "#121010", veteado: 0.15 },
    { id: "blanco", nombre: "Natural", color: "#ece4d6", grabado: "#5a3a24", borde: "#8a6a50", veteado: 0.12 },
    { id: "tabaco", nombre: "Tabaco envejecido", color: "#8f5535", grabado: "#2b170c", borde: "#3a2213", veteado: 0.9, disponible: false },
    { id: "chocolate", nombre: "Marrón chocolate", color: "#5b3a26", grabado: "#24140a", borde: "#2e1b10", veteado: 0.35, disponible: false },
    { id: "camel", nombre: "Camel", color: "#c08a55", grabado: "#4a2a14", borde: "#6e4423", veteado: 0.4, disponible: false },
  ],
  /** Letras para el grabado (se cargan en lib/fuentes.ts). La primera queda elegida de entrada. */
  fuentes: [
    { id: "jost", nombre: "Moderna", mayusculas: true },
    { id: "playfair", nombre: "Clásica" },
    { id: "cinzel", nombre: "Romana", mayusculas: true },
    { id: "bebas", nombre: "Firme", mayusculas: true },
    { id: "fredoka", nombre: "Redonda" },
    { id: "courier", nombre: "Máquina" },
    { id: "greatvibes", nombre: "Cursiva" },
    { id: "pacifico", nombre: "Divertida" },
    { id: "caveat", nombre: "A mano" },
    { id: "propia", nombre: "Tu letra", propia: true },
  ],
  /** Materiales del parche, en orden. El primero disponible queda elegido de entrada. */
  materiales: [
    { id: "cuerina", nombre: "Cuerina", precioExtra: 0 },
    { id: "bordado", nombre: "Bordado", precioExtra: 0, proximamente: true },
  ],
  medidas: { minCm: 2, pasoCm: 0.5, inicial: { ancho: 6, alto: 3 } },
  /** Tramos de precio por tamaño (área = ancho × alto en cm²), del más chico al más grande. PROVISORIOS. */
  tamanos: [
    { nombre: "Chico", hastaCm2: 10, precioExtra: 0 },
    { nombre: "Mediano", hastaCm2: 20, precioExtra: 0 },
    { nombre: "Grande", hastaCm2: Infinity, precioExtra: 0 },
  ],
  /**
   * Vista previa de cada pieza: la foto real sin fondo (public/productos/personalizar/). El parche se mueve
   * arrastrando, solo dentro de la zona de cada pieza (`personalizar/zonas.json`: la tela, sin ribete, logo
   * ni herrajes; se arma con el script de la sesión 2026-10-24). PROVISORIO: `pxCm` y `cm` estimados, medir
   * las piezas reales.
   */
  piezas: {
    // Fotos de estudio HD (ChatGPT de Sanzo, a partir de las fotos reales de Santi) con el parche real pegado,
    // sin fondo. Zonas = todo lo marrón de frente. Lugares fijos: se eligen con un toque (estilo Away).
    // pxCm medido con el ancho real de cada tira (correa 2 cm, collar 2,5 cm) y la etiqueta del arnés. PROVISORIO: confirmar con medidas.
    arnes: {
      imagen: "/productos/personalizar/arnes.webp", zona: "/productos/personalizar/arnes-zona.webp", tam: { ancho: 1222, alto: 1204 }, sinFondo: true,
      pxCm: 42, inicial: { x: 605, y: 400 }, cm: { ancho: 10, alto: 7 },
      lugares: [{ id: "pecho", nombre: "Bajo el logo", x: 605, y: 400 }, { id: "abajo", nombre: "Abajo", x: 608, y: 915 }],
    },
    correa: {
      imagen: "/productos/personalizar/correa.webp", zona: "/productos/personalizar/correa-zona.webp", tam: { ancho: 1564, alto: 380 }, sinFondo: true, lupa: true,
      pxCm: 25, inicial: { x: 860, y: 113 }, cm: { ancho: 6, alto: 1.7 },
      lugares: [
        { id: "manija", nombre: "Cerca de la manija", x: 860, y: 113 },
        { id: "medio", nombre: "Al medio", x: 500, y: 294 },
        { id: "mosqueton", nombre: "Cerca del mosquetón", x: 990, y: 294 },
      ],
    },
    collar: {
      imagen: "/productos/personalizar/collar.webp", zona: "/productos/personalizar/collar-zona.webp", tam: { ancho: 1566, alto: 205 }, sinFondo: true, lupa: true,
      pxCm: 46, inicial: { x: 660, y: 117 }, cm: { ancho: 8, alto: 2.2 },
      lugares: [{ id: "logo", nombre: "Junto al logo", x: 660, y: 117 }, { id: "hebilla", nombre: "Antes de la hebilla", x: 930, y: 117 }],
    },
    // Bandana: sin personalizar (Renzo, 2026-11-01). Para volver a ofrecerla, la vista era:
    // imagen "/productos/personalizar/bandana.webp", zona "bandana-zona.webp", tam 1616×1104, pxCm 27,
    // inicial { x: 808, y: 470 }, cm 10×8, lugares Centro (808, 470) y Arriba (808, 320).
    "poo-bag": {
      // Acostado, con el cierre arriba (como lo pidió Santi).
      imagen: "/productos/personalizar/poo-bag.webp", zona: "/productos/personalizar/poo-bag-zona.webp", tam: { ancho: 1531, alto: 881 }, sinFondo: true,
      pxCm: 80, inicial: { x: 560, y: 590 }, cm: { ancho: 7, alto: 4.5 },
      lugares: [
        { id: "centro", nombre: "Centro", x: 560, y: 590 },
        { id: "izquierda", nombre: "Izquierda", x: 330, y: 590 },
        { id: "derecha", nombre: "Derecha", x: 790, y: 590 },
      ],
    },
    gorra: { imagen: "/productos/solo/gorra/1.jpg", tam: { ancho: 1080, alto: 1350 }, recorte: [240, 280, 680, 680], pxCm: 32, inicial: { x: 560, y: 560 }, giro: -12, cm: { ancho: 6, alto: 4 } },
    piluso: { imagen: "/productos/solo/piluso/1.jpg", tam: { ancho: 1080, alto: 1350 }, recorte: [260, 400, 560, 560], pxCm: 28, inicial: { x: 540, y: 845 }, cm: { ancho: 6, alto: 4 } },
  },
};

// -----------------------------------------------------------------------------
// Guía de talles (modal). Completá las medidas; vacío se muestra como "—".
// -----------------------------------------------------------------------------
export const guiaTalles = {
  nota: "Medí a tu perro con una cinta métrica blanda: el cuello en la base, donde iría el collar, y el pecho en la parte más ancha, justo detrás de las patas delanteras. Si queda en la zona donde entran los dos talles, elegí el M así tiene margen para ajustar.",
  // Medidas del arnés (el talle del kit y de los combos con arnés es el del arnés).
  filas: [
    { talle: "S", pecho: "41 a 54 cm", cuello: "35 a 44 cm", rango: { pecho: [41, 54], cuello: [35, 44] } },
    { talle: "M", pecho: "46 a 61 cm", cuello: "39 a 51 cm", rango: { pecho: [46, 61], cuello: [39, 51] } },
  ],
  /**
   * "¿Qué talle le va?" (nota "Upgrade WEB" de Santino, 2026-11-28): razas comunes y el talle de arnés que
   * suele entrarles, para no tener que medir a cada uno. Sale del contorno de pecho típico de cada raza
   * comparado con los rangos de arriba (S 41–54, M 46–61). Orientativo: cada perro es distinto.
   */
  /** Apartado "Encontrá su talle" de /mascotas (Santi, 2026-12-22): con las medidas dice el talle. */
  buscador: {
    previa: "Talles",
    titulo: "Encontrá su talle",
    bajada: "Poné las medidas de tu perro o buscá una raza parecida. El talle vale para el arnés, el kit y los combos con arnés.",
    pecho: "Contorno de pecho",
    pechoAyuda: "La parte más ancha, justo detrás de las patas de adelante.",
    cuello: "Contorno de cuello",
    cuelloAyuda: "En la base, donde iría el collar.",
    entreDos: "Entra en los dos: con el M tiene margen para ajustar.",
    justo: "Le queda bien con esas medidas.",
    distinto: "El pecho y el cuello le dan talles distintos. Escribinos y lo vemos juntos.",
    fuera: "Con esas medidas todavía no tenemos talle.",
    collar: "Collar: S de 28 a 44 cm aprox., M de 33 a 51 cm.",
    gorra: "Gorra: S 16 cm, M 18 cm de ancho.",
    piluso: "Piluso: S 21 cm, M 23 cm de ancho.",
    boton: "Ver el kit",
  },
  porRaza: {
    titulo: "¿Qué talle le va?",
    bajada: "Buscá su raza o la más parecida en tamaño.",
    grupos: [
      { talle: "S", texto: "Chiquitos", razas: ["Shih tzu", "Schnauzer mini", "Jack Russell", "Salchicha", "Caniche mini", "Westie"] },
      { talle: "M", texto: "Medianos", razas: ["Bulldog francés", "Beagle", "Cocker", "Pug", "Caniche mediano", "Mestizo mediano"] },
    ],
    /** Razas que quedan justo entre los dos talles (van en M, para tener margen). */
    entreDos: "Pug y caniche mediano están entre los dos: con el M tienen margen para ajustar.",
    /** Fuera de rango (hoy no hay talle L ni XS). */
    fuera: "Muy chiquitos (chihuahua, yorki, caniche toy) o grandes (labrador, golden) todavía no tienen talle.",
    aviso: "Es orientativo: si tu perro es grandote o chiquito para su raza, medile el pecho.",
  },
};

// -----------------------------------------------------------------------------
// Kit completo (el protagonista)
// -----------------------------------------------------------------------------
export const kit: Producto = {
  id: "kit-completo",
  nombre: "Kit Completo",
  tipo: "kit",
  descripcion: "Arnés, correa, collar, moño, bandana y porta bolsitas. Todo lo que necesita para salir. Combinado.",
  incluye: ["arnes", "correa", "collar", "mono", "bandana", "poo-bag"],
  precio: 59999,
  imagenes: ["/productos/kit/1-v2.jpg","/productos/kit/arnes-correa.jpg", "/productos/kit/mono-bandana.jpg", "/productos/kit/porta-collar.jpg"],
  video: "/productos/videos/kit.mp4",
  envioGratis: false,
  linkPago: "",
  disponible: true,
  opcion: { nombre: "Talle", valores: TALLES_ARNES, agotados: TALLES_AGOTADOS },
  // Sin "Más vendido" (Renzo, 2026-11-27).
};

/**
 * Descuento por cantidad (Renzo, 2026-11-30): llevando 3 Kits Completos, los 3 salen $170.000 POR TRANSFERENCIA.
 * Por Mercado Pago salen eso más el 3% que descuenta la transferencia ($175.258), así con transferencia quedan $170.000 justos, no menos.
 * No es un combo: el descuento se aplica solo en el carrito apenas hay 3 kits (6 kits = 2 veces).
 * La personalización se cobra aparte, igual que siempre. Lo calcula lib/carrito.ts.
 */
export const promoKits = {
  /** false → no se aplica. */
  activa: true,
  cantidad: 3,
  /** Lo que salen los `cantidad` kits juntos pagando con transferencia. */
  precio: 170000,
  /** Línea del descuento en el carrito, el checkout y el mail. */
  texto: "Descuento 3 Kits Completos",
};

// -----------------------------------------------------------------------------
// Combos — REGLA: precio del combo = suma de los precios "base" de sus piezas (los del Hub).
// Los sueltos se venden más caros (Hub +25%) para que convenga llevar combo.
// -----------------------------------------------------------------------------
export const combos: Producto[] = [
  {
    id: "combo-estilo",
    nombre: "Combo Estilo",
    tipo: "combo",
    descripcion: "Para que salga con onda. Y se note.",
    incluye: ["collar", "mono", "bandana"],
    precio: 24499,
    imagenes: ["/productos/combo-estilo/articulo-2.jpg", "/productos/combo-estilo/banco.jpg", "/productos/combo-estilo/playa.jpg"],
    video: "/productos/videos/estilo.mp4",
    envioGratis: false,
    linkPago: "",
    disponible: true,
    opcion: { nombre: "Talle", valores: TALLES, agotados: TALLES_AGOTADOS },
  },
  {
    id: "combo-aventura",
    nombre: "Combo Aventura",
    tipo: "combo",
    descripcion: "Arnés, correa y poo bag: todo para salir a cualquier lado.",
    incluye: ["arnes", "correa", "poo-bag"],
    precio: 34999,
    imagenes: ["/productos/combo-aventura/articulo-2.jpg", "/productos/combo-aventura/pasto.jpg"],
    video: "/productos/videos/aventura.mp4",
    envioGratis: false,
    linkPago: "",
    disponible: true,
    opcion: { nombre: "Talle", valores: TALLES_ARNES, agotados: TALLES_AGOTADOS },
  },
  {
    id: "combo-paseo",
    nombre: "Combo Paseo",
    tipo: "combo",
    descripcion: "Lo justo para el paseo de todos los días.",
    incluye: ["correa", "collar", "poo-bag"],
    precio: 26999,
    imagenes: ["/productos/combo-paseo/articulo.jpg", "/productos/combo-paseo/vereda.jpg", "/productos/combo-paseo/mate.jpg", "/productos/combo-paseo/empedrado.jpg"],
    envioGratis: false,
    linkPago: "",
    disponible: true,
    opcion: { nombre: "Talle", valores: TALLES, agotados: TALLES_AGOTADOS },
  },
  {
    // Collar (base 8.500) + chapita (6.000, lo que sale sumada a una compra) → 14.499.
    // Al agregarlo se abre la personalización de la chapita; el grabado va en la opción: "M · Corazón · Coco".
    id: "combo-identidad",
    nombre: "Combo Identidad",
    tipo: "combo",
    descripcion: "Su collar y su chapita grabada. Para que siempre vuelva a casa.",
    incluye: ["collar", "chapita"],
    precio: 14499,
    imagenes: ["/productos/combo-identidad/1-v3.jpg"],
    video: "/productos/videos/identidad.mp4",
    envioGratis: false,
    linkPago: "",
    disponible: true,
    // Mismos talles que el collar.
    opcion: { nombre: "Talle", valores: TALLES, agotados: TALLES_AGOTADOS },
  },
  {
    // 3 chapitas sueltas (8.000 c/u) con el 3x2 → 16.000. No entra al carrito como combo: se agregan las 3 chapitas.
    id: "combo-manada",
    nombre: "Combo Manada",
    tipo: "combo",
    descripcion: "Tres chapitas grabadas y pagás dos. Iguales o todas distintas.",
    incluye: ["chapita", "chapita", "chapita"],
    precio: 16000,
    chapitas: 3,
    // Fotos hechas con el ChatGPT de Sanzo a partir de las chapitas reales, sobre el fondo sábana.
    // collares-lila.jpg sacada mientras tanto (Renzo, 2026-12-18): van a entrar la del ad de Meta (la que más vendió) y la de antes.
    imagenes: ["/productos/chapitas/tres-linea-sabana-4.jpg"],
    envioGratis: false,
    linkPago: "",
    disponible: true,
    etiqueta: "3x2",
  },
  {
    id: "combo-sol",
    nombre: "Combo Sol",
    tipo: "combo",
    descripcion: "Gorra y piluso, para cada día de sol.",
    incluye: ["gorra", "piluso"],
    precio: 21999,
    imagenes: ["/productos/combo-sol/pana-cuatro.jpg", "/productos/solo/gorra/1.jpg", "/productos/solo/piluso/1.jpg", "/productos/solo/gorra/2.jpg", "/productos/solo/piluso/2.jpg"],
    video: "/productos/videos/sol.mp4",
    // Gorra y piluso juntos en cada combinación de colores (Nano Banana a partir de pana-cuatro.jpg), para el carrito.
    fotosColores: {
      "Océano + Granate": "/productos/combo-sol/oceano-granate.jpg",
      "Océano + Jade": "/productos/combo-sol/oceano-jade.jpg",
      "Beige + Granate": "/productos/combo-sol/beige-granate.jpg",
      "Beige + Jade": "/productos/combo-sol/beige-jade.jpg",
    },
    envioGratis: false,
    linkPago: "",
    disponible: true,
    // Un talle para las dos piezas; el color de la gorra y el del piluso se eligen aparte (salen de cada pieza).
    opcion: { nombre: "Talle", valores: TALLES, agotados: TALLES_AGOTADOS },
  },
];

// -----------------------------------------------------------------------------
// Productos individuales (fotos: SOLO el producto, sin perros)
// -----------------------------------------------------------------------------
export const individuales: Producto[] = [
  {
    id: "arnes",
    miniatura: "/productos/solo/arnes/1.jpg",
    circulo: "/productos/piezas/arnes-circulo.jpg",
    nombre: "Arnés",
    tipo: "individual",
    descripcion: "Terracota, liviano y a su medida.",
    incluye: [],
    precio: 18999,
    imagenes: ["/productos/solo/arnes/1.jpg", "/productos/solo/arnes/atras.jpg"],
    medidas: [
      { talle: "S", texto: "Cuello 35 a 44 cm · Pecho 41 a 54 cm · Tira de 2 cm · Regulable" },
      { talle: "M", texto: "Cuello 39 a 51 cm · Pecho 46 a 61 cm · Tira de 2 cm · Regulable" },
    ],
    guiaTalle:
      "Medí a tu perro con una cinta métrica blanda: el cuello en la base, donde iría el collar, y el pecho en la parte más ancha, justo detrás de las patas delanteras. Si queda en la zona donde entran los dos talles, elegí el M así tiene margen para ajustar.",
    envioGratis: false,
    linkPago: "",
    disponible: true,
    opcion: { nombre: "Talle", valores: TALLES_ARNES, agotados: TALLES_AGOTADOS },
  },
  {
    id: "correa",
    miniatura: "/productos/solo/correa/1.jpg",
    circulo: "/productos/piezas/correa-circulo.jpg",
    nombre: "Correa",
    tipo: "individual",
    descripcion: "La que combina con todo lo demás.",
    incluye: [],
    precio: 12499,
    imagenes: ["/productos/solo/correa/1.jpg", "/productos/solo/correa/atras.jpg"],
    medidas: [{ texto: "Largo 152 cm · Ancho 2 cm" }],
    envioGratis: false,
    linkPago: "",
    disponible: true,
  },
  {
    id: "collar",
    miniatura: "/productos/solo/collar/1.jpg",
    circulo: "/productos/piezas/collar-circulo.jpg",
    nombre: "Collar",
    tipo: "individual",
    descripcion: "Simple, prolijo, a su medida.",
    incluye: [],
    precio: 10499,
    imagenes: ["/productos/solo/collar/1.jpg", "/productos/solo/collar/atras.jpg"],
    medidas: [
      { talle: "S", texto: "Regula de 28 a 44 cm aprox. · Ancho 2 cm" },
      { talle: "M", texto: "Regula de 33 a 51 cm · Ancho 2 cm" },
    ],
    envioGratis: false,
    linkPago: "",
    disponible: true,
    // Collar S disponible otra vez (Santi, 2026-12-23). Su medida es estimada (tope del cuello del arnés S, 44 cm, y el margen que regula el M): cambiarla cuando lo midan.
    opcion: { nombre: "Talle", valores: TALLES, agotados: TALLES_AGOTADOS },
  },
  {
    id: "mono",
    miniatura: "/productos/solo/mono/1.jpg",
    circulo: "/productos/piezas/mono-circulo.jpg",
    nombre: "Moño",
    tipo: "individual",
    descripcion: "El detalle que le cambia la cara al paseo.",
    incluye: [],
    precio: 9499,
    imagenes: ["/productos/solo/mono/1.jpg", "/productos/solo/mono/atras.jpg"],
    medidas: [{ texto: "6 x 9 cm" }],
    envioGratis: false,
    linkPago: "",
    disponible: true,
  },
  {
    id: "bandana",
    miniatura: "/productos/solo/bandana/1.jpg",
    circulo: "/productos/piezas/bandana-circulo.jpg",
    nombre: "Bandana",
    tipo: "individual",
    descripcion: "Al cuello, sobre el pecho. Como tiene que ir.",
    incluye: [],
    precio: 10499,
    imagenes: ["/productos/solo/bandana/1.jpg", "/productos/solo/bandana/atras.jpg"],
    medidas: [{ texto: "49,5 cm de base · 34 cm por lado" }],
    envioGratis: false,
    linkPago: "",
    disponible: true,
  },
  {
    id: "poo-bag",
    miniatura: "/productos/solo/poo-bag/1.jpg",
    circulo: "/productos/piezas/poo-bag-circulo.jpg",
    nombre: "Poo bag",
    tipo: "individual",
    descripcion: "Porta bolsitas con un rollito adentro. Siempre a mano, en la correa.",
    incluyeExtra: "+ rollito",
    incluye: [],
    precio: 10499,
    imagenes: ["/productos/solo/poo-bag/1.jpg", "/productos/solo/poo-bag/atras.jpg"],
    medidas: [{ texto: "8 x 5 x 5 cm" }],
    envioGratis: false,
    linkPago: "",
    disponible: true,
  },
  {
    id: "gorra",
    circulo: "/productos/piezas-fondo/gorra-circ.jpg",
    nombre: "Gorra",
    tipo: "individual",
    descripcion: "Para vos. Que combine con el paseo.",
    incluye: [],
    precio: 11999,
    imagenes: ["/productos/solo/gorra/1.jpg", "/productos/solo/gorra/2.jpg", "/productos/solo/gorra/atras.jpg", "/productos/solo/gorra/atras-oceano.jpg"],
    medidas: [
      { talle: "S", texto: "Ancho 16 cm" },
      { talle: "M", texto: "Ancho 18 cm" },
    ],
    opcionTalle: { valores: TALLES, agotados: TALLES_AGOTADOS },
    envioGratis: false,
    linkPago: "",
    disponible: true,
    opcion: {
      nombre: "Color",
      valores: ["Beige", "Océano"],
      colores: { Beige: "#C9AE8B", Océano: "#A8C3DB" },
      fotos: { Beige: 0, Océano: 1 },
      galeria: { Beige: [0, 2], Océano: [1, 3] },
    },
  },
  {
    id: "piluso",
    circulo: "/productos/piezas-fondo/piluso-circ.jpg",
    nombre: "Piluso",
    tipo: "individual",
    descripcion: "Para el sol de la plaza.",
    incluye: [],
    precio: 11999,
    imagenes: ["/productos/solo/piluso/1.jpg", "/productos/solo/piluso/2.jpg", "/productos/solo/piluso/atras.jpg", "/productos/solo/piluso/atras-jade.jpg"],
    medidas: [
      { talle: "S", texto: "Ancho 21 cm" },
      { talle: "M", texto: "Ancho 23 cm" },
    ],
    opcionTalle: { valores: TALLES, agotados: TALLES_AGOTADOS },
    envioGratis: false,
    linkPago: "",
    disponible: true,
    opcion: {
      nombre: "Color",
      valores: ["Granate", "Jade"],
      colores: { Granate: "#7B2331", Jade: "#8FBDB2" },
      fotos: { Granate: 0, Jade: 1 },
      galeria: { Granate: [0, 2], Jade: [1, 3] },
    },
  },
];

// -----------------------------------------------------------------------------
// Combos armados en el carrito: si llevás sueltas las piezas de un combo (o del kit),
// el carrito te sugiere las que faltan y, cuando están todas, arma el combo y descuenta
// lo que ahorrás. Sale solo de `combos`, `kit` y los precios sueltos (lib/promos.ts).
// Acá solo los textos.
// -----------------------------------------------------------------------------
export const carritoCombos = {
  /** Sugerencia: "Armá el Combo Paseo". */
  arma: "Armá el",
  /** Pasar de un combo a uno más grande: "Pasá tu Combo Aventura al Kit completo". */
  pasa: "Pasá tu",
  pasan: "Pasá tus combos",
  al: "al",
  /** "Te falta collar" / "Te faltan collar y poo bag". */
  falta: "Te falta",
  faltan: "Te faltan",
  ahorras: "Ahorrás",
  sumar: "Sumar",
  /** Combo completo: "Armaste el Combo Paseo". */
  armaste: "Armaste el",
};

// -----------------------------------------------------------------------------
// Reseñas y videos de clientes. SOLO reales (nada inventado).
// Lista vacía → la sección no aparece. video/foto: rutas en /public, opcionales.
// -----------------------------------------------------------------------------
export const resenas: { nombre: string; perro?: string; texto: string; video?: string; foto?: string }[] = [];

// -----------------------------------------------------------------------------
// Reseñas de Google Maps (debajo de los combos). Se actualizan solas cada 6 h con la API de
// Google Places (GOOGLE_PLACES_API_KEY en Vercel). Google da como mucho 5 reseñas por consulta;
// el promedio y la cantidad sí son los totales. Sin la clave (o si Google falla) se muestra
// `respaldo`, una copia de las reseñas reales tomada a mano de la ficha.
// -----------------------------------------------------------------------------
export const resenasGoogle = {
  /** Ficha "Sanzo" (Av. Scalabrini Ortiz 2083). Vacío → la sección no aparece. */
  placeId: "ChIJ3d9axEC1vJURloVpbCPyDHs",
  eyebrow: "Reseñas en Google",
  titulo: "Lo que dicen",
  verTodas: "Ver todas en Google",
  dejarResena: "Dejá tu reseña",
  /** Reseñas que no se muestran en la web (por nombre de autor, tal cual figura en Google). Ej: las de los dueños. */
  ocultarAutores: ["SantyMiani"],
  /**
   * Copia de las reseñas de Google (13 dic 2026), de la más nueva a la más vieja. Se usa mientras no haya
   * GOOGLE_PLACES_API_KEY. Para actualizar: copiar las nuevas de la ficha y sumarlas arriba con su fecha
   * (AAAA-MM-DD, aproximada si Google dice "hace una semana"). El "hace X" se calcula solo.
   * `producto`: SOLO si la reseña lo nombra (id del producto). Es lo que se ve como valoración en su tarjeta y su ficha.
   */
  respaldo: {
    promedio: 5,
    cantidad: 20,
    resenas: [
      { autor: "Tobi Liberto", producto: "kit-completo", foto: "https://lh3.googleusercontent.com/a-/ALV-UjUEFB_vIGQA5Z6GxwgKs3dfYKaqdSqoWGf2TBZD0J_BmXtFKvAp=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Compre el kit y la verdad lo recomiendo mucho para sus hijitos perrunos, es de muy buena calidad y muy original!!" },
      { autor: "Matias Romero", foto: "https://lh3.googleusercontent.com/a-/ALV-UjXC2BXV1GPLpA7x8NVz44xYroWlvxb-olVbOyf8pavNO_ms20hfnw=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Muchas gracias por la buena atención, y muy buena la calidad de los productos" },
      { autor: "Zoel zz", foto: "https://lh3.googleusercontent.com/a-/ALV-UjWZK3V427I1jeeLdlp7rL-tJO3IjYfiCPwfgIWLoFF0Qu4UBGqIMA=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Muy buena calidad y atención, los precios adecuados." },
      { autor: "franco Paiva", foto: "https://lh3.googleusercontent.com/a/ACg8ocLWsgFtAvLWVeYj8uYoUqecbkzuTZ5RXcUn7LwbV5DzYaAZ_5E2=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Gracias Renzo y Santino, buena atención y servicio. Recomendable" },
      { autor: "Ronsar Bianco", producto: "chapita", foto: "https://lh3.googleusercontent.com/a-/ALV-UjWgCU6bdyhFbu77DApoaQR5_KKCYEBEV931FJ6SdEuvezg2IdYA=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Gracias x las medallistas con los nombres de mis caniches, hermosas" },
      { autor: "Malena Maura", producto: "chapita", foto: "https://lh3.googleusercontent.com/a-/ALV-UjWz1N5IEakm1uIMPANdD341v5rgwJBXAimCEX8-58iti_et_x6QxQ=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Muy buenas las chapitas ! Todo llegó rapidísimo muchas gracias ! Súper recomendable" },
      { autor: "Andrea Zabala", producto: "chapita", foto: "https://lh3.googleusercontent.com/a-/ALV-UjXGVK1gv-IJsIej6CDwsWMGddzyCJkjsvjEaGdqV8XQJLzNF9JdFw=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Rápida entrega. Hermosas chapitas!!!" },
      { autor: "Martin", producto: "chapita", foto: "https://lh3.googleusercontent.com/a/ACg8ocKGxlKv8IkKraVxk-YX4x7o_BruYvahShWqFLqHKkU4tau8=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "La verdad, muy satisfecho con el producto, y los chicos unos genios, me equivoqué con una chapitas y la cambiaron al instante. Saben exactamente cómo tratar a los clientes, 10/10" },
      { autor: "Rita Bonas", producto: "chapita", foto: "https://lh3.googleusercontent.com/a/ACg8ocJ_ME9J99ZyKk8cLPNxq-bmn5wPe_VtgMSftsEWOAnD6XL5Ng=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Muy buenas las chapitas! Llegaron rápido! Buena atención!!" },
      { autor: "GARCÍA SCALLY Camilo", producto: "chapita", foto: "https://lh3.googleusercontent.com/a/ACg8ocJoBMOJcD9nTmAE-SxX011s7bJhMugKxYQtn6Qd3OzhB1YmPw=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Muy buenas las chapitas y super rapido las hicieron, gracias chicos" },
      { autor: "Paola Noroña", foto: "https://lh3.googleusercontent.com/a/ACg8ocLWDOwqMoruG5bUWi8sw3_ihL8O2j-NZsyQe2_gTz_Irak8=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-12", texto: "Super rapido hecho el pedido y la entrega enseguida, y buen precio, gracias" },
      { autor: "Augusto Bianco", foto: "https://lh3.googleusercontent.com/a/ACg8ocK32GjJ8XtPO7xsUuORKTNJfVsshyzpJBwsMz5cr-kcqJ3wxA=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-08", texto: "Excelente calidad de los productos, buen precio y una atención muy personalizada!" },
      { autor: "Donaruma Matias", producto: "kit-completo", foto: "https://lh3.googleusercontent.com/a/ACg8ocIMk1I0utIv1bgG_PdY797Y_7u06olS02mw9ZLP4QINH2PF7A=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-06", texto: "Compre un kit completo y me vino con una chapita personalizada hermosa. Muy buena calidad y muy atentos los chicos" },
      { autor: "SantyMiani", foto: "https://lh3.googleusercontent.com/a-/ALV-UjVoeV27lM5hBZTE4O70p2_d3spCCqlB8uTYII7UfAeYfVBNnMUr=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-06", texto: "Sorprendido totalmente con la calidad y precio del producto. No se encuentra en ninguna otra tienda de Argentina. Mi perrito lo amó ❤️" },
      { autor: "Nacho nacho", foto: "https://lh3.googleusercontent.com/a-/ALV-UjXsC3cXsnmIPN2kyWLzACl3JavoghSHgwaB6R2AzevrxiY1VHmo=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-06", texto: "Excelente producto, y muy buena onda! Súper recomendable" },
      { autor: "pedro tiscornia", producto: "collar", foto: "https://lh3.googleusercontent.com/a/ACg8ocK7BmbLeUq-zYJjHudI5INIRnU_C1YPUkiolXBpfVLu1GcO_g=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-06", texto: "Excelente producto!! Me encantó el collar le quedó de 10" },
      { autor: "Bautista Morales", foto: "https://lh3.googleusercontent.com/a-/ALV-UjUJuAlOh4l9uYKALQ56yW0SEa22ADMTnPDYF75NP1s2X8na51vq=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-06", texto: "Increíble producto, muy buena calidad y precio. Mis pequeños quedaron encantados, muchas gracias!!" },
      { autor: "nicolas flores budinek", producto: "gorra", foto: "https://lh3.googleusercontent.com/a/ACg8ocKIs1J5qEbDziJsNw9QhGQA-WpHqZ5GHJLpwXj2kthEwvQ4JYyV=w72-h72-p-rp-mo-br100", estrellas: 5, fecha: "2026-12-06", texto: "mi perrito quedo muy feliz con las gorrita de sanzo🐶" },
    ],
  },
};

/**
 * Comentarios que llegaron por WhatsApp, copiados tal cual del chat (Santi los pasa). Solo reales. `producto` = id del producto o de la pieza grabada.
 * Se ven en ese ítem, antes que los de Google. Ej: { producto: "chapita", nombre: "Sofi", texto: "Llegó hoy, le quedó hermosa!" }
 */
export const resenasWhatsapp: { producto: string; nombre: string; texto: string }[] = [];

/** Videos reales de cada producto o pieza grabada (id → rutas en /public, verticales 9:16, con su tapa .jpg del mismo nombre). Ej: chapita: ["/videos/chapita-1.mp4"]. */
export const videosReales: Record<string, string[]> = {};

// -----------------------------------------------------------------------------
// Franja de confianza (garantías, envíos, pagos).
// cuotasSinInteres: cantidad de cuotas SOLO si están activadas en Mercado Pago; null → no se muestra.
// -----------------------------------------------------------------------------
export const confianza = {
  cuotasSinInteres: null as number | null,
};

// -----------------------------------------------------------------------------
// Cinta que corre debajo del hero. Vacía → no aparece.
// -----------------------------------------------------------------------------
export const cinta: string[] = [];

// -----------------------------------------------------------------------------
// Clientes: "+150 clientes satisfechos". El número tiene que ser REAL.
// numero: null → la sección no aparece.
// -----------------------------------------------------------------------------
export const clientes = {
  numero: 150 as number | null,
  texto: "clientes satisfechos",
  /** Pedidos por producto, sacados de las ventas del búnker (al 23 dic 2026: 304 chapitas; de las demás piezas son menos de 15 cada una, por eso no van). Solo números reales. */
  pedidos: { chapita: "Más de 300 pedidas" } as Record<string, string>,
  /** Al lado del número, con un puntito que late. Vacío → no aparece. */
  sumando: "y sumando",
  bajada: "Perros que ya salen con sanzo. Mirá cómo les queda.",
  /**
   * Tira de fotos/videos que corre sola de izquierda a derecha (sin fin).
   * Videos de clientes usándolos (verticales 9:16, cortos, sin sonido): ruta en /public, ej. "/videos/clientes/lola.mp4".
   * `foto` se muestra mientras carga el video, o sola si todavía no hay video.
   * `perro`: nombre y barrio, ej. "Lola · Caballito". Opcional.
   * `esVideo`: muestra el ícono de video aunque todavía no esté cargado (lugar guardado para un video).
   */
  videos: [
    // Renzo (2026-11-01): las que eligió él (recortadas a 9:16).
    { video: "", foto: "/productos/clientes/6.jpg", perro: "" },
    { video: "", foto: "/productos/clientes/gato-bandana.jpg", perro: "" },
    { video: "", foto: "/productos/clientes/maltes-pasto.jpg", perro: "" },
    { video: "", foto: "/productos/clientes/mate-porta.jpg", perro: "" },
    { video: "", foto: "/productos/clientes/caniche-gorra.jpg", perro: "" },
    { video: "", foto: "/productos/clientes/caniche-arnes.jpg", perro: "" },
    { video: "", foto: "/productos/clientes/banco-mono.jpg", perro: "" },
    { video: "", foto: "/productos/clientes/pastor-collar.jpg", perro: "" },
    { video: "", foto: "/productos/clientes/gato-mono.jpg", perro: "" },
  ] as { video: string; foto: string; perro: string; esVideo?: boolean }[],
};

// -----------------------------------------------------------------------------
// Vista 360° del arnés: pestaña "360°" dentro de "Personalizar" (al lado de la vista de su diseño).
// Hoy: frente y espalda, se gira arrastrando con el dedo.
// Cuando estén las fotos de la vuelta completa (24-36, en orden, mismo encuadre y fondo),
// ponelas en `cuadros` y el visor pasa solo a 360° real cuadro por cuadro.
// activo: false → no aparece la pestaña.
// -----------------------------------------------------------------------------
export const vista360 = {
  activo: false, // Santi (2026-10-25): sacarlo por ahora; después va un 360° por cada ítem.
  pestana360: "360°",
  frente: "/productos/360/frente.jpg",
  espalda: "/productos/360/espalda.jpg",
  cuadros: [] as string[],
};

// -----------------------------------------------------------------------------
// Legales (Argentina). Obligatorios en tiendas online:
// - Botón de arrepentimiento (Res. 424/2020): link visible en la home → /arrepentimiento.
// - Link a Defensa de las y los Consumidores (Res. 38/2017).
// -----------------------------------------------------------------------------
export const legal = {
  arrepentimiento: {
    boton: "Botón de arrepentimiento",
    titulo: "Botón de arrepentimiento",
    texto:
      "Tenés 10 días corridos desde que recibiste tu pedido para arrepentirte de la compra, sin dar explicaciones y sin costo. Completá el formulario y te respondemos para coordinar la devolución y el reintegro.",
    listo: "Recibimos tu pedido de arrepentimiento. Guardá este código de trámite:",
  },
  defensaConsumidor: {
    texto: "Defensa de las y los Consumidores. Para reclamos ingresá acá",
    url: "https://www.argentina.gob.ar/produccion/defensadelconsumidor/formulario",
  },
};

// -----------------------------------------------------------------------------
// Preguntas frecuentes (placeholders: revisalas antes de publicar)
// -----------------------------------------------------------------------------
export const preguntas: { pregunta: string; respuesta: string }[] = [
  {
    pregunta: "¿Por qué sanzo?",
    respuesta:
      "Porque todo combina entre sí (arnés, correa, collar, moño y bandana de la misma línea), se pone en segundos y hacemos envíos a todo el país.",
  },
  {
    pregunta: "¿Cómo elijo el talle?",
    respuesta:
      "Medí el contorno de pecho y el cuello de tu perro y comparalo con la guía de talles. Si queda entre dos, escribinos y te ayudamos.",
  },
  {
    pregunta: "¿Cuánto tarda el envío?",
    respuesta:
      "Despachamos por Correo Argentino apenas se confirma el pago. Te mandamos el número de seguimiento por mail para que lo sigas (si no lo ves, fijate en spam).",
  },
  {
    pregunta: "¿Cómo pago?",
    respuesta:
      retiro.activo
      ? "Con Mercado Pago (tarjeta de crédito, débito o dinero en cuenta), por transferencia bancaria con 3% de descuento o, si lo retirás en persona, en efectivo."
      : "Con Mercado Pago (tarjeta de crédito, débito o dinero en cuenta) o por transferencia bancaria con 3% de descuento.",
  },
  {
    pregunta: "¿Puedo cambiar el talle?",
    respuesta: "Sí. Escribinos y lo coordinamos con vos.",
  },
  {
    pregunta: "¿Hacen envíos a todo el país?",
    respuesta:
      "Sí, a todo el país por Correo Argentino: a domicilio o para retirar en sucursal." +
      (retiro.activo ? " En CABA también lo podés retirar gratis en Av. Scalabrini Ortiz 2083: miércoles a viernes de 11 a 16 h y sábados de 12 a 15 h." : ""),
  },
];

// -----------------------------------------------------------------------------
// Chapita personalizada: se vende suelta en Individuales y se ofrece en un cartel al tocar "Comprar el kit" o "Agregar".
// Suelta sale `precio`; sumada a otra compra sale `oferta.precio` (lo calcula el carrito).
// El grabado viaja como la opción de la línea, ej. "Corazón · Coco · Tel. 11 2345 6789".
// -----------------------------------------------------------------------------
export const chapita: Producto = {
  id: "chapita",
  nombre: "Chapita personalizada",
  tipo: "individual",
  descripcion: "Grabada con láser, con su nombre y tu teléfono. Llevando 2, la tercera te la regalamos.",
  incluye: [],
  precio: 8000,
  miniatura: "/productos/piezas/chapita.jpg",
  circulo: "/productos/piezas-fondo/chapita-circ.jpg",
  imagenes: ["/productos/chapitas/tres-linea-sabana-4.jpg"],
  envioGratis: false,
  linkPago: "",
  disponible: true,
};

/** Lo que se ve en "Individuales", en orden: las piezas y, al final, la chapita (Santi, 2026-10-29). */
export const vitrinaIndividuales: Producto[] = [...individuales, chapita];
/** Al final de la ficha de cada pieza, arriba de las demás. */
export const sigueViendo = "Seguí viendo";

/**
 * Pago por transferencia bancaria (Santino, 2026-11-29): no cobra comisión, así que tiene descuento.
 * El descuento va sobre el total del pedido (con envío). activo: false → solo Mercado Pago.
 * Los datos de la cuenta se muestran en /gracias después de confirmar el pedido.
 */
export const transferencia = {
  activo: true,
  descuento: 0.03,
  titulo: "Transferencia bancaria",
  bajada: "3% de descuento exclusivo",
  /** En el cartel corredizo de arriba de todo (Santino, 2026-11-29). Sigue aunque termine el Black Friday. */
  cartel: "3% de descuento pagando por transferencia",
  cuenta: {
    alias: "sanzopets",
    cbu: "0000003100069994649613",
    titular: "Santino Bruno Miani",
    banco: "Mercado Pago",
    cuit: "",
  },
  /** Mensaje de WhatsApp para mandar el comprobante. {numero} y {monto} se completan solos. */
  mensajeWhatsapp: "Hola sanzo! Te mando el comprobante de la transferencia del pedido {numero} ({monto}).",
  /** Subir el comprobante en /gracias (Santino, 2026-12-01): queda en Pedidos web del Hub para verificarlo. */
  comprobante: {
    boton: "Subir comprobante",
    ayuda: "Foto, captura o PDF del banco.",
    subiendo: "Subiendo…",
    listo: "Recibimos tu comprobante. Lo revisamos y preparamos tu pedido.",
    otro: "Subir otro",
    whatsapp: "O mandalo por WhatsApp",
  },
};

/**
 * Pago en efectivo (Renzo, 2026-12-04): solo cuando retira en persona (no hay forma de cobrar en
 * efectivo si lo mandamos por Correo). Sin descuento, se paga al momento de retirarlo.
 * activo: false → no se ofrece (aunque haya retiro en persona activo).
 */
export const efectivo = {
  activo: true,
  titulo: "Efectivo al retirar",
  /** Santino (2026-12-06): la opción se ve siempre (no solo después de elegir retiro); al tocarla, la entrega pasa a retiro. */
  bajada: "Lo retirás gratis en CABA y pagás ahí",
  /** Aviso en la ficha y el cartel de la chapita (Santino, 2026-12-06: "que se pueda pagar con efectivo las chapitas y su promoción"). */
  chapita: {
    titulo: "También en efectivo",
    texto: "Retirala gratis en CABA y pagás ahí. El 3x2 vale igual.",
  },
};

/**
 * Códigos de descuento fijos (los usa cualquiera, las veces que quiera). Se escriben en el checkout.
 * `pct` va sobre lo que se paga por los productos (no el envío), después de combos y 3x2.
 * `excluir`: ids de productos donde NO vale (comprados así o armados con piezas sueltas en el carrito).
 * Kit, combos de piezas y gorra/piluso quedan afuera porque con 20% se pierde plata (cuenta del 14 dic 2026).
 * activo: false → el código deja de existir.
 */
export const codigosDescuento: { codigo: string; pct: number; activo: boolean; excluir: string[]; aviso: string }[] = [
  {
    codigo: "SANZO20",
    pct: 0.2,
    activo: true,
    excluir: ["kit-completo", "combo-aventura", "combo-paseo", "combo-estilo", "combo-sol", "gorra", "piluso"],
    aviso: "No vale para el Kit Completo, los combos Aventura, Paseo, Estilo y Sol, ni gorra y piluso.",
  },
];

export const ofertaChapita = {
  /** false → el cartel no aparece. */
  activa: true,
  /** Precio de la chapita en el cartel (Santino, 2026-11-02: sale $8.000, no hay precio especial con otra compra). */
  precio: 8000,
  imagen: "/productos/chapitas/oferta.jpg",
  /** Lo primero que se ve: la pieza de la chapita (ya trae título y precio) y abajo el botón `agregar`. */
  cartel: "/productos/chapitas/cartel.jpg",
  /** Pieza del cartel (Renzo, 2026-10-30): ya trae título, texto y precio; abajo van los avisos y los botones. */
  cartelPieza: "/productos/chapitas/cartel-pieza.jpg",
  cartelPiezaTam: { ancho: 1672, alto: 941 },
  /** Cartel armado en la web (antes de la pieza): foto de las 3 chapitas grabadas y textos de la marca. */
  cartelFoto: "/productos/chapitas/tres-linea-sabana-4.jpg",
  cartelPrevia: "Sumala a tu compra",
  cartelTitulo: "¿Le sumás su chapita grabada?",
  cartelTexto: "Su nombre, tu teléfono o su carita, grabados con láser en la forma que elijas.",
  /** Promo de chapitas: cada 3 en el carrito, la más barata va de regalo (lib/carrito.ts). */
  tresPorDos: {
    activa: true,
    /** Línea del descuento en el carrito y el checkout. */
    texto: "Combo Manada: 3x2 en chapitas",
    /** Cartel y ficha de la chapita. */
    aviso: "Llevando 2, la tercera te la regalamos.",
    /** Etiqueta chiquita del cartel. */
    etiqueta: "3x2",
    /** Debajo de la chapita en el carrito, cuando le falta una para el regalo. */
    falta: "Sumá una más y te la regalamos.",
    /** Recuadro en el carrito con 1 o 2 chapitas (como las sugerencias de los otros combos). */
    sugerencia: {
      falta1: "Te falta 1 chapita y es de regalo.",
      falta2: "Llevando 1 más, la tercera te la regalamos.",
      boton: "Agregar otra chapita",
    },
  },
  /**
   * Chapita extra a mitad de precio (Santino, 2026-12-14: "que sea por la 7ma"): con 2 Combos Manada (3x2) y UNA chapita
   * suelta, esa sale 50% menos → 7 chapitas = 2 × $16.000 + $4.000 = $36.000. Con 4 no aplica. Con 2 sueltas tampoco:
   * el carrito ya obliga a grabar la tercera (gratis por el 3x2).
   */
  extraManada: {
    activa: true,
    /** Cuántos Combos Manada tiene que tener armados antes (2 → la 7ma). */
    desdeCombos: 2,
    descuento: 0.5,
    /** Línea del descuento en el resumen, el mail y el Hub. */
    texto: "Chapita extra a mitad de precio",
    /** Debajo de la chapita en el carrito y el checkout. */
    aviso: "Mitad de precio por llevar el Combo Manada",
  },
  /** Línea del descuento cuando la chapita va con otra compra ($8.000 → $6.000). */
  textoConCompra: "Chapita con tu compra",
  /**
   * Con cada kit, una chapita personalizada de regalo (la calcula lib/carrito.ts). Arrancó en Black Friday (Renzo, 2026-11-26)
   * y quedó para siempre (Renzo, 2026-11-30: "no tiene límite"). `hasta: null` → sin fecha de fin.
   */
  regaloKit: {
    activa: true,
    desde: "2026-11-27T00:00:00-03:00",
    hasta: null as string | null,
    /** Cartel corredizo arriba de todo, en toda la web, solo hasta `cartelHasta` (Renzo, 2026-11-27). */
    cartel: ["Black Friday", "Súper ofertas"],
    cartelHasta: "2026-12-01T00:00:00-03:00",
    /** Línea del descuento en el carrito y el checkout. */
    texto: "Chapita gratis con el kit",
    /** Debajo del precio del kit. */
    aviso: {
      titulo: "Chapita grabada",
      etiqueta: "Gratis",
      bajada: "",
      foto: "/productos/piezas/chapita-aviso.webp",
    },
    /** Cartel de la chapita cuando se suma el kit. */
    cartelPrevia: "De regalo",
    cartelTitulo: "Su chapita grabada, gratis",
    cartelTexto: "Con el kit, la chapita personalizada es gratis. Su nombre, tu teléfono o su carita, grabados con láser.",
    boton: "Sumar chapita · Gratis",
    /** Título del grabado: con el kit va directo a grabar la chapita, sin el cartel de antes. */
    tituloGrabado: "Chapita grabada gratis",
  },
  /** Garantía: 6 meses (Santino, 2026-12-24; antes 1 año); si se gasta o se rompe, se la reemplazamos. En el cartel y en la ficha. */
  garantia: {
    titulo: "Garantía de 6 meses",
    texto: "Si se gasta o se rompe, te la reemplazamos.",
  },
  /** Comparación de precio: una chapita grabada sale en promedio $40.000 en otros lados (Santino, 2026-10-30). */
  comparacion: "En otros lados, una chapita grabada sale unos $40.000.",
  cartelAlt: "¿Le sumás su chapita grabada?",
  agregar: "Agregar",
  titulo: "Personalizá su chapita",
  bajada: "Elegí la forma y escribí lo que va grabado. Así se ve:",
  soloAhora: "Solo sumándola a tu compra",
  boton: "Sumar chapita",
  /** Combo Identidad: la chapita ya viene en el combo. */
  botonCombo: "Agregar al carrito",
  no: "No, gracias",
  maxNombre: 12,
  /** Debajo de la vista: con qué se engancha al collar (la argolla doble, dibujada en la vista). */
  argolla: "viene con argolla doble",
  /**
   * Opción de grabar la foto de su perro: después de comprar nos la manda por WhatsApp y la pasamos a
   * grabado láser. En la vista previa se ve `ejemplo` (carita en línea, PNG blanco transparente).
   */
  foto: {
    texto: "Grabar la foto de tu perro",
    detalle: "Después de comprar nos la mandás por WhatsApp y la pasamos a grabado láser.",
    /** Botones de "¿Lleva imagen?": ninguna, la cara de su perro u otra imagen (dibujo, logo…). */
    opciones: { ninguna: "Sin imagen", carita: "Su carita", otra: "Otra imagen" },
    detalleCarita: "Subí una foto de su cara y nosotros la pasamos a grabado láser.",
    detalleOtra: "Un dibujo, un logo, lo que quieras. Subila y nosotros la pasamos a grabado láser.",
    /** Debajo del botón de subir: la vista es orientativa (Santino, 2026-10-30). */
    ilustrativo: "Es a modo ilustrativo, para que veas cómo se previsualiza. El grabado real puede variar y quedar todavía mejor.",
    elegir: "Subir imagen",
    /** Si no se pudo subir: la manda por WhatsApp después del pedido (/gracias). */
    sinSubir: "No pudimos subir la imagen. Después del pedido mandala por WhatsApp con tu número de pedido.",
    ejemplo: "/productos/chapitas/perro-grabado.png",
    ejemploTam: { ancho: 336, alto: 263 },
    /** Mensaje que se arma en /gracias para mandar la foto ({numero} = número de pedido). */
    mensajeWhatsapp: "Hola sanzo! Les mando la imagen para grabar en la chapita del pedido {numero}.",
  },
  /** Medida de las fotos de las chapitas (todas iguales), en píxeles. */
  fotoTam: { ancho: 541, alto: 722 },
  /**
   * Formas de chapita (las 4 de la foto del Combo Identidad). Se graba la foto, el nombre, el teléfono o cualquier combinación (al menos uno).
   * zona: dónde va el grabado sobre la foto, en píxeles de la foto: centro (x, y) y lo que entra (ancho, alto).
   * recorte: la chapita sin fondo (como las piezas del personalizador), con su medida en píxeles.
   * linea: la forma sola sobre el lino (recortada de la foto de Individuales), para el carrito y el checkout.
   * zonaRecorte: dónde va el grabado sobre el recorte, en partes del ancho y alto (0 a 1): centro (x, y) y lo que entra.
   */
  tipos: [
    {
      id: "Huesito", texto: "Huesito", imagen: "/productos/chapitas/huesito.jpg", zona: { x: 300, y: 380, ancho: 250, alto: 120 },
      linea: "/productos/chapitas/linea/huesito.jpg",
      recorte: { src: "/productos/chapitas/recortes/huesito-frente-2.webp", ancho: 800, alto: 805 }, recorteAtras: "/productos/chapitas/recortes/huesito-atras.webp",
      zonaRecorte: { x: 0.505, y: 0.681, ancho: 0.62, alto: 0.255 },
    },
    {
      // Renzo lo había apagado el 2026-12-18 y Santi pidió todas las formas el 2026-12-22. Para apagar una forma: `agotado: true`.
      id: "Corazón", texto: "Corazón", imagen: "/productos/chapitas/corazon.jpg", zona: { x: 278, y: 350, ancho: 185, alto: 120 },
      linea: "/productos/chapitas/linea/corazon.jpg",
      recorte: { src: "/productos/chapitas/recortes/corazon-frente-2.webp", ancho: 595, alto: 1008 }, recorteAtras: "/productos/chapitas/recortes/corazon-atras.webp",
      zonaRecorte: { x: 0.5, y: 0.655, ancho: 0.62, alto: 0.251 },
    },
    {
      id: "Circular", texto: "Circular", imagen: "/productos/chapitas/circular.jpg", zona: { x: 256, y: 390, ancho: 185, alto: 140 },
      linea: "/productos/chapitas/linea/circular.jpg",
      recorte: { src: "/productos/chapitas/recortes/circular-frente.webp", ancho: 541, alto: 1009 }, recorteAtras: "/productos/chapitas/recortes/circular-atras.webp",
      zonaRecorte: { x: 0.5, y: 0.734, ancho: 0.68, alto: 0.318 },
    },
    {
      id: "Placa", texto: "Placa", imagen: "/productos/chapitas/rectangular.jpg", zona: { x: 266, y: 365, ancho: 180, alto: 200 },
      linea: "/productos/chapitas/linea/placa.jpg",
      recorte: { src: "/productos/chapitas/recortes/placa-frente-2.webp", ancho: 422, alto: 1012 }, recorteAtras: "/productos/chapitas/recortes/placa-atras.webp",
      zonaRecorte: { x: 0.5, y: 0.648, ancho: 0.74, alto: 0.52 },
    },
  ] as {
    id: string;
    texto: string;
    imagen: string;
    zona: { x: number; y: number; ancho: number; alto: number };
    linea: string;
    recorte: { src: string; ancho: number; alto: number };
    zonaRecorte: { x: number; y: number; ancho: number; alto: number };
    /** La argolla doble que pasa por el pasador: centro del pasador (x) y dónde la cruza (y), en partes del ancho/alto; d = diámetro en partes del ancho. */
    argolla?: { x: number; y: number; d: number };
    /** Foto de la parte de atrás (con la argolla ya puesta, como la de adelante). Sin ella, atrás es la de adelante espejada. */
    recorteAtras?: string;
    /** Se muestra apagada con `textoAgotado` y no se puede elegir (ni entra al carrito). */
    agotado?: boolean;
  }[],
  /** Debajo de una forma agotada. */
  textoAgotado: "Agotado",
  /** Si queda elegida una forma agotada (o llega en un carrito viejo). */
  errorAgotado: "Esa forma está agotada hasta nuevo aviso. Elegí otra.",
};

// -----------------------------------------------------------------------------
// Helpers (no hace falta tocar)
// -----------------------------------------------------------------------------
export const todosLosProductos: Producto[] = [kit, ...combos, ...individuales, chapita];

export function getProducto(id: string): Producto | undefined {
  return todosLosProductos.find((p) => p.id === id);
}

/**
 * "¿Cómo nos conociste?" del checkout (opcional). Se guarda con el pedido (cliente.comoNosConociste) y el Hub
 * lo usa para saber qué ventas trajeron los anuncios. Si se cambian los valores, cambiarlos también en
 * sanzo-hub/src/lib/rinde.js (ORIGENES).
 */
export const comoNosConociste = {
  titulo: "¿Cómo nos conociste?",
  opciones: [
    { valor: "anuncio", texto: "Un anuncio en Instagram o Facebook" },
    { valor: "instagram", texto: "Instagram (sin anuncio)" },
    { valor: "tiktok", texto: "TikTok" },
    { valor: "recomendacion", texto: "Me lo recomendaron" },
    { valor: "otro", texto: "Otro" },
  ],
} as const;
