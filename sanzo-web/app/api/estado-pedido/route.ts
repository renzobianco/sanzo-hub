import { NextResponse } from "next/server";
import { leerPedidoEnHub } from "@/lib/hub";
import { estadoDelPago, type RespuestaEstadoPago } from "@/lib/estadoPago";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/estado-pedido?pedido=SZ-XXXXXX → { ok, estado }. Es el mismo estado que muestra el Hub (lo actualiza
 * /api/mp-webhook). Devuelve solo el estado: nada del cliente ni del pedido, porque el número no es secreto.
 */
export async function GET(req: Request) {
  const numero = new URL(req.url).searchParams.get("pedido") ?? "";
  const responder = (r: RespuestaEstadoPago, status = 200) => NextResponse.json(r, { status, headers: { "Cache-Control": "no-store" } });
  if (!/^SZ-[A-Z0-9]{1,10}$/.test(numero)) return responder({ ok: false }, 400);
  try {
    const pedido = await leerPedidoEnHub(numero);
    return pedido ? responder({ ok: true, estado: estadoDelPago(pedido) }) : responder({ ok: false }, 404);
  } catch (err) {
    console.error(`[estado-pedido] No se pudo leer ${numero}`, err);
    return responder({ ok: false }, 502);
  }
}
