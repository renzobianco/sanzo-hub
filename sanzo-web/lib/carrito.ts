import { chapita, getProducto, kit, ofertaChapita, promoKits, transferencia, type Producto } from "@/data/products";
import { elementosDe, esChapita, extraPorElementos, llevaChapita, regaloKitVigente, normalizarOpcionChapita, normalizarOpcionComboChapita, precioChapita } from "./chapita";
import { combosDeGrabados, leerLineaGrabado, mateYBombilla, type SugerenciaCombo, type SugerenciaMate } from "./grabado";
import { envioInfo, puntoRetiro, retiro, zonaPorCP, zonaPorProvincia, type Entrega, type PuntoRetiro, type TipoEntrega, type ZonaEnvio } from "@/data/envios";
import { clavePersonalizacion, normalizarPersonalizacion, precioPersonalizacion, type Personalizacion } from "./personalizacion";
import { armables, calcularPromos, type DescuentoAplicado, type Sugerencia } from "./promos";
import { aceptaTallesPorPieza, armarOpcion, opcionesValidas, piezasConColor, porSeparadoDe } from "./combos";

export interface LineaCarrito {
  key: string;
  productoId: string;
  /** Valor de la opción elegida (talle o color), si aplica. */
  opcion?: string;
  /** Pieza con el nombre del perro, si la personalizó. */
  personalizacion?: Personalizacion;
  /** Chapita: la imagen que subió para grabar (link público de Supabase Storage). Va con el pedido y se ve en el Hub. */
  imagen?: string;
  /** Chapita grabada atrás con imagen: la de atrás (la de adelante va en `imagen`). */
  imagenAtras?: string;
  /** Piezas de Grabados: la imagen "Así queda" (con el tamaño y el lugar que eligió) y las imágenes originales que subió. */
  guia?: string;
  originales?: string[];
  /** Fotito del diseño en 3D para el carrito. Queda en el navegador, no va con el pedido. */
  miniatura?: string;
  cantidad: number;
}

/** Para calcular el envío: la provincia manda; si no hay, el código postal. */
export interface Ubicacion {
  provincia: string;
  cp: string;
  entrega: Entrega;
  /** Si retira en persona: dónde (`retiro.puntos`). */
  puntoRetiro?: string;
}

/** La provincia manda; en la de Buenos Aires el código postal dice si es GBA (AMBA) o interior. */
export function zonaDeUbicacion(u: Ubicacion) {
  return u.provincia ? zonaPorProvincia(u.provincia, u.cp) : zonaPorCP(u.cp);
}

export type EstadoEnvio =
  | { tipo: "gratis" }
  | { tipo: "sin-zona" }
  | { tipo: "cotizar"; zona: ZonaEnvio; entrega: TipoEntrega }
  | { tipo: "precio"; zona: ZonaEnvio; entrega: TipoEntrega; monto: number }
  | { tipo: "retiro"; punto: PuntoRetiro };

export interface LineaResuelta extends LineaCarrito {
  producto: Producto;
  /** Precio por unidad, con la personalización incluida. */
  unitario: number;
  subtotal: number;
  /** Combo de Grabados: lo que saldría comprando cada cosa sola. */
  separado?: number | null;
}

export interface Totales {
  lineas: LineaResuelta[];
  unidades: number;
  subtotal: number;
  /** Combos armados con piezas sueltas (se restan del subtotal). */
  descuentos: DescuentoAplicado[];
  ahorro: number;
  /** Combos a medio armar: qué piezas faltan. */
  sugerencias: Sugerencia[];
  /** Mate sin bombilla, o al revés. */
  sugerenciaMate: SugerenciaMate | null;
  /** Combos de Grabados a los que les falta una pieza. */
  sugerenciasGrabados: SugerenciaCombo[];
  envio: EstadoEnvio;
  /** Total con promos y envío; si el envío no tiene precio, no lo suma. */
  total: number;
  contieneKit: boolean;
  /** Cuánto falta para el envío gratis por monto (null si no aplica). */
  faltaParaGratis: number | null;
}

export const MAX_CANTIDAD = 10;

