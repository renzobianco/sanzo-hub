import { chapita, ofertaChapita, personalizacion, type Producto } from "@/data/products";
import { extraGrabado, piezasGrabables, precioPieza } from "@/data/grabados";
import { tamLetraValido } from "./personalizacion";
import { esCodigoQr } from "./qr";
import { esTelefono } from "./telefono";

/** Lo que el cliente pidió grabar en la chapita: la cara de su perro u otra imagen, el nombre, el teléfono (al menos uno). */
export interface Grabado {
  tipo: string;
  /** La cara de su perro: nos manda la foto por WhatsApp después del pedido y la grabamos. */
  foto: boolean;
  /** Otra imagen (un dibujo, un logo…): también nos la manda por WhatsApp. No va junto con `foto`. */
  imagen?: boolean;
  nombre: string;
  telefono: string;
  /** id de una letra de `personalizacion.fuentes` (la misma lista que los parches, sin "Tu letra"). Vacío = la de la marca. */
  letra?: string;
  /** Tamaño de la letra: 0,5 a 2 veces el de siempre, sin pasar los bordes (vacío o 1 = el de siempre). */
  tamLetra?: number;
  /** Atrás de la chapita (opcional): un texto corto (otro nombre, "Si me perdí, llamá") y/o el teléfono. */
  atrasTexto?: string;
  atrasTelefono?: string;
  /** Imagen atrás (Santino, 2026-12-12: "atrás la imagen o al revés"): la cara de su perro u otra imagen. */
  atrasFoto?: boolean;
  atrasImagen?: boolean;
  /** Personalizador 3D (Santi, 2026-12-22): dónde va la imagen entre los textos (0 = primero) y un segundo texto atrás. */
  imagenEn?: number;
  atrasImagenEn?: number;
  atrasTexto2?: string;
  /** La letra elegida es solo la de adelante y atrás va siempre en la de la marca (Renzo, 2026-12-26). Los pedidos de antes llevaban la misma en los dos lados. */
  atrasModerna?: boolean;
  /** El teléfono va siempre en la de la marca, sea cual sea la elegida (Renzo, 2026-12-26). Los pedidos de antes lo llevaban en la elegida. */
  telefonoModerna?: boolean;
  /** Atrás va solo un QR con los datos del dueño: el código de lib/qr.ts. */
  atrasQr?: string;
  /** true = imagen y dos textos en la misma cara (el personalizador 3D los acomoda solo). */
  libre?: boolean;
}

export type ErroresGrabado = Partial<Record<"tipo" | "nombre" | "telefono" | "atrasTexto" | "atrasTelefono", string>>;

