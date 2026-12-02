import { NextResponse } from "next/server";
import { cuentaConectada, mlActivo, sincronizar } from "@/lib/mercadolibre";
import { corsHub } from "@/lib/corsHub";

export const runtime = "nodejs";
export const maxDuration = 60;

// Trae las ventas pagadas de ML de los últimos 30 días y carga en el Hub las que falten (lo ya cargado no
// se repite). La corre Vercel una vez por día (vercel.json) y el botón "Traer ventas de ML" del Hub.
// ?estado=1 solo dice si está conectado.

export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHub(req) });
}

export async function GET(req: Request) {
  const h = corsHub(req);
  if (!mlActivo()) return NextResponse.json({ ok: false, conectado: false, error: "Falta configurar Mercado Libre en Vercel." }, { headers: h });
  try {
    const cuenta = await cuentaConectada();
    if (!cuenta) return NextResponse.json({ ok: false, conectado: false, error: "Mercado Libre no está conectado." }, { headers: h });
    if (new URL(req.url).searchParams.get("estado")) return NextResponse.json({ ok: true, conectado: true, ...cuenta }, { headers: h });
    const r = await sincronizar(30);
    return NextResponse.json({ ok: true, conectado: true, usuario: cuenta.usuario, ...r }, { headers: h });
  } catch (err) {
    console.error("[ml] sincronizar", err);
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "Error" }, { status: 500, headers: h });
  }
}
