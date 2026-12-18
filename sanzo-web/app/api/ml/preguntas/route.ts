import { sinSesion } from "@/lib/sesionHub";
import { NextResponse } from "next/server";
import { mlActivo, preguntas } from "@/lib/mercadolibre";
import { corsHub } from "@/lib/corsHub";

export const runtime = "nodejs";

// Preguntas de las publicaciones de ML (las sin responder y las últimas respondidas), para el Hub.
// Son las mismas que se ven públicas en cada publicación.

export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHub(req) });
}

export async function GET(req: Request) {
  const h = corsHub(req);
  const no = await sinSesion(req, h);
  if (no) return no;
  if (!mlActivo()) return NextResponse.json({ ok: false, error: "Falta configurar Mercado Libre en Vercel." }, { headers: h });
  try {
    return NextResponse.json({ ok: true, preguntas: await preguntas() }, { headers: { ...h, "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[ml] preguntas", err);
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Error" }, { status: 500, headers: h });
  }
}