export function claveLinea(productoId: string, opcion?: string, personalizacion?: Personalizacion, imagen?: string, imagenAtras?: string) {
  let base = opcion ? `${productoId}__${opcion}` : productoId;
  if (imagen) base += `__${imagen.slice(-24)}`;
  if (imagenAtras) base += `__a${imagenAtras.slice(-24)}`;
  return personalizacion ? `${base}__${clavePersonalizacion(personalizacion)}` : base;
}

/** Descarta líneas de productos que ya no existen o no se pueden comprar. */
export function resolverLineas(lineas: LineaCarrito[]): LineaResuelta[] {
  const out: LineaResuelta[] = [];
  for (const l of lineas) {
    const cantidad = Math.min(MAX_CANTIDAD, Math.max(1, Math.floor(l.cantidad) || 1));
    // Termo, mates, tabla… (lib/grabado.ts): el precio sale de la forma y de lo que lleva grabado.
    const grabado = leerLineaGrabado(l.productoId, l.opcion);
    if (grabado) {
      const unitario = grabado.producto.precio! + grabado.extra;
      out.push({ ...l, personalizacion: undefined, opcion: grabado.opcion, cantidad, producto: grabado.producto, unitario, subtotal: unitario * cantidad, separado: grabado.separado });
      continue;
    }
    let producto = getProducto(l.productoId);
    if (!producto || producto.precio === null || !producto.disponible) continue;
    // La chapita lleva el grabado en la opción ("Huesito · KALA"): se revisa aparte.
    let opcion = l.opcion;
    let extra = 0;
    if (esChapita(producto.id)) {
      const limpia = normalizarOpcionChapita(l.opcion);
      if (!limpia) continue;
      opcion = limpia;
      extra = extraPorElementos(elementosDe(limpia));
      // La XXL sale distinto.
      const precio = precioChapita(limpia);
      if (precio === null) continue;
      if (precio !== producto.precio) producto = { ...producto, precio };
    } else if (llevaChapita(producto)) {
      // Combo con chapita: talle + grabado ("M · Corazón · Coco").
      const limpia = normalizarOpcionComboChapita(producto, l.opcion);
      if (!limpia) continue;
      opcion = limpia;
      // La primera parte es el talle: el grabado arranca en la segunda.
      extra = extraPorElementos(elementosDe(limpia.slice(limpia.indexOf(" · ") + 3)));
    } else {
      const validas = opcionesValidas(producto);
      if (validas && (!l.opcion || !validas.includes(l.opcion))) continue;
    }
    // Personalización que ya no es válida (ej. se sacó un estilo): mejor no vender algo distinto a lo pedido.
    const personalizacion = l.personalizacion ? normalizarPersonalizacion(producto, l.personalizacion) : undefined;
    if (personalizacion === null) continue;
    const unitario = producto.precio! + (personalizacion ? precioPersonalizacion(producto, personalizacion) : 0) + extra;
    out.push({ ...l, opcion, personalizacion, cantidad, producto, unitario, subtotal: unitario * cantidad });
  }
  return out;
}

/**
 * Reglas:
 * - Combos armados (lib/promos.ts): si el carrito tiene todas las piezas de un combo o del kit,
 *   se descuenta lo que se ahorra frente a comprarlas sueltas.
 * - Envío: si el carrito tiene un producto con envío gratis (el kit), o lo que se paga por los
 *   productos llega a `envioInfo.gratisDesde`, el envío es $0 para todo el pedido.
 */
