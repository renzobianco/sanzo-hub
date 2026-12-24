import type { Producto } from "@/data/products";
import { coloresDe, estudioGrabados, extraGrabado, piezasGrabables, precioPieza, precioSeparado, type PiezaGrabable } from "@/data/grabados";
import type { LineaCarrito } from "./carrito";
import { esChapita, extraPorElementos, letrasChapita } from "./chapita";

// Las piezas de Sanzo Grabados en el carrito (termo, mates, tabla…). La chapita va por lib/chapita.ts.
// El grabado viaja en la opción de la línea: "Imperial · Adelante: Abuelo Cacho · Atrás: Con tu imagen · Letra Cursiva".
// El servidor la lee de nuevo y calcula el precio: no se confía en lo que manda el navegador.

const PREFIJO = "grabado-";
const SEP = " · ";
const LETRA = "Letra ";
const IMAGEN = "Con tu imagen";
const RENGLON = " / ";
const LADOS = ["adelante", "atras"] as const;
type Lado = (typeof LADOS)[number];
/** Los dibujitos del teclado: el láser no los graba. */
export const EMOJIS = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]/gu;

export const idGrabado = (p: PiezaGrabable) => PREFIJO + p.id;
export const esGrabado = (productoId: string) => productoId.startsWith(PREFIJO);
const piezaDe = (productoId: string) => (esGrabado(productoId) ? piezasGrabables.find((p) => !p.carrito && idGrabado(p) === productoId) : undefined);

/** Largo máximo de cada texto de ese lado. */
export const topeDe = (p: PiezaGrabable, l: Lado) => p.tope?.[l] ?? (p.finita ? estudioGrabados.largoMaximoCorto : estudioGrabados.largoMaximo);
/** "Adelante" y "Atrás", o "Mate" y "Bombilla" en el combo. */
export const nombreLado = (p: PiezaGrabable, l: Lado) => (p.lados ?? estudioGrabados.pasos)[l];

const limpiarTexto = (x: string) =>
  x.replace(EMOJIS, "").replace(/·/g, "-").split("\n").map((r) => r.trim().replace(/\s+/g, " ")).filter(Boolean).join(RENGLON);

/** Lo que eligió → la opción de la línea. `null` en una cara = una imagen. */
export function textoGrabadoPieza(p: PiezaGrabable, d: { forma: string; color: string; letra: string; caras: Record<Lado, (string | null)[]> }) {
  const colores = coloresDe(p, d.forma);
  return [
    p.formas?.find((f) => f.id === d.forma)?.nombre,
    colores.length > 1 && (colores.find((c) => c.id === d.color) ?? colores[0]).nombre,
    ...LADOS.flatMap((l) => d.caras[l].map((x) => (x === null ? IMAGEN : limpiarTexto(x))).filter(Boolean).map((x) => `${nombreLado(p, l)}: ${x}`)),
    `${LETRA}${(letrasChapita.find((f) => f.id === d.letra) ?? letrasChapita[0]).nombre}`,
  ].filter(Boolean).join(SEP);
}

/** Lee la línea de una pieza grabada: el producto con el precio de esa forma y lo que suman los elementos de más. null si no sirve o no tiene precio. */
export function leerLineaGrabado(productoId: string, opcion?: string): { producto: Producto; opcion: string; extra: number; separado: number | null } | null {
  const p = piezaDe(productoId);
  if (!p || !opcion) return null;
  const partes = opcion.split(SEP);
  const forma = p.formas ? p.formas.find((f) => f.nombre === partes[0]) : undefined;
  if (p.formas && !forma) return null;
  if (forma) partes.shift();
  const colores = coloresDe(p, forma?.id);
  if (colores.length > 1 && !colores.some((c) => c.nombre === partes[0])) return null;
  if (colores.length > 1) partes.shift();
  const letra = partes.pop();
  if (!letrasChapita.some((f) => `${LETRA}${f.nombre}` === letra)) return null;
  // Primero todo lo de un lado y después lo del otro.
  let elementos = 0;
  for (const l of LADOS) {
    const marca = `${nombreLado(p, l)}: `;
    let deEste = 0;
    while (partes[0]?.startsWith(marca)) {
      const x = partes.shift()!.slice(marca.length);
      if (!x || x !== limpiarTexto(x.split(RENGLON).join("\n")) || x.split(RENGLON).join("\n").length > topeDe(p, l)) return null;
      deEste++;
    }
    if (deEste > extraGrabado.maximoPorLado) return null;
    elementos += deEste;
  }
  if (partes.length || !elementos) return null;
  const precio = precioPieza(p, forma?.id);
  if (precio === null) return null;
  return {
    opcion,
    extra: extraPorElementos(elementos),
    separado: precioSeparado(p, forma?.id),
    producto: { id: productoId, nombre: `${p.nombre} con grabado`, tipo: "individual", descripcion: p.detalle, incluye: [], precio, imagenes: [p.demo?.lisa ?? p.foto], envioGratis: false, linkPago: "", disponible: true },
  };
}

/** Cuántas imágenes propias lleva el grabado. */
export const imagenesEn = (opcion = "") => opcion.split(SEP).filter((x) => x.endsWith(`: ${IMAGEN}`)).length;

/** Lo que hay que mirar para grabar esta línea. Sin link = no se pudo subir. */
export function imagenesDeLinea(l: Pick<LineaCarrito, "productoId" | "opcion" | "imagen" | "imagenAtras" | "guia" | "originales">): { pieza: string; url: string }[] {
  if (esGrabado(l.productoId)) {
    const n = imagenesEn(l.opcion);
    return [
      { pieza: "Así queda", url: l.guia ?? "" },
      ...Array.from({ length: n }, (_, i) => ({ pieza: n > 1 ? `Imagen ${i + 1}` : "Imagen del cliente", url: l.originales?.[i] ?? "" })),
    ];
  }
  return [
    ...(l.imagen ? [{ pieza: l.imagenAtras ? "Chapita adelante" : "Chapita", url: l.imagen }] : []),
    ...(l.imagenAtras ? [{ pieza: "Chapita atrás", url: l.imagenAtras }] : []),
  ];
}

/** Falta la imagen de alguna pieza grabada: se la pedimos por WhatsApp en /gracias. */
export const faltaImagen = (l: LineaCarrito) => !esChapita(l.productoId) && esGrabado(l.productoId) && imagenesDeLinea(l).slice(1).some((x) => !x.url);
