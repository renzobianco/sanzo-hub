import { NextResponse } from "next/server";
import { validarCupon } from "@/lib/hub";

export const runtime = "nodejs";

/** GET /api/cupon?codigo=GRACIAS-XXXX → { ok, codigo } o { ok: false, error }. El pedido lo vuelve a validar al crearse. */
export async function GET(req: Request) {
  const codigo = new URL(req.url).searchParams.get("codigo") || "";
  try {
    const v = await validarCupon(codigo.slice(0, 30));
    return NextResponse.json(v.ok ? { ok: true, codigo: v.codigo } : { ok: false, error: v.error });
  } catch {
    return NextResponse.json({ ok: false, error: "No pudimos revisar el código. Probá de nuevo." }, { status: 502 });
  }
}