export function calcularTotales(lineas: LineaCarrito[], ubicacion: Ubicacion): Totales {
  const resueltas = resolverLineas(lineas);
  const subtotal = resueltas.reduce((s, l) => s + l.subtotal, 0);
  const unidades = resueltas.reduce((s, l) => s + l.cantidad, 0);
  let contieneKit = resueltas.some((l) => l.producto.envioGratis);

  const porProducto: Record<string, number> = {};
  for (const l of resueltas) porProducto[l.productoId] = (porProducto[l.productoId] ?? 0) + l.cantidad;
  const combosEnCarrito = resueltas.filter((l) => l.producto.tipo === "combo" || l.producto.tipo === "kit").map((l) => l.productoId);
  const { descuentos, sugerencias } = calcularPromos(porProducto, combosEnCarrito);
  descuentos.push(...descuentosChapitas(resueltas));
  const mates = mateYBombilla(resueltas);
  if (mates.ahorro) descuentos.push({ promoId: "mate-bombilla", texto: `Combo mate y bombilla${mates.pares > 1 ? ` × ${mates.pares}` : ""}`, monto: mates.ahorro, piezas: mates.piezas, envioGratis: false });
  const deGrabados = combosDeGrabados(resueltas, mates.pares);
  descuentos.push(...deGrabados.descuentos);
  const porKits = descuentoKits(resueltas);
  if (porKits) descuentos.push(porKits);
  const ahorro = descuentos.reduce((s, d) => s + d.monto, 0);
  // Kit armado con piezas sueltas: viaja gratis igual que el kit.
  if (descuentos.some((d) => d.envioGratis)) contieneKit = true;
  const productos = subtotal - ahorro;

  let envio: EstadoEnvio;
  const umbral = envioInfo.gratisDesde;
  const llegaAlMonto = umbral !== null && productos >= umbral;
  const faltaParaGratis = umbral !== null && !contieneKit && !llegaAlMonto && productos > 0 ? umbral - productos : null;

  if (ubicacion.entrega === "retiro" && retiro.activo) {
    envio = { tipo: "retiro", punto: puntoRetiro(ubicacion.puntoRetiro) };
  } else if (contieneKit || llegaAlMonto) {
    envio = { tipo: "gratis" };
  } else {
    const zona = zonaDeUbicacion(ubicacion);
    const entrega: TipoEntrega = ubicacion.entrega === "retiro" ? "domicilio" : ubicacion.entrega;
    const monto = zona?.precio[entrega];
    if (!zona) envio = { tipo: "sin-zona" };
    else if (monto == null) envio = { tipo: "cotizar", zona, entrega };
    else envio = { tipo: "precio", zona, entrega, monto };
  }

  const total = productos + (envio.tipo === "precio" ? envio.monto : 0);
  return { lineas: resueltas, unidades, subtotal, descuentos, ahorro, sugerencias, sugerenciaMate: mates.sugerencia, sugerenciasGrabados: deGrabados.sugerencias, envio, total, contieneKit, faltaParaGratis };
}

/** `promoKits`: cada 3 Kits Completos en el carrito (cualquier talle), los 3 salen `promoKits.precio`. Sin la personalización, que va aparte. */
/**
 * Lo que salen los 3 kits en el carrito (precio de Mercado Pago): `promoKits.precio` es el de transferencia,
 * así que se le suma lo que después descuenta la transferencia (3%) → con transferencia quedan $170.000 justos.
 */
export function precioPackKits() {
  const d = transferencia.activo ? transferencia.descuento : 0;
  return Math.round(promoKits.precio / (1 - d));
}

export function ahorroKits(lineas: LineaResuelta[]) {
  const porLinea: Record<string, number> = {};
  if (!promoKits.activa || kit.precio === null) return { total: 0, porLinea };
  const deKit = lineas.filter((l) => l.productoId === kit.id);
  const kits = deKit.reduce((s, l) => s + l.cantidad, 0);
  const total = Math.max(0, kit.precio * promoKits.cantidad - precioPackKits()) * Math.floor(kits / promoKits.cantidad);
  if (!total) return { total: 0, porLinea };
  // Repartido entre las líneas del kit (distintos talles) según cuántos tiene cada una; la última se lleva el redondeo.
  let repartido = 0;
  deKit.forEach((l, i) => {
    const monto = i === deKit.length - 1 ? total - repartido : Math.round((total * l.cantidad) / kits);
    porLinea[l.key] = monto;
    repartido += monto;
  });
  return { total, porLinea };
}

function descuentoKits(lineas: LineaResuelta[]): DescuentoAplicado | null {
  const { total } = ahorroKits(lineas);
  if (!total) return null;
  return { promoId: "descuento-kits", texto: promoKits.texto, monto: total, piezas: [], envioGratis: false, directo: true };
}

