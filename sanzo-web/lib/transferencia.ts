import { transferencia } from "@/data/products";
import type { Totales } from "./carrito";

export type MedioPago = "mp" | "transferencia" | "efectivo";

/** Descuento por pagar con transferencia, en pesos redondos (así el monto a transferir es fácil de copiar). */
export function descuentoTransferencia(t: Pick<Totales, "total">) {
  return transferencia.activo ? Math.round(t.total * transferencia.descuento) : 0;
}

/** Lo que paga con transferencia: total (con envío) menos el descuento. */
export function totalTransferencia(t: Pick<Totales, "total">) {
  return t.total - descuentoTransferencia(t);
}

/** La transferencia se ofrece solo con la cuenta cargada (sin los valores de ejemplo). */
export function transferenciaLista() {
  const c = transferencia.cuenta;
  return transferencia.activo && !!(c.alias || c.cbu) && !c.alias.startsWith("COMPLETAR");
}
