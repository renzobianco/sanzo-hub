import { chapita, getProducto, ofertaChapita, type Producto } from "@/data/products";

/** Piezas del combo (individuales de `incluye`), en orden. */
export function piezasDe(combo: Producto): Producto[] {
  return combo.incluye.map(getProducto).filter((p): p is Producto => !!p);
}

/** Piezas del combo que se eligen por color (las que tienen `opcion.colores`, ej. gorra y piluso). */
export function piezasConColor(combo: Producto): Producto[] {
  if (combo.tipo !== "combo") return [];
  return piezasDe(combo).filter((p) => p.opcion?.colores);
}

/**
 * Texto de la opción que va al carrito: "S · Gorra Beige · Piluso Jade" (o solo "S").
 * Si las piezas van en talles distintos (gorra M y piluso S sueltas que se juntan en el Combo Sol):
 * "Gorra Océano talle M · Piluso Granate talle S".
 */
export function armarOpcion(combo: Producto, talle: string, colores: Record<string, string>, talles?: Record<string, string>) {
  const conColor = piezasConColor(combo);
  if (talles && new Set(conColor.map((p) => talles[p.id])).size > 1) {
    return conColor.map((p) => `${p.nombre} ${colores[p.id] ?? ""} talle ${talles[p.id]}`).join(" · ");
  }
  const partes = talle ? [talle] : [];
  for (const p of conColor) partes.push(`${p.nombre} ${colores[p.id] ?? ""}`.trim());
  return partes.join(" · ");
}

/** Combo cuyas piezas tienen todas color y talle propio (Combo Sol): se puede armar con talles distintos. */
export function aceptaTallesPorPieza(combo: Producto) {
  const conColor = piezasConColor(combo);
  return conColor.length > 0 && conColor.length === piezasDe(combo).length && conColor.every((p) => p.opcionTalle);
}

/** Color elegido de una pieza dentro de la opción del combo ("Gorra Océano" o "Gorra Océano talle M" → "Océano"). */
export function colorDePieza(pieza: Producto, opcion?: string) {
  const parte = opcion?.split(" · ").find((x) => x.startsWith(`${pieza.nombre} `));
  return parte?.slice(pieza.nombre.length + 1).replace(/ talle \S+$/, "");
}

/** Cómo se lee la opción en carrito, checkout, mail y Mercado Pago: "Talle S", "Gorra Beige · Piluso Jade". */
export function textoOpcion(producto: Producto, opcion?: string) {
  if (!opcion) return "";
  // Color + talle (gorra, piluso): "Color Beige · Talle M".
  if (producto.opcion && producto.opcionTalle && opcion.includes(" · ")) {
    const [c, t] = opcion.split(" · ");
    return `${producto.opcion.nombre} ${c} · Talle ${t}`;
  }
  // Combo Sol con cada pieza en su talle: ya dice todo ("Gorra Océano talle M · Piluso Granate talle S").
  if (producto.opcion && !producto.opcion.valores.includes(opcion.split(" · ")[0])) return opcion;
  return producto.opcion ? `${producto.opcion.nombre} ${opcion}` : opcion;
}

/** La opción como la ve el cliente. El tamaño de letra de entrada (120 %) no lo eligió nadie: confunde. En el pedido sigue estando, para grabar. */
export function opcionParaVer(texto: string) {
  const partes: string[] = [];
  let antes = "";
  // Dos textos del mismo lado de una pieza de Grabados: "Adelante: Abuelo Cacho, 2026" en vez de repetir "Adelante".
  for (const x of texto.replace(/ · Tamaño 120 %/g, "").replace(/Atrás: QR [A-Z2-9]{7}/g, "Atrás: QR con tus datos").split(" · ")) {
    const lado = /^(Adelante|Atrás|Mate|Bombilla): /.exec(x)?.[0] ?? "";
    if (lado && lado === antes) partes[partes.length - 1] += `, ${x.slice(lado.length)}`;
    else partes.push(x);
    antes = lado;
  }
  return partes.join(" · ");
}

