import { sinSesion } from "@/lib/sesionHub";
import { NextResponse } from "next/server";
import { corsHub } from "@/lib/corsHub";
import { leerPedidoEnHub, marcarConfirmacionEnviada } from "@/lib/hub";
import { mandarConfirmacionAlCliente } from "@/lib/mailCliente";

export const runtime = "nodejs";

// El Hub llama acá cuando confirmás a mano un pedido pagado por transferencia: a esos no les avisa
// Mercado Pago, así que sin esto no les llegaba el mail. Para que nadie lo use para mandar mails
// cualquiera, solo sale al mail del pedido, solo si ya está confirmado y una sola vez.

export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHub(req, "POST, OPTIONS") });
}

export async function POST(req: Request) {
  const h = corsHub(req, "POST, OPTIONS");
  const no = await sinSesion(req, h);
  if (no) return no;
  const responder = (ok: boolean, error?: string, status = 200) => NextResponse.json({ ok, error }, { status, headers: h });
  const body = (await req.json().catch(() => ({}))) as { numero?: unknown };
  const numero = typeof body.numero === "string" ? body.numero.trim().slice(0, 40) : "";
  if (!numero) return responder(false, "Falta el pedido.", 400);
  try {
    const pedido = await leerPedidoEnHub(numero);
    if (!pedido) return responder(false, "No encontré ese pedido.", 404);
    if (pedido.medioPago !== "transferencia" || !pedido.aplicado) return responder(false, "Ese pedido no es una transferencia confirmada.", 409);
    if (pedido.mailConfirmacionAt) return responder(true);
    if (!pedido.cliente.email?.trim()) return responder(false, "El pedido no tiene mail.", 409);
    if (!(await mandarConfirmacionAlCliente(pedido))) return responder(false, "No se pudo mandar el mail.", 502);
    await marcarConfirmacionEnviada(numero);
    return responder(true);
  } catch (e) {
    console.error(`[confirmacion] ${numero}`, e);
    return responder(false, e instanceof Error ? e.message : "No se pudo mandar el mail.", 500);
  }
}