/**
 * Ahorro en chapitas, por línea (key → monto) y en total:
 * - 3x2 (Combo Manada): cada 3 chapitas del carrito (cualquier forma y grabado), una va de regalo → 3 chapitas = $16.000.
 * - Las que no completan un trío, sumadas a otra compra, salen `ofertaChapita.precio` (hoy igual al de lista, $8.000).
 * - La 7ma chapita (2 tríos + UNA sola suelta que paga) sale a mitad de precio (`ofertaChapita.extraManada`).
 * Los descuentos son sobre la chapita sola: los elementos de más del grabado se pagan siempre.
 * No se pisan: una chapita del trío no baja además a $6.000 (Santino, 2026-10-30: "tendría que aparecer 16").
 * Las chapitas van a precio de lista en la línea; el ahorro se resta aparte (y la línea lo muestra tachado).
 */
export function ahorroChapitas(lineas: LineaResuelta[]) {
  const porLinea: Record<string, number> = {};
  /** Por línea: cuántas entran en el Combo Manada y cuántas quedan sueltas (con su ahorro). */
  const reparto: Record<string, { enManada: number; sueltas: number; ahorroSueltas: number }> = {};
  // Orden estable: con el mismo precio, las primeras del carrito arman el combo.
  const unidades = lineas
    .filter((l) => esChapita(l.productoId))
    .flatMap((l) => Array.from({ length: l.cantidad }, () => ({ key: l.key, precio: l.producto.precio ?? 0, conExtra: l.unitario })))
    .sort((a, b) => b.precio - a.precio);
  // Black Friday: una chapita de regalo por cada kit (van primero y no entran en el 3x2).
  const kits = regaloKitVigente() ? lineas.filter((l) => l.producto.tipo === "kit").reduce((s, l) => s + l.cantidad, 0) : 0;
  const deRegalo = Math.min(kits, unidades.length);
  const enTrios = ofertaChapita.tresPorDos.activa ? deRegalo + Math.floor((unidades.length - deRegalo) / 3) * 3 : deRegalo;
  const conOtraCompra = lineas.some((l) => !esChapita(l.productoId));
  // Chapita extra a mitad de precio: la 7ma (2 Combos Manada + UNA suelta que paga).
  const extra = ofertaChapita.extraManada;
  const conExtra = extra.activa && enTrios - deRegalo >= extra.desdeCombos * 3 && unidades.length - enTrios === 1;
  let tresPorDos = 0;
  let mitad = 0;
  let mitadKey: string | undefined;
  let conCompra = 0;
  let regaloKit = 0;
  let listaManada = 0;
  unidades.forEach((u, i) => {
    const r = (reparto[u.key] ??= { enManada: 0, sueltas: 0, ahorroSueltas: 0 });
    let monto = 0;
    if (i < deRegalo) {
      // Se muestra como suelta, tachada y a $0.
      r.sueltas++;
      // La de regalo es la común: si eligió la XXL, paga la diferencia.
      regaloKit += monto = Math.min(u.precio, chapita.precio ?? u.precio);
      r.ahorroSueltas += monto;
    } else if (i < enTrios) {
      r.enManada++;
      listaManada += u.conExtra;
      if ((i - deRegalo) % 3 === 2) tresPorDos += monto = u.precio;
    } else if (conExtra) {
      r.sueltas++;
      mitad += monto = Math.round(u.precio * extra.descuento);
      r.ahorroSueltas += monto;
      mitadKey = u.key;
    } else {
      r.sueltas++;
      if (conOtraCompra) {
        conCompra += monto = Math.max(0, (chapita.precio ?? 0) - ofertaChapita.precio);
        r.ahorroSueltas += monto;
      }
    }
    if (monto) porLinea[u.key] = (porLinea[u.key] ?? 0) + monto;
  });
  // Con al menos un trío, el carrito las junta en una línea "Combo Manada" (como los otros combos) y las sueltas siguen aparte.
  // Va acá también lo que baja cada línea del kit con el descuento de 3 kits, para que la línea muestre lo que paga.
  const kitsPorLinea = ahorroKits(lineas).porLinea;
  return { porLinea, reparto, tresPorDos, conCompra, mitad, mitadKey, regaloKit, deRegalo, unidades: unidades.length, enManada: enTrios - deRegalo, listaManada, agrupadas: enTrios - deRegalo > 0, kitsPorLinea };
}

