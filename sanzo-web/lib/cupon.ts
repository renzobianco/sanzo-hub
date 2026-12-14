import { codigosDescuento } from "@/data/products";
import { ahorroChapitas, type Totales } from "./carrito";

/**
 * Dos tipos de código de descuento (sobre los productos, no el envío):
 * - GRACIAS- + el número de su pedido anterior (ej. GRACIAS-58R1MA): 10% por mandar foto o reseña. Uno por cliente,
 *   sirve una sola vez y solo si el Hub lo activó. Lo valida el servidor: ver lib/hub.ts (validarCupon).
 * - Fijos (`codigosDescuento` en data/products.ts, ej. SANZO20): los usa cualquiera, con su % y productos excluidos.
 */
export const CUPON = { pct: 0.1, prefijo: "GRACIAS-" } as const;

/** Código fijo activo con ese nombre (ya normalizado), o undefined. */
export const codigoFijo = (c: string) => codigosDescuento.find((x) => x.activo && x.codigo === c);

/** "gracias-58r1ma " → "GRACIAS-58R1MA"; "sanzo20" → "SANZO20"; null si no tiene la forma de un código nuestro. */
export function normalizarCupon(codigo: string): string | null {
  const c = String(codigo || "").trim().toUpperCase().replace(/\s+/g, "");
  if (codigoFijo(c)) return c;
  return /^GRACIAS-[A-Z0-9]{4,10}$/.test(c) ? c : null;
}

/** % y exclusiones del código (los GRACIAS- valen 10% en todo). */
export function reglaCupon(codigo: string) {
  const f = codigoFijo(codigo);
  return f ? { pct: f.pct, excluir: f.excluir, aviso: f.aviso } : { pct: CUPON.pct, excluir: [] as string[], aviso: "" };
}

/** Número del pedido que generó el código (GRACIAS-58R1MA → SZ-58R1MA). */
export const pedidoDelCupon = (codigo: string) => `SZ-${codigo.slice(CUPON.prefijo.length)}`;

/** Código que le corresponde a un pedido (SZ-58R1MA → GRACIAS-58R1MA). */
export const cuponDelPedido = (numero: string) => `${CUPON.prefijo}${numero.replace(/^SZ-/, "")}`;

/**
 * Lo que se paga por los productos donde vale el código.
 * Sin exclusiones: todo lo que se paga por productos. Con exclusiones: se saca cada línea de un producto excluido
 * y las piezas sueltas que armaron un combo excluido (ej. collar + moño + bandana = Combo Estilo); a las chapitas
 * se les resta su 3x2 / 7ma a mitad, así el % va sobre lo que de verdad pagan.
 */
export function baseCupon(t: Totales, excluir: string[]) {
  const productos = t.subtotal - t.ahorro;
  if (!excluir.length) return productos;
  const ex = new Set(excluir);
  const piezasEnComboExcluido = new Set(t.descuentos.filter((d) => ex.has(d.promoId)).flatMap((d) => d.piezas));
  const ch = ahorroChapitas(t.lineas);
  let base = 0;
  for (const l of t.lineas) {
    if (ex.has(l.productoId) || piezasEnComboExcluido.has(l.productoId)) continue;
    base += l.subtotal - (ch.porLinea[l.key] ?? 0);
  }
  return Math.max(0, Math.min(base, productos));
}

/** Totales con el código aplicado: un descuento más, del % de lo que se paga por los productos donde vale. */
export function aplicarCupon(t: Totales, codigo: string | null | undefined): Totales {
  if (!codigo) return t;
  const { pct, excluir } = reglaCupon(codigo);
  const monto = Math.round(baseCupon(t, excluir) * pct);
  if (monto <= 0) return t;
  return {
    ...t,
    descuentos: [...t.descuentos, { promoId: "cupon", texto: `Código ${codigo} (${Math.round(pct * 100)}% OFF)`, monto, piezas: [], envioGratis: false, directo: true }],
    ahorro: t.ahorro + monto,
    total: t.total - monto,
  };
}
