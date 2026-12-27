import type { Producto } from "@/data/products";
import { coloresDe, combosGrabados, estudioGrabados, extraGrabado, piezasGrabables, precioPieza, precioSeparado, type PiezaGrabable } from "@/data/grabados";
import type { LineaCarrito } from "./carrito";
import { archivoDiseno, leerDiseno } from "./disenos";
import { esChapita, extraPorElementos, letrasChapita } from "./chapita";

// Las piezas de Sanzo Grabados en el carrito (termo, mates, tabla…). La chapita va por lib/chapita.ts.
// El grabado viaja en la opción de la línea: "Imperial · Adelante: Abuelo Cacho · Atrás: Con tu imagen · Letra Cursiva".
// El servidor la lee de nuevo y calcula el precio: no se confía en lo que manda el navegador.

const PREFIJO = "grabado-";
const SEP = " · ";
const LETRA = "Letra ";
const CON_BOMBILLA = "Bombilla ";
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

/** Lo que eligió → la opción de la línea. `null` en una cara = una imagen. Un diseño de las ediciones va con su nombre (lib/disenos.ts). */
export function textoGrabadoPieza(p: PiezaGrabable, d: { forma: string; color: string; bombilla?: string; letra: string; caras: Record<Lado, (string | null)[]> }) {
  const colores = coloresDe(p, d.forma);
  const bombilla = p.bombillas?.find((b) => b.id === d.bombilla);
  return [
    p.formas?.find((f) => f.id === d.forma)?.nombre,
    colores.length > 1 && (colores.find((c) => c.id === d.color) ?? colores[0]).nombre,
    bombilla && CON_BOMBILLA + bombilla.nombre,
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
  const bombilla = p.bombillas?.find((b) => CON_BOMBILLA + b.nombre === partes[0]);
  if (bombilla) partes.shift();
  const letra = partes.pop();
  if (!letrasChapita.some((f) => `${LETRA}${f.nombre}` === letra)) return null;
  // Primero todo lo de un lado y después lo del otro.
  let elementos = 0;
  for (const l of LADOS) {
    const marca = `${nombreLado(p, l)}: `;
    let deEste = 0;
    while (partes[0]?.startsWith(marca)) {
      const x = partes.shift()!.slice(marca.length);
      if (!leerDiseno(x) && (!x || x !== limpiarTexto(x.split(RENGLON).join("\n")) || x.split(RENGLON).join("\n").length > topeDe(p, l))) return null;
      deEste++;
    }
    if (deEste > extraGrabado.maximoPorLado) return null;
    elementos += deEste;
  }
  if (partes.length || !elementos) return null;
  const precio = precioPieza(p, forma?.id);
  if (precio === null || bombilla?.precio === null) return null;
  return {
    opcion,
    extra: extraPorElementos(elementos),
    separado: precioSeparado(p, forma?.id),
    producto: { id: productoId, nombre: `${p.nombre} con grabado`, tipo: "individual", descripcion: p.detalle, incluye: [], precio: precio + (bombilla?.precio ?? 0), imagenes: [p.demo?.lisa ?? p.foto], envioGratis: false, linkPago: "", disponible: true },
  };
}

const pieza = (id: string) => piezasGrabables.find((p) => p.id === id)!;
const MATES = ["mate", "mate-metal"].map((id) => idGrabado(pieza(id)));
const BOMBILLA = idGrabado(pieza("bombilla"));
export interface SugerenciaMate {
  /** La línea del carrito debajo de la que va. */
  key: string;
  falta: "bombilla" | "mate";
  /** Lo que sale sola y lo que pagás sumándola. */
  precio: number;
  paga: number;
}

/**
 * Mate + bombilla (Santi, 2026-12-24): comprados por separado se cobran como el combo, y si falta uno el carrito lo recomienda.
 * El ahorro sale de los precios: mate + bombilla sueltos − "Mate y bombilla". Lo que suman los elementos de más se paga igual.
 */
export function mateYBombilla(lineas: { key: string; productoId: string; opcion?: string; cantidad: number }[]) {
  const combo = pieza("mate-bombilla");
  const precio = precioPieza(pieza("bombilla"));
  /** Cuánto se ahorra con cada mate, uno por unidad. */
  const mates = lineas.flatMap((l) => {
    if (!MATES.includes(l.productoId)) return [];
    const forma = l.productoId === MATES[0] ? combo.formas?.find((f) => f.nombre === l.opcion?.split(SEP)[0]) : combo.formas?.find((f) => f.sola === "mate-metal");
    const junto = precioPieza(combo, forma?.id);
    const separado = precioSeparado(combo, forma?.id);
    const ahorro = forma && junto !== null && separado !== null ? Math.max(0, separado - junto) : 0;
    return Array.from({ length: l.cantidad }, () => ({ key: l.key, productoId: l.productoId, ahorro }));
  }).sort((a, b) => b.ahorro - a.ahorro);
  const bombillas = lineas.filter((l) => l.productoId === BOMBILLA);
  const cuantas = bombillas.reduce((n, l) => n + l.cantidad, 0);
  const pares = mates.slice(0, cuantas).filter((m) => m.ahorro > 0);
  const suelto = mates[cuantas];
  let sugerencia: SugerenciaMate | null = null;
  if (precio !== null && suelto?.ahorro) sugerencia = { key: suelto.key, falta: "bombilla", precio, paga: precio - suelto.ahorro };
  else if (precio !== null && cuantas > mates.length) {
    const p = pieza("mate-metal");
    const sola = precioPieza(p);
    const forma = combo.formas?.find((f) => f.sola === p.id)?.id;
    const [junto, separado] = [precioPieza(combo, forma), precioSeparado(combo, forma)];
    if (sola !== null && junto !== null && separado !== null && separado > junto) sugerencia = { key: bombillas[bombillas.length - 1].key, falta: "mate", precio: sola, paga: sola - (separado - junto) };
  }
  return { ahorro: pares.reduce((n, m) => n + m.ahorro, 0), pares: pares.length, piezas: [...new Set([...pares.map((m) => m.productoId), BOMBILLA])], sugerencia };
}

export interface SugerenciaCombo {
  key: string;
  combo: string;
  falta: PiezaGrabable["id"];
  precio: number;
  paga: number;
  /** El precio cambia con la forma que elija. */
  desde: boolean;
}

/**
 * Combo Ruta (termo + mate + bombilla) y Combo Asador (tabla + cuchillo), armados con piezas sueltas (Santi, 2026-12-24):
 * se descuenta el ahorro y, si falta una sola pieza, el carrito la recomienda. `matesJuntos`: los mates que ya van con su bombilla.
 */
export function combosDeGrabados(lineas: { key: string; productoId: string; cantidad: number }[], matesJuntos: number) {
  const descuentos: { promoId: string; texto: string; monto: number; piezas: string[]; envioGratis: false }[] = [];
  const sugerencias: SugerenciaCombo[] = [];
  const cuantas = (id: PiezaGrabable["id"]) => {
    const n = lineas.filter((l) => l.productoId === idGrabado(pieza(id))).reduce((s, l) => s + l.cantidad, 0);
    return id === "mate-bombilla" ? n + matesJuntos : n;
  };
  const idsDe = (id: PiezaGrabable["id"]) => (id === "mate-bombilla" ? [id, "mate" as const, "mate-metal" as const, "bombilla" as const] : [id]).map((x) => idGrabado(pieza(x)));
  for (const c of combosGrabados) {
    if (c.arma.length !== 2 || !c.ahorro) continue;
    const [a, b] = c.arma.map(cuantas);
    const veces = Math.min(a, b);
    if (veces) descuentos.push({ promoId: `combo-${c.id}`, texto: `${c.nombre}${veces > 1 ? ` × ${veces}` : ""}`, monto: c.ahorro * veces, piezas: c.arma.flatMap(idsDe), envioGratis: false });
    if (a === b) continue;
    const [tiene, falta] = a > b ? c.arma : [c.arma[1], c.arma[0]];
    const p = pieza(falta);
    // Con un mate o una bombilla sueltos ya se recomienda lo que les falta (mateYBombilla).
    if (falta === "mate-bombilla" && lineas.some((l) => idsDe(falta).includes(l.productoId))) continue;
    const linea = lineas.filter((l) => idsDe(tiene).includes(l.productoId)).pop();
    if (linea && p.precio !== null) sugerencias.push({ key: linea.key, combo: c.nombre, falta, precio: precioSeparado(p, p.formas?.find((f) => f.precio === p.precio)?.id) ?? p.precio, paga: p.precio - c.ahorro, desde: !!p.formas });
  }
  return { descuentos, sugerencias };
}

/** El mismo grabado del mate, para la bombilla: el primer texto si entra en un renglón. null si no hay (o es una imagen). */
export function bombillaIgual(opcion = "") {
  const p = pieza("bombilla");
  const partes = opcion.split(SEP);
  const texto = partes.map((x) => LADOS.map((l) => `${estudioGrabados.pasos[l]}: `).find((m) => x.startsWith(m)) && x.slice(x.indexOf(": ") + 2)).find(Boolean);
  if (!texto || texto === IMAGEN || texto.includes(RENGLON) || texto.length > topeDe(p, "adelante")) return null;
  const letra = letrasChapita.find((f) => `${LETRA}${f.nombre}` === partes[partes.length - 1]) ?? letrasChapita[0];
  return { texto, letra: letra.id, productoId: BOMBILLA, opcion: textoGrabadoPieza(p, { forma: "", color: p.colores[0].id, letra: letra.id, caras: { adelante: [texto], atras: [] } }) };
}

/** Cuántas imágenes propias lleva el grabado. */
export const imagenesEn = (opcion = "") => opcion.split(SEP).filter((x) => x.endsWith(`: ${IMAGEN}`)).length;

/** Los dibujos originales de las ediciones que lleva, para quien graba. */
function disenosEn(opcion = "") {
  const sitio = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://sanzo-web.vercel.app")).replace(/\/+$/, "");
  return opcion.split(SEP).flatMap((x) => {
    const e = leerDiseno(x.slice(x.indexOf(": ") + 2));
    if (!e) return [];
    return [
      { pieza: `Diseño ${e.diseno.nombre}`, url: sitio + archivoDiseno(e.diseno.id) },
      ...(e.marco.caja ? [{ pieza: `Marco ${e.marco.nombre}`, url: sitio + archivoDiseno(`marco-${e.marco.id}`) }] : []),
    ];
  });
}

/** Lo que hay que mirar para grabar esta línea. Sin link = no se pudo subir. */
export function imagenesDeLinea(l: Pick<LineaCarrito, "productoId" | "opcion" | "imagen" | "imagenAtras" | "guia" | "originales">): { pieza: string; url: string }[] {
  if (esGrabado(l.productoId)) {
    const n = imagenesEn(l.opcion);
    return [
      { pieza: "Así queda", url: l.guia ?? "" },
      ...Array.from({ length: n }, (_, i) => ({ pieza: n > 1 ? `Imagen ${i + 1}` : "Imagen del cliente", url: l.originales?.[i] ?? "" })),
      ...disenosEn(l.opcion),
    ];
  }
  return [
    ...(l.imagen ? [{ pieza: l.imagenAtras ? "Chapita adelante" : "Chapita", url: l.imagen }] : []),
    ...(l.imagenAtras ? [{ pieza: "Chapita atrás", url: l.imagenAtras }] : []),
  ];
}

/** Falta la imagen de alguna pieza grabada: se la pedimos por WhatsApp en /gracias. */
export const faltaImagen = (l: LineaCarrito) => !esChapita(l.productoId) && esGrabado(l.productoId) && imagenesDeLinea(l).slice(1).some((x) => !x.url);