function descuentosChapitas(lineas: LineaResuelta[]): DescuentoAplicado[] {
  const { tresPorDos, conCompra, mitad, regaloKit } = ahorroChapitas(lineas);
  const out: DescuentoAplicado[] = [];
  if (regaloKit) out.push({ promoId: "chapita-regalo-kit", texto: ofertaChapita.regaloKit.texto, monto: regaloKit, piezas: [chapita.id], envioGratis: false });
  if (tresPorDos) out.push({ promoId: "chapitas-3x2", texto: ofertaChapita.tresPorDos.texto, monto: tresPorDos, piezas: [chapita.id], envioGratis: false });
  if (mitad) out.push({ promoId: "chapita-extra-manada", texto: ofertaChapita.extraManada.texto, monto: mitad, piezas: [chapita.id], envioGratis: false, directo: true });
  if (conCompra) out.push({ promoId: "chapita-con-compra", texto: ofertaChapita.textoConCompra, monto: conCompra, piezas: [chapita.id], envioGratis: false });
  return out;
}

export type AhorroChapitas = ReturnType<typeof ahorroChapitas>;

/**
 * Lo que muestra cada línea del carrito: cuántas unidades, el precio de lista (tachado si es mayor) y lo que se paga.
 * Combos y kit: lista = las piezas por separado. Chapitas que entran en el Combo Manada no van acá (cantidad 0):
 * se muestran juntas en la línea del combo.
 */
export function precioDeLinea(l: LineaResuelta, ch: AhorroChapitas) {
  if (esChapita(l.productoId)) {
    const r = ch.reparto[l.key];
    if (!ch.agrupadas || !r) return { cantidad: l.cantidad, lista: l.subtotal, paga: l.subtotal - (ch.porLinea[l.key] ?? 0) };
    const lista = l.unitario * r.sueltas;
    return { cantidad: r.sueltas, lista, paga: lista - r.ahorroSueltas };
  }
  const separado = l.separado ?? porSeparadoDe(l.producto);
  const extra = l.unitario - (l.producto.precio ?? 0);
  const lista = separado !== null ? (separado + extra) * l.cantidad : l.subtotal;
  return { cantidad: l.cantidad, lista, paga: l.subtotal - (ch.kitsPorLinea[l.key] ?? 0) };
}

/** Todo lo que ahorra en el pedido: combos frente a las piezas sueltas, 3x2 y demás descuentos. */
export function ahorroTotal(t: Totales) {
  const ch = ahorroChapitas(t.lineas);
  const enCombos = t.lineas
    .filter((l) => !esChapita(l.productoId))
    .reduce((s, l) => {
      const p = precioDeLinea(l, ch);
      return s + (p.lista - p.paga);
    }, 0);
  // El descuento de 3 kits ya está en las líneas (enCombos): no se cuenta dos veces.
  return enCombos + t.ahorro - ahorroKits(t.lineas).total;
}

/** Cuántas chapitas sueltas hay en el carrito (para avisar cuando falta una para el 3x2). */
export function chapitasEnCarrito(lineas: LineaResuelta[]) {
  return lineas.filter((l) => esChapita(l.productoId)).reduce((s, l) => s + l.cantidad, 0);
}

/** Combos del carrito que entran enteros en `destino` (más chicos que él), sin pisarse entre sí. */
function combosQueEntran(lineas: LineaCarrito[], destino: Producto) {
  const usadas: { linea: LineaCarrito; combo: Producto }[] = [];
  const cubiertas = new Set<string>();
  const candidatos = lineas
    .filter((l) => l.cantidad > 0 && l.productoId !== destino.id)
    .map((linea) => ({ linea, combo: getProducto(linea.productoId) }))
    .filter(
      (c): c is { linea: LineaCarrito; combo: Producto } =>
        !!c.combo &&
        (c.combo.tipo === "combo" || c.combo.tipo === "kit") &&
        c.combo.incluye.length < destino.incluye.length &&
        c.combo.incluye.every((id) => destino.incluye.includes(id)) &&
        // Los de colores (gorra/piluso) no se desarman: no entran en otro.
        piezasConColor(c.combo).length === 0,
    )
    .sort((a, b) => b.combo.incluye.length - a.combo.incluye.length);
  for (const c of candidatos) {
    if (c.combo.incluye.some((id) => cubiertas.has(id))) continue;
    c.combo.incluye.forEach((id) => cubiertas.add(id));
    usadas.push(c);
  }
  return { usadas, cubiertas };
}

