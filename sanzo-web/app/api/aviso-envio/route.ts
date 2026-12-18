import { sinSesion } from "@/lib/sesionHub";
import { NextResponse } from "next/server";
import { anotarAviso, leerPedidoEnHub, seguimientosDelPedido } from "@/lib/hub";
import { mandarSeguimientoAlCliente } from "@/lib/mailCliente";

export const runtime = "nodejs";

// El Hub llama acá desde Ventas → Seguimiento ("Mail" o "Mandar mail a N"): le manda al cliente
// el mail con su código de seguimiento. Para que nadie lo use para mandar mails cualquiera, solo sale
// al mail del pedido y solo si el código es el que el Hub tiene cargado en las ventas de ese pedido.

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
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return responder(false, "Pedido inválido.", 400);
  }
  const numero = typeof body.numero === "string" ? body.numero.trim().slice(0, 40) : "";
  const codigo = typeof body.seguimiento === "string" ? body.seguimiento.replace(/\s+/g, "").toUpperCase() : "";
  // `auto`: lo dispara el Hub solo, y sale una única vez. Los botones mandan siempre.
  const auto = body.auto === true;
  if (!numero || !/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(codigo)) return responder(false, "Falta el pedido o el código no es de Correo Argentino.", 400);
  try {
    const [pedido, codigos] = await Promise.all([leerPedidoEnHub(numero), seguimientosDelPedido(numero)]);
    if (!pedido) return responder(false, "No encontré ese pedido.", 404);
    const cargado = codigos.find((c) => c.seguimiento === codigo);
    if (!cargado) return responder(false, "Ese código no está cargado en el pedido.", 409);
    const facil = /^[A-Za-z0-9]{12,30}$/.test(cargado.facil) ? cargado.facil : "";
    if (auto && !(await anotarAviso(numero, "mailSeguimiento", codigo))) return responder(true);
    try {
      await mandarSeguimientoAlCliente(pedido, codigo, facil);
    } catch (e) {
      if (auto) await anotarAviso(numero, "mailSeguimiento", "");
      throw e;
    }
    return responder(true);
  } catch (e) {
    console.error(`[aviso-envio] ${numero}`, e);
    return responder(false, e instanceof Error ? e.message : "No se pudo mandar el mail.", 500);
  }
}