/** Todas las opciones válidas del producto (para revisar el carrito). Sin opciones → null. */
export function opcionesValidas(producto: Producto): string[] | null {
  const conColor = piezasConColor(producto);
  if (!producto.opcion && conColor.length === 0) return null;
  // Color + talle: "Beige · M".
  if (producto.opcion && producto.opcionTalle) {
    return producto.opcion.valores.flatMap((c) => producto.opcionTalle!.valores.map((t) => `${c} · ${t}`));
  }
  let todas: string[][] = [producto.opcion ? producto.opcion.valores.map((v) => [v]) : [[]]].flat();
  for (const p of conColor) todas = todas.flatMap((t) => p.opcion!.valores.map((c) => [...t, `${p.nombre} ${c}`]));
  const validas = todas.map((t) => t.join(" · "));
  // Combo Sol con cada pieza en su talle (solo cuando los talles son distintos).
  if (aceptaTallesPorPieza(producto)) {
    let mixtas: { partes: string[]; talles: string[] }[] = [{ partes: [], talles: [] }];
    for (const p of conColor) {
      mixtas = mixtas.flatMap((m) =>
        p.opcion!.valores.flatMap((c) => p.opcionTalle!.valores.map((t) => ({ partes: [...m.partes, `${p.nombre} ${c} talle ${t}`], talles: [...m.talles, t] }))),
      );
    }
    for (const m of mixtas) if (new Set(m.talles).size > 1) validas.push(m.partes.join(" · "));
  }
  return validas;
}

/**
 * Foto de una pieza dentro del combo. Busca en `combo.fotosPiezas` primero "pieza:Color" y después "pieza";
 * si no hay, usa la foto de la pieza suelta (la del color elegido, si tiene).
 */
export function fotoDePieza(combo: Producto, pieza: Producto, color?: string): string | undefined {
  const propias = combo.fotosPiezas ?? {};
  if (color && propias[`${pieza.id}:${color}`]) return propias[`${pieza.id}:${color}`];
  if (propias[pieza.id]) return propias[pieza.id];
  const i = color ? pieza.opcion?.fotos?.[color] ?? 0 : 0;
  return pieza.imagenes[i] ?? pieza.imagenes[0];
}

/**
 * Cuánto sale el combo (o el kit) comprando las piezas por separado, o null si no conviene / no se puede calcular.
 * La chapita, sumada a otra compra, sale el precio de la oferta; en el Combo Manada (solo chapitas), el de la suelta.
 */
export function porSeparadoDe(combo: Producto): number | null {
  if (combo.tipo !== "combo" && combo.tipo !== "kit") return null;
  const sueltos = combo.incluye.map((id) => (id === chapita.id ? (combo.chapitas ? chapita.precio : ofertaChapita.precio) : getProducto(id)?.precio ?? null));
  if (combo.precio === null || sueltos.some((p) => p === null)) return null;
  const total = sueltos.reduce<number>((a, p) => a + (p ?? 0), 0);
  return total > combo.precio ? total : null;
}

/**
 * Foto del combo con los colores elegidos (Combo Sol: gorra y piluso juntos en la misma foto), o undefined.
 * Sale de `combo.fotosColores`, con clave "Océano + Granate" (los colores en el orden de las piezas).
 */
export function fotoDeColores(combo: Producto, opcion?: string): string | undefined {
  if (!combo.fotosColores || !opcion) return undefined;
  const colores = piezasConColor(combo).map((p) => colorDePieza(p, opcion));
  if (colores.some((c) => !c)) return undefined;
  return combo.fotosColores[colores.join(" + ")];
}

/** Fotos de las piezas de color con el color elegido (Combo Sol: la gorra y el piluso), o [] si no aplica. */
export function fotosPorColor(combo: Producto, opcion?: string): string[] {
  const piezas = piezasConColor(combo);
  if (piezas.length < 2 || !opcion) return [];
  return piezas.map((p) => {
    const color = colorDePieza(p, opcion);
    const i = color ? (p.opcion?.fotos?.[color] ?? 0) : 0;
    return p.imagenes[i] ?? p.imagenes[0];
  });
}
