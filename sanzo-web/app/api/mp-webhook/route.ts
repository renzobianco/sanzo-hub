import { NextResponse } from "next/server";
import { avisarAlCelular } from "@/lib/aviso";
import { formatearPrecio } from "@/lib/formato";
import { aplicarPedidoEnHub, estadoPedidoEnHub, hubActivo, leerPedidoEnHub, type PagoMP } from "@/lib/hub";
import { mandarConfirmacionAlCliente } from "@/lib/mailCliente";
import { waitUntil } from "@vercel/functions";
import { enviarCompraMeta } from "@/lib/meta/capi";

export const runtime = "nodejs";

// Aviso de Mercado Pago (notification_url de la preferencia). No se confía en lo que llega:
// con el id se consulta el pago a MP con nuestro token y de ahí sale el estado real.
// Responder con error hace que MP reintente más tarde.

interface PagoAPI {
  id: number;
  status: string;
  status_detail: string;
  external_reference: string | null;
  transaction_amount: number;
  payment_method_id: string;
  date_approved: string | null;
  date_created: string;
  // Lo que MP efectivamente liberó después de su comisión (y de la de la cuota, si la hay).
  transaction_details?: { net_received_amount?: number };
}

/** Estado del pedido según el estado del pago en MP. null → no cambia nada. */
function estadoPorPago(status: string) {
  if (status === "approved") return "pagado" as const;
  if (status === "pending" || status === "in_process" || status === "authorized") return "pendiente_pago" as const;
  if (status === "rejected" || status === "cancelled") return "rechazado" as const;
  return null; // refunded / charged_back: se resuelve a mano en el Hub.
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const body = (await req.json().catch(() => ({}))) as { type?: string; topic?: string; data?: { id?: string | number } };
  const tipo = body.type ?? body.topic ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const id = body.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id");
  if (tipo !== "payment" || !id || !process.env.MP_ACCESS_TOKEN || !hubActivo()) return NextResponse.json({ ok: true });

  const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(String(id))}`, {
    headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` },
  });
  if (res.status === 404) return NextResponse.json({ ok: true });
  if (!res.ok) {
    console.error(`[mp-webhook] No se pudo leer el pago ${id}: ${res.status}`);
    return NextResponse.json({ ok: false }, { status: 502 });
  }
  const p = (await res.json()) as PagoAPI;
  const numero = p.external_reference;
  const estado = estadoPorPago(p.status);
  if (!numero || !estado) return NextResponse.json({ ok: true });

  // Comisión real: lo que MP se quedó, según su propia liquidación del pago (no una estimación por %).
  const netoMP = p.transaction_details?.net_received_amount;
  const comisionReal = typeof netoMP === "number" ? Math.max(0, p.transaction_amount - netoMP) : undefined;

  const pago: PagoMP = {
    id: String(p.id),
    estado: p.status,
    detalle: p.status_detail,
    monto: p.transaction_amount,
    medio: p.payment_method_id,
    fecha: p.date_approved ?? p.date_created,
    ...(comisionReal !== undefined && { comisionReal }),
  };
  try {
    const r = estado === "pagado" ? await aplicarPedidoEnHub(numero, pago) : await estadoPedidoEnHub(numero, estado, pago);
    // Primera vez que se aprueba: aviso al celular (los reintentos de MP dan "ya_aplicado").
    if (estado === "pagado" && r === "ok") {
      await avisarAlCelular(`Pago aprobado ${numero}`, `Mercado Pago aprobó ${formatearPrecio(p.transaction_amount)}. Ya pasó a ventas en el Hub.`, "pago");
      // Mail de confirmación al cliente (una sola vez: los reintentos no entran acá).
      const pedido = await leerPedidoEnHub(numero).catch((err) => (console.error(`[mp-webhook] No se pudo leer el pedido ${numero}`, err), null));
      if (pedido) await mandarConfirmacionAlCliente(pedido);
      // Compra para Meta (API de Conversiones), después del pedido y el mail. No demora la respuesta a MP ni tira error.
      if (pedido) waitUntil(enviarCompraMeta(numero, { pedido, fecha: p.date_approved, cobrado: p.transaction_amount }));
    }
    if (estado === "pagado" && r === "monto_distinto")
      await avisarAlCelular(`Revisar pago ${numero}`, `Mercado Pago aprobó ${formatearPrecio(p.transaction_amount)} pero no coincide con el total del pedido. Revisalo en el Hub.`, "pago");
    if (r !== "ok" && r !== "ya_aplicado") console.warn(`[mp-webhook] Pedido ${numero} (pago ${p.id}, ${p.status}): ${r}`);
  } catch (err) {
    console.error(`[mp-webhook] No se pudo actualizar el pedido ${numero} en el Hub`, err);
    return NextResponse.json({ ok: false }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
