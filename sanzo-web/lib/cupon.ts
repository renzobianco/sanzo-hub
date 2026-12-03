import type { Totales } from "./carrito";

/**
 * Código de descuento por mandar foto o reseña: 10% en la próxima compra (sobre los productos, no el envío).
 * Cada cliente tiene el suyo: GRACIAS- + el número de su pedido anterior (ej. GRACIAS-58R1MA). Sirve una sola vez
 * y solo si el Hub lo activó (cuando mandó la foto o la reseña). Lo valida el servidor: ver lib/hub.ts (validarCupon).
 */
export const CUPON = { pct: 0.1, prefijo: "GRACIAS-" } as const;

/** "gracias-58r1ma " → "GRACIAS-58R1MA"; null si no tiene la forma de un código nuestro. */
export function normalizarCupon(codigo: string): string | null {
  const c = String(codigo || "").trim().toUpperCase().replace(/\s+/g, "");
  return /^GRACIAS-[A-Z0-9]{4,10}$/.test(c) ? c : null;
}

/** Número del pedido que generó el código (GRACIAS-58R1MA → SZ-58R1MA). */
export const pedidoDelCupon = (codigo: string) => `SZ-${codigo.slice(CUPON.prefijo.length)}`;

/** Código que le corresponde a un pedido (SZ-58R1MA → GRACIAS-58R1MA). */
export const cuponDelPedido = (numero: string) => `${CUPON.prefijo}${numero.replace(/^SZ-/, "")}`;

/** Totales con el código aplicado: un descuento más, del 10% de lo que se paga por los productos. */
export function aplicarCupon(t: Totales, codigo: string | null | undefined): Totales {
  if (!codigo) return t;
  const productos = t.subtotal - t.ahorro;
  const monto = Math.round(productos * CUPON.pct);
  if (monto <= 0) return t;
  return {
    ...t,
    descuentos: [...t.descuentos, { promoId: "cupon", texto: `Código ${codigo} (${Math.round(CUPON.pct * 100)}% OFF)`, monto, piezas: [], envioGratis: false, directo: true }],
    ahorro: t.ahorro + monto,
    total: t.total - monto,
  };
}