/**
 * Junta lo del carrito en combos:
 * - piezas sueltas que completan un combo (o el kit) → una sola línea del combo
 *   ("Combo Aventura", no "Arnés + Correa + Poo bag");
 * - un combo + las piezas que le faltan para uno más grande → el más grande
 *   (Combo Aventura + collar, moño y bandana → Kit completo).
 * Talle y colores salen de lo que se junta. No lo arma si no se puede juntar en uno
 * (talles o personalizaciones distintas): ahí quedan sueltas con el descuento igual.
 * Devuelve las líneas nuevas y los ids de los combos que armó.
 */
export function armarCombos(lineas: LineaCarrito[]): { lineas: LineaCarrito[]; armados: string[] } {
  let out = lineas.map((l) => ({ ...l }));
  const armados: string[] = [];
  const lista = armables();

  for (let vuelta = 0; vuelta < 20; vuelta++) {
    let armo = false;
    for (const { combo, piezas } of lista) {
      const { usadas: deCombos, cubiertas } = combosQueEntran(out, combo);
      // Lo que no cubre un combo del carrito sale de piezas sueltas (la primera línea de cada una).
      const faltan = piezas.filter((p) => !cubiertas.has(p.id));
      const sueltas = faltan.map((p) => ({ p, l: out.find((l) => l.productoId === p.id && l.cantidad > 0) }));
      if (sueltas.some((s) => !s.l)) continue;
      const deSueltas = sueltas as { p: Producto; l: LineaCarrito }[];

      const talles = new Set([
        ...deSueltas.filter(({ p, l }) => p.opcion?.nombre === "Talle" && l.opcion).map(({ l }) => l.opcion!),
        // Color + talle ("Beige · M"): el talle es la segunda parte.
        ...deSueltas.filter(({ p, l }) => p.opcionTalle && l.opcion?.includes(" · ")).map(({ l }) => l.opcion!.split(" · ")[1]),
        ...deCombos.filter(({ combo: c, linea }) => c.opcion?.nombre === "Talle" && linea.opcion).map(({ linea }) => linea.opcion!.split(" · ")[0]),
      ]);
      // Talles distintos: no se juntan, salvo en el Combo Sol armado con gorra y piluso sueltos (cada una conserva su talle).
      const porPieza = talles.size > 1 && aceptaTallesPorPieza(combo) && deCombos.length === 0;
      if (talles.size > 1 && !porPieza) continue;
      const colores: Record<string, string> = {};
      const tallesPieza: Record<string, string> = {};
      for (const { p, l } of deSueltas) {
        if (p.opcion?.colores && l.opcion) colores[p.id] = l.opcion.split(" · ")[0];
        if (p.opcionTalle && l.opcion?.includes(" · ")) tallesPieza[p.id] = l.opcion.split(" · ")[1];
      }
      const talle = [...talles][0] ?? "";
      const opcion = (piezasConColor(combo).length ? armarOpcion(combo, talle, colores, porPieza ? tallesPieza : undefined) : talle) || undefined;
      const validas = opcionesValidas(combo);
      if (validas && (!opcion || !validas.includes(opcion))) continue;

      const ls = [...deSueltas.map((s) => s.l), ...deCombos.map((c) => c.linea)];
      const claves = new Set(ls.map((l) => clavePersonalizacion(l.personalizacion)));
      if (claves.size > 1) continue;
      const pers = ls[0].personalizacion ? normalizarPersonalizacion(combo, ls[0].personalizacion) : undefined;
      if (pers === null) continue;

      const key = claveLinea(combo.id, opcion, pers);
      const existe = out.find((l) => l.key === key);
      // Ese combo ya está en el máximo: las piezas quedan sueltas (si no, desaparecían del carrito).
      if (existe && existe.cantidad >= MAX_CANTIDAD) continue;
      for (const l of ls) l.cantidad -= 1;
      out = out.filter((l) => l.cantidad > 0);
      if (existe) existe.cantidad += 1;
      else out.push({ key, productoId: combo.id, opcion, personalizacion: pers, cantidad: 1 });
      armados.push(combo.id);
      armo = true;
      break; // vuelve a empezar: el kit tiene prioridad sobre los combos
    }
    if (!armo) break;
  }
  return { lineas: armados.length ? out : lineas, armados };
}
