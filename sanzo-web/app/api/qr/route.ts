import { NextResponse } from "next/server";
import { pausa, pedidosEnPausa } from "@/data/pausa";
import { CODIGO_QR, leerFicha } from "@/lib/fichaQr";
import { cambiarFicha, crearFicha } from "@/lib/fichaQrServidor";
import { hubActivo } from "@/lib/hub";
import { urlSitio } from "@/lib/metadatos";

export const runtime = "nodejs";
const mal = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

/** POST /api/qr { nombre, telefono… }: guarda los datos y devuelve lo que va en el QR y el link para cambiarlos. */
export async function POST(req: Request) {
  if (pedidosEnPausa) return mal(pausa.errorPedido, 503);
  const { ficha, errores } = leerFicha(await req.json().catch(() => null));
  const error = Object.values(errores)[0];
  if (error) return mal(error, 400);
  if (!hubActivo()) return mal("No pudimos guardar los datos. Probá de nuevo en un rato.", 503);
  try {
    const { codigo, clave } = await crearFicha(ficha);
    const url = `${urlSitio.replace(/\/$/, "")}/Q/${codigo}`;
    return NextResponse.json({ ok: true, texto: url.toUpperCase(), editar: `${url}#${clave}` });
  } catch (err) {
    console.error("[qr] No se pudo guardar", err);
    return mal("No pudimos guardar los datos. Probá de nuevo en un rato.", 502);
  }
}

/** PUT /api/qr { codigo, clave, … }: el dueño cambia los datos desde su link. */
export async function PUT(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const { codigo, clave } = body ?? {};
  if (typeof codigo !== "string" || !CODIGO_QR.test(codigo) || typeof clave !== "string" || !/^[a-f0-9]{32}$/.test(clave)) return mal("Este link no sirve para cambiar los datos.", 403);
  const { ficha, errores } = leerFicha(body);
  const error = Object.values(errores)[0];
  if (error) return mal(error, 400);
  if (!hubActivo()) return mal("No pudimos guardar los cambios. Probá de nuevo en un rato.", 503);
  try {
    return (await cambiarFicha(codigo, clave, ficha)) ? NextResponse.json({ ok: true }) : mal("Este link no sirve para cambiar los datos.", 403);
  } catch (err) {
    console.error("[qr] No se pudo cambiar", err);
    return mal("No pudimos guardar los cambios. Probá de nuevo en un rato.", 502);
  }
}
