import { sinSesion } from "@/lib/sesionHub";
import { NextResponse } from "next/server";
import { leerPedidoEnHub } from "@/lib/hub";
import { capiActiva, enviarCompraMeta } from "@/lib/meta/capi";

export const runtime = "nodejs";

// El Hub llama acá cuando se toca "Confirmar venta" en Pedidos web (transferencias y pedidos "a coordinar"):
// la compra le llega a Meta por la API de Conversiones, igual que las de Mercado Pago (que salen del webhook).
// Solo sale si el pedido ya está pasado a ventas en el Hub, y con el event_id purchase_<número>: si se llama
// dos veces, Meta la cuenta una sola. Nunca manda nada que no esté guardado en el pedido.

const ORIGENES = ["https://sanzo-hub.vercel.app"];

function cors(req: Request) {
  const origen = req.headers.get("origin") || "";
  const ok = ORIGENES.includes(origen) || /^https:\/\/sanzo-hub-[a-z0-9-]+\.vercel\.app$/.test(origen) || /^http:\/\/localhost:\d+$/.test(origen);
  return {
    "Access-Control-Allow-Origin": ok ? origen : ORIGENES[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-sanzo-sesion",
    Vary: "Origin",
  };
}

export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function POST(req: Request) {
  const h = cors(req);
  const no = await sinSesion(req, h);
  if (no) return no;
  const responder = (ok: boolean, error?: string, status = 200) => NextResponse.json({ ok, error }, { status, headers: h });
  if (!capiActiva()) return responder(false, "La API de Conversiones no está configurada.", 503);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return responder(false, "Pedido inválido.", 400);
  }
  const numero = typeof body.numero === "string" ? body.numero.trim().slice(0, 40) : "";
  if (!/^[\w-]{3,40}$/.test(numero)) return responder(false, "Falta el número de pedido.", 400);
  try {
    const pedido = await leerPedidoEnHub(numero);
    if (!pedido) return responder(false, "No encontré ese pedido.", 404);
    if (pedido.aplicado !== true) return responder(false, "El pedido todavía no está confirmado.", 409);
    const ok = await enviarCompraMeta(numero, { pedido, fecha: pedido.aplicadoAt ?? null });
    return ok ? responder(true) : responder(false, "Meta no la recibió.", 502);
  } catch (e) {
    console.error(`[meta/compra] ${numero}`, e);
    return responder(false, "No se pudo mandar la compra a Meta.", 500);
  }
}
