import type { PedidoGuardado } from "./hub";

/** Cómo está el pago según el Hub. "sin_pago": Mercado Pago todavía no avisó nada de ese pedido. */
export type EstadoPago = "aprobado" | "pendiente" | "rechazado" | "sin_pago";
export type RespuestaEstadoPago = { ok: true; estado: EstadoPago } | { ok: false };

export function estadoDelPago(p: Pick<PedidoGuardado, "estado" | "aplicado" | "pago">): EstadoPago {
  if (p.aplicado || p.estado === "pagado") return "aprobado";
  // "revisar": la plata entró pero no coincide el monto. Lo vemos nosotros; que no pague otra vez.
  if (p.estado === "revisar") return "pendiente";
  if (p.estado === "rechazado") return "rechazado";
  if (p.estado === "pendiente_pago" && p.pago) return "pendiente";
  return "sin_pago";
}

/** Desde el navegador: estado real del pago. null si no se pudo consultar (sin conexión, demora, etc.). */
export async function consultarEstadoPago(numero: string): Promise<EstadoPago | null> {
  try {
    const res = await fetch(`/api/estado-pedido?pedido=${encodeURIComponent(numero)}`, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    const r = (await res.json()) as RespuestaEstadoPago;
    return r.ok ? r.estado : null;
  } catch {
    return null;
  }
}