const NOMBRE = /^[\p{L}\p{N} .'-]+$/u;
/** Atrás entra una frase corta: también signos de pregunta, exclamación, coma y dos puntos. */
const TEXTO_ATRAS = /^[\p{L}\p{N} .,:;'¿?¡!-]+$/u;
export const MAX_ATRAS = 20;
/** Lo de atrás va marcado: "… · Atrás: Kala" / "… · Atrás: Tel. 11 2345 6789". */
const ATRAS = "Atrás: ";
const TELEFONO = /^[\d +-]+$/;
const SEP = " · ";
/** El teléfono va marcado para no confundirlo con un nombre: "Corazón · Coco · Tel. 11 2345 6789". */
const TEL = "Tel. ";
/** Marca de la foto en la opción: "Circular · Con su foto · Coco". */
const FOTO = "Con su foto";
/** Marca de otra imagen: "Placa · Con tu imagen · Tel. 11 2345 6789". */
const IMAGEN = "Con tu imagen";
/** Letra elegida, al final de la opción: "Placa · Coco · Letra Clásica". La de la marca no se escribe. */
const LETRA = "Letra ";
/** "… · Atrás: Kala · Letra Clásica adelante": la letra es solo la del frente. Sin esto, es la de los dos lados. */
const SOLO_ADELANTE = " adelante";
/** "… · Letra Clásica, teléfono en Moderna": la elegida no es la del teléfono. Va también en las demás piezas (lib/grabado.ts). */
export const TEL_MODERNA = ", teléfono en Moderna";
/** Marca del QR, solo atrás: "Huesito · Kala · Atrás: QR ABC2345". */
const QR = "QR ";
/** Tamaño de letra, al final de todo: "… · Tamaño 80 %" o "… · Tamaño 150 %". El de siempre (100 %) no se escribe. */
const TAM = "Tamaño ";
const textoTam = (t?: number) => (t && t !== 1 ? `${TAM}${Math.round(t * 100)} %` : "");

/** Letras para grabar la chapita: las mismas de los parches, menos "Tu letra" (a mano). */
export const letrasChapita = personalizacion.fuentes.filter((f) => !f.propia);
const LETRA_BASE = letrasChapita[0]?.id ?? "jost";

/** true si corre el regalo de la chapita gratis con el kit (sin `hasta`, no se termina). */
export function regaloKitVigente(ahora: Date = new Date()) {
  const r = ofertaChapita.regaloKit;
  if (!r.activa) return false;
  const t = ahora.getTime();
  return t >= new Date(r.desde).getTime() && (r.hasta === null || t < new Date(r.hasta).getTime());
}

/** true mientras va el cartel de "Black Friday" arriba de todo (el regalo sigue después). */
export function cartelBlackFridayVigente(ahora: Date = new Date()) {
  const r = ofertaChapita.regaloKit;
  return regaloKitVigente(ahora) && ahora.getTime() < new Date(r.cartelHasta).getTime();
}

export function esChapita(productoId: string) {
  return productoId === chapita.id;
}

export function tipoChapita(id: string) {
  // La XXL es la circular más grande: se elige solo en el personalizador de Grabados, y se vende si tiene precio.
  if (id === XXL) return precioChapita(XXL) === null ? undefined : { ...ofertaChapita.tipos.find((t) => t.id === "Circular")!, id: XXL, texto: XXL };
  return ofertaChapita.tipos.find((t) => t.id === id);
}
const XXL = "Circular XXL";

/** Lo que sale la chapita según su forma (la primera parte de la opción). */
export function precioChapita(opcion: string) {
  const pieza = piezasGrabables.find((p) => p.id === "chapita")!;
  return precioPieza(pieza, opcion.split(SEP)[0]);
}

const limpiarNombre = (s: string) => s.trim().replace(/\s+/g, " ");
const limpiarTelefono = (s: string) => s.trim().replace(/\s+/g, " ");

export function validarGrabado(g: Grabado): ErroresGrabado {
  const e: ErroresGrabado = {};
  const t = tipoChapita(g.tipo);
  if (!t) {
    e.tipo = "Elegí una chapita.";
    return e;
  }
  // Forma agotada: no se vende (tampoco si quedó en un carrito de antes).
  if (t.agotado) {
    e.tipo = ofertaChapita.errorAgotado;
    return e;
  }
  const nombre = limpiarNombre(g.nombre);
  const tel = limpiarTelefono(g.telefono);
  const atrasTexto = limpiarNombre(g.atrasTexto ?? "");
  const atrasTel = limpiarTelefono(g.atrasTelefono ?? "");
  const atrasConImagen = !!(g.atrasFoto || g.atrasImagen);
  if (!g.foto && !g.imagen && !nombre && !tel && !atrasTexto && !atrasTel && !atrasConImagen && !g.atrasQr) {
    e.nombre = "Elegí una imagen o escribí algo para grabar.";
    return e;
  }
  // Con imagen no entra bien un segundo texto (ya no hay atrás donde ponerlo).
  if (!g.libre && (g.foto || g.imagen) && tel) e.telefono = "Con imagen no entra un segundo texto.";
  if (!g.libre && atrasConImagen && atrasTel) e.atrasTelefono = "Con imagen, el teléfono va adelante.";
  const atrasTexto2 = limpiarNombre(g.atrasTexto2 ?? "");
  if (Math.max(atrasTexto.length, atrasTexto2.length) > MAX_ATRAS) e.atrasTexto = `Hasta ${MAX_ATRAS} caracteres.`;
  else if ([atrasTexto, atrasTexto2].some((x) => x && !TEXTO_ATRAS.test(x))) e.atrasTexto = "Hay un símbolo que no se puede grabar.";
  if (atrasTel && !e.atrasTelefono) {
    const digitos = atrasTel.replace(/\D/g, "").length;
    if (!TELEFONO.test(atrasTel) || digitos < 8 || digitos > 13) e.atrasTelefono = "Revisá el teléfono (ej. 11 2345 6789).";
  }
  if (nombre.length > ofertaChapita.maxNombre) e.nombre = `Hasta ${ofertaChapita.maxNombre} letras.`;
  else if (nombre && !NOMBRE.test(nombre)) e.nombre = "Usá solo letras y números.";
  // El segundo texto es libre (nombre, teléfono, lo que sea): mismas reglas que el primero, sin pedir que "parezca" un teléfono.
  if (tel.length > ofertaChapita.maxNombre) e.telefono = `Hasta ${ofertaChapita.maxNombre} letras.`;
  else if (tel && !NOMBRE.test(tel)) e.telefono = "Usá solo letras y números.";
  return e;
}

/** Grabado → texto de la opción de la línea: "Huesito · Kala", "Circular · Con su foto", "Placa · Coco · 11 2345 6789". */
export function textoGrabado(g: Grabado) {
  const nombre = limpiarNombre(g.nombre);
  // El segundo texto va tal cual (sin marcar "Tel. "): puede ser un nombre o un teléfono, no se distingue.
  const tel = limpiarTelefono(g.telefono);
  const letra = g.letra && g.letra !== LETRA_BASE ? letrasChapita.find((f) => f.id === g.letra) : undefined;
  const atrasTexto = limpiarNombre(g.atrasTexto ?? "");
  const atrasTel = limpiarTelefono(g.atrasTelefono ?? "");
  const tam = nombre || tel ? textoTam(tamLetraValido(g.tamLetra)) : "";
  const marca = g.foto ? FOTO : g.imagen ? IMAGEN : "";
  const marcaAtras = g.atrasFoto ? FOTO : g.atrasImagen ? IMAGEN : "";
  const soloAdelante = !!g.atrasModerna && !g.atrasQr && !!(atrasTexto || g.atrasTexto2 || atrasTel);
  // Atrás con la de la marca no hace falta aclararlo.
  const telAparte = !!g.telefonoModerna && ([nombre, tel].some(esTelefono) || (!!atrasTel && !soloAdelante));
  /** Los textos en orden, con la imagen en su lugar. */
  const cara = (textos: string[], imagen: string, en = 0) => {
    const t = textos.filter(Boolean);
    if (imagen) t.splice(Math.min(en, t.length), 0, imagen);
    return t;
  };
  return [
    g.tipo,
    ...cara([nombre, tel], marca, g.imagenEn),
    ...(g.atrasQr ? [`${QR}${g.atrasQr}`] : cara([atrasTexto, limpiarNombre(g.atrasTexto2 ?? ""), atrasTel && `${TEL}${atrasTel}`], marcaAtras, g.atrasImagenEn)).map((x) => `${ATRAS}${x}`),
    letra && `${LETRA}${letra.nombre}${soloAdelante ? SOLO_ADELANTE : ""}${telAparte ? TEL_MODERNA : ""}`,
    tam,
  ].filter(Boolean).join(SEP);
}

/** Revisa la opción que llega del carrito (o del pedido). Devuelve el texto limpio o null si no sirve. */
export function normalizarOpcionChapita(opcion?: string): string | null {
  const g = leerGrabado(opcion);
  return g && textoGrabado(g);
}

/** Opción de la chapita ("Placa · Coco · Atrás: Kala") → lo que pidió grabar. null si no sirve. */
function leerGrabado(opcion?: string): Grabado | null {
  if (!opcion) return null;
  const [tipo, ...conTam] = opcion.split(SEP).map((p) => p.trim());
  // El tamaño de letra va al final de todo ("Tamaño 80 %"); tiene que ser uno de los que se pueden elegir.
  let tamLetra: number | undefined;
  const ultimaTam = conTam[conTam.length - 1];
  if (ultimaTam?.startsWith(TAM)) {
    const m = /^Tamaño (\d+) %$/.exec(ultimaTam);
    tamLetra = m ? tamLetraValido(Number(m[1]) / 100) : undefined;
    if (!tamLetra || textoTam(tamLetra) !== ultimaTam) return null;
  }
  const todas = tamLetra ? conTam.slice(0, -1) : conTam;
  // La letra va al final; si no es una de la lista, la opción no sirve.
  const ultima = todas[todas.length - 1];
  const conLetra = !!ultima?.startsWith(LETRA);
  const telAparte = conLetra && ultima.endsWith(TEL_MODERNA);
  const textoLetra = telAparte ? ultima.slice(0, -TEL_MODERNA.length) : ultima;
  const soloAdelante = conLetra && textoLetra.endsWith(SOLO_ADELANTE);
  const letra = conLetra ? letrasChapita.find((f) => `${LETRA}${f.nombre}${soloAdelante ? SOLO_ADELANTE : ""}` === textoLetra) : undefined;
  if (conLetra && !letra) return null;
  const conAtras = conLetra ? todas.slice(0, -1) : todas;
  // Lo de atrás va después de lo de adelante: un texto y/o un teléfono, como mucho uno de cada uno.
  const atras = conAtras.filter((p) => p.startsWith(ATRAS)).map((p) => p.slice(ATRAS.length));
  const partes = conAtras.filter((p) => !p.startsWith(ATRAS));
  if (conAtras.findIndex((p) => p.startsWith(ATRAS)) !== -1 && conAtras.findIndex((p) => p.startsWith(ATRAS)) < partes.length) return null;
  const atrasQr = atras.find((p) => p.startsWith(QR) && esCodigoQr(p.slice(QR.length)))?.slice(QR.length);
  if (atrasQr && atras.length > 1) return null; // el QR va solo
  const atrasFoto = atras.includes(FOTO);
  const atrasImagen = atras.includes(IMAGEN);
  const atrasTels = atras.filter((p) => p.startsWith(TEL));
  const atrasTextos = (atrasQr ? [] : atras).filter((p) => !p.startsWith(TEL) && p !== FOTO && p !== IMAGEN);
  if (atrasTels.length > 1 || atrasTextos.length > 2 || atras.length - (atrasFoto || atrasImagen ? 1 : 0) > 2 || (atrasFoto && atrasImagen)) return null;
  const imagenEn = partes.findIndex((p) => p === FOTO || p === IMAGEN);
  const foto = partes[imagenEn] === FOTO;
  const imagen = partes[imagenEn] === IMAGEN;
  const resto = partes.filter((_, i) => i !== imagenEn);
  if (resto.some((p) => p === FOTO || p === IMAGEN)) return null;
  if (!tipoChapita(tipo) || resto.length > 2 || (!foto && !imagen && resto.length === 0 && atras.length === 0)) return null;
  // Dos textos libres, por posición (nombre y después el segundo texto): ya no se distinguen con "Tel. ".
  // Un pedido viejo, que sí marcaba el teléfono así, se sigue leyendo bien (se toma ese como el segundo texto).
  const marcados = resto.filter((p) => p.startsWith(TEL));
  if (marcados.length > 1) return null;
  let nombre: string;
  let telefono: string;
  if (marcados.length === 1) {
    telefono = marcados[0].slice(TEL.length);
    nombre = resto.find((p) => !p.startsWith(TEL)) ?? "";
  } else {
    [nombre = "", telefono = ""] = resto;
  }
  const g: Grabado = { tipo, foto, imagen, nombre, telefono, letra: letra?.id, tamLetra, atrasTexto: atrasTextos[0], atrasTelefono: atrasTels[0]?.slice(TEL.length), atrasFoto, atrasImagen, atrasTexto2: atrasTextos[1], atrasQr, telefonoModerna: telAparte || (![nombre, telefono].some(esTelefono) && (soloAdelante || !atrasTels.length)), atrasModerna: soloAdelante || atrasTextos.length + atrasTels.length === 0, imagenEn: Math.max(0, imagenEn), atrasImagenEn: Math.max(0, atras.findIndex((p) => p === FOTO || p === IMAGEN)), libre: true };
  // Carritos de antes (imagen y teléfono adelante): el teléfono pasa atrás en vez de perder la chapita.
  if ((foto || imagen) && marcados.length && g.telefono && !g.atrasTelefono) {
    g.atrasTelefono = g.telefono;
    g.telefono = "";
  }
  return Object.keys(validarGrabado(g)).length > 0 ? null : g;
}

/** Lo grabado en una línea del carrito: la chapita suelta o un combo que la trae ("M · Corazón · Coco"). null si no lleva. */
export function leerOpcion(producto: Producto, opcion?: string): { talle: string; grabado: Grabado } | null {
  if (!opcion || !llevaChapita(producto)) return null;
  const i = esChapita(producto.id) ? -SEP.length : opcion.indexOf(SEP);
  const grabado = leerGrabado(opcion.slice(i + SEP.length));
  return grabado && { talle: i > 0 ? opcion.slice(0, i) : "", grabado };
}
export const armarOpcion = (talle: string, g: Grabado) => [talle, textoGrabado(g)].filter(Boolean).join(SEP);

/** Cuántos textos e imágenes lleva la opción de una chapita ("Huesito · Kala · Atrás: Tel. 11…" = 2). */
export function elementosDe(opcion: string) {
  return opcion.split(SEP).slice(1).filter((p) => !p.startsWith(LETRA) && !p.startsWith(TAM)).length;
}

/** Lo que suman los elementos de más (a partir del tercero, data/grabados.ts → extraGrabado). */
export function extraPorElementos(cantidad: number) {
  return Math.max(0, cantidad - extraGrabado.incluidos) * extraGrabado.precio;
}

/** La chapita suelta o un combo que la trae (Combo Identidad). */
/** El cartel de la chapita se ofrece solo con lo que trae collar (el collar suelto, el kit o un combo con collar). */
export function llevaCollar(producto: Producto) {
  return producto.id === "collar" || producto.incluye.includes("collar");
}

export function llevaChapita(producto: Producto) {
  return esChapita(producto.id) || (producto.tipo === "combo" && producto.incluye.includes(chapita.id));
}

/**
 * Combo con chapita: la opción es el talle y después el grabado ("M · Corazón · Coco").
 * Devuelve el texto limpio o null si el talle o el grabado no sirven.
 */
export function normalizarOpcionComboChapita(combo: Producto, opcion?: string): string | null {
  if (!opcion) return null;
  const i = opcion.indexOf(SEP);
  if (i === -1) return null;
  const talle = opcion.slice(0, i).trim();
  if (combo.opcion && !combo.opcion.valores.includes(talle)) return null;
  const grabado = normalizarOpcionChapita(opcion.slice(i + SEP.length));
  return grabado ? `${talle}${SEP}${grabado}` : null;
}

/** Lleva una chapita con la cara de su perro u otra imagen (hay que pedírsela por WhatsApp). */
export function chapitaConFoto(producto: Producto, opcion?: string) {
  const marcas = [FOTO, IMAGEN, `${ATRAS}${FOTO}`, `${ATRAS}${IMAGEN}`];
  return llevaChapita(producto) && !!opcion && opcion.split(SEP).some((p) => marcas.includes(p.trim()));
}

/** Foto para la línea del carrito/checkout: en la chapita, la forma elegida sobre el lino; en el resto, la primera foto. */
export function fotoDeLinea(producto: Producto, opcion?: string) {
  if (esChapita(producto.id) && opcion) {
    const t = tipoChapita(opcion.split(SEP)[0]);
    if (t) return t.linea;
  }
  // Gorra / piluso sueltos ("Océano · M"): la foto del color elegido, no siempre la primera.
  const color = opcion?.split(SEP)[0];
  const i = color ? producto.opcion?.fotos?.[color] : undefined;
  if (i !== undefined && producto.imagenes[i]) return producto.imagenes[i];
  return producto.imagenes[0];
}
