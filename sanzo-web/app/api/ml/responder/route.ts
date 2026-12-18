import { sinSesion } from "@/lib/sesionHub";
import { NextResponse } from "next/server";
import { mlActivo, responderPregunta } from "@/lib/mercadolibre";
import { corsHub } from "@/lib/corsHub";

export const runtime = "nodejs";

// El Hub guarda la respuesta en la base (sanzo_state, fila ml_respuestas) y llama acá con el número de
// pregunta: se manda a ML el texto guardado, no lo que venga en el pedido.

export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHub(req, "POST, OPTIONS") });
}

export async function POST(req: Request) {
  const h = corsHub(req, "POST, OPTIONS");
  const no = await sinSesion(req, h);
  if (no) return no;
  if (!mlActivo()) return NextResponse.json({ ok: false, error: "Falta configurar Mercado Libre en Vercel." }, { status: 503, headers: h });
  const body = (await req.json().catch(() => ({}))) as { id?: unknown };
  const id = Number(body.id);
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ ok: false, error: "Falta la pregunta." }, { status: 400, headers: h });
  try {
    await responderPregunta(id);
    return NextResponse.json({ ok: true }, { headers: h });
  } catch (err) {
    console.error(`[ml] responder ${id}`, err);
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Error" }, { status: 500, headers: h });
  }
}
