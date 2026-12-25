// -----------------------------------------------------------------------------
// Chapita con QR (Santi, 2026-12-24): el cliente deja sus datos y atrás se graba un QR que los muestra.
// El QR lleva solo un link corto: así tiene pocos cuadraditos, entra en la chapita y se lee bien.
// -----------------------------------------------------------------------------

/**
 * Lo que queda grabado para siempre delante de cada código. NO CAMBIAR: las chapitas ya grabadas dejarían de andar.
 * Aunque la web tenga dominio propio, esta dirección tiene que seguir funcionando.
 */
export const BASE_QR = "HTTPS://SANZO-WEB.VERCEL.APP/Q/";

/** El de la vista previa: abre una página de muestra. */
export const CODIGO_EJEMPLO = "EJEMPLO";

/** Lado del QR en milímetros, para grabarlo en cada forma. */
export const medidaQr: Record<string, number> = { Huesito: 11, Circular: 16, "Circular XXL": 21, Corazón: 15, Placa: 19 };

/** Donde solo centrado quedaba chico (Santi, 2026-12-24): en el corazón va más arriba, que es donde es ancho. En partes de la zona que se graba. */
export const lugarQr: Record<string, { x: number; y: number; escala: number }> = { Corazón: { x: 0.5, y: 0.38, escala: 0.77 } };

export const textosQr = {
  elegir: {
    titulo: "Qué va atrás",
    texto: { titulo: "Texto o imagen", detalle: "Tu teléfono, una frase, un dibujo" },
    qr: { titulo: "Un QR", detalle: "Lo escanean y ven tus datos" },
  },
  intro: "Completá los datos y los grabamos en un QR. Quien lo encuentre lo escanea con la cámara del celu y te avisa.",
  campos: {
    mascota: { etiqueta: "El nombre de tu mascota", ejemplo: "Kala", tope: 24 },
    dueno: { etiqueta: "Tu nombre", ejemplo: "Sol", tope: 40 },
    telefono: { etiqueta: "Tu celular", ejemplo: "11 2345 6789", tope: 20 },
    telefono2: { etiqueta: "Otro celular (opcional)", ejemplo: "Por si no atendés", tope: 20 },
    donde: { etiqueta: "Dónde vive o dónde llevarlo (opcional)", ejemplo: "Moldes 1200, Belgrano", tope: 120 },
    nota: { etiqueta: "Algo que tengan que saber (opcional)", ejemplo: "Toma medicación, es miedosa…", tope: 160 },
  },
  privacidad: "Estos datos los ve cualquiera que escanee la chapita. Poné solo lo que quieras mostrar.",
  cambiar: "Después de comprar te damos un link para cambiarlos cuando quieras, sin grabar otra chapita.",
  vista: "Así se ve al escanearla",
  error: "No pudimos guardar los datos del QR. Probá de nuevo en un rato.",
  faltan: "Revisá los datos del QR.",
  gracias: {
    eyebrow: "Tu chapita con QR",
    texto: "Guardá este link: con él cambiás los datos cuando quieras y la chapita sigue sirviendo.",
    boton: "Cambiar los datos",
  },
  pagina: {
    hola: "Hola, soy",
    ayuda: "Si me encontraste, avisale a mi familia.",
    familia: "Me cuida",
    llamar: "Llamar",
    whatsapp: "Escribir por WhatsApp",
    ubicacion: "Mandar dónde estoy",
    buscando: "Buscando dónde estás…",
    mensaje: "Hola! Encontré a {mascota}.",
    mensajeUbicacion: "Está acá:",
    otro: "Otro teléfono",
    donde: "Dónde vivo",
    mapa: "Ver en el mapa",
    nota: "Para que sepas",
    ejemplo: "Es una muestra. En la tuya van tus datos.",
    noEsta: "Este QR todavía no tiene datos",
    noEstaTexto: "Si encontraste a esta mascota, escribinos y te ayudamos a dar con su familia.",
    cambiar: "Cambiar los datos",
    cambiarTexto: "Lo que guardes acá es lo que van a ver al escanear la chapita.",
    guardar: "Guardar",
    guardado: "Listo, ya está cambiado.",
    falla: "No pudimos abrir los datos",
    fallaTexto: "Puede ser la señal. Probá de nuevo en un minuto.",
    reintentar: "Probar de nuevo",
    linkVencido: "Este link no sirve para cambiar los datos. Escribinos y te pasamos el tuyo.",
  },
  ejemplo: { mascota: "Kala", dueno: "Sol", telefono: "11 2345 6789", telefono2: "", donde: "Belgrano, Buenos Aires", nota: "Es buena, pero le dan miedo los autos." },
};
