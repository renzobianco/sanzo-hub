import { NextResponse } from "next/server";
import { textosQr } from "@/data/qr";
import { hubActivo } from "@/lib/hub";
import { revisarQr } from "@/lib/qr";
import { crearQr } from "@/lib/qrBase";

export const runtime = "nodejs";

/** POST /api/qr { mascota, dueno, telefono… }: guarda los datos de una chapita con QR y devuelve el código que se graba. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const { datos, errores } = revisarQr(body ?? {});
  const mal = Object.values(errores)[0];
  if (mal) return NextResponse.json({ ok: false, error: mal }, { status: 400 });
  if (hubActivo()) {
    try {
      return NextResponse.json({ ok: true, ...(await crearQr(datos)) });
    } catch (err) {
      console.error("[qr] No se pudieron guardar los datos", err);
    }
  }
  return NextResponse.json({ ok: false, error: textosQr.error }, { status: 502 });
}
