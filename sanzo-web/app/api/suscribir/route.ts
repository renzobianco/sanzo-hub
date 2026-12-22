import { NextResponse } from "next/server";
import { hubActivo, supabase } from "@/lib/hub";

export const runtime = "nodejs";

/** Guarda el mail en la base. Si ya estaba anotado, no pasa nada. */
async function guardar(email: string) {
  try {
    await supabase("sanzo_suscriptores", { email, origen: "inicio" });
  } catch (err) {
    if (!(err instanceof Error && err.message.startsWith("Supabase 409"))) throw err;
  }
}

/** Nos avisa por mail (a PEDIDOS_EMAIL). */
async function avisar(email: string) {
  const destino = process.env.PEDIDOS_EMAIL!;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.PEDIDOS_FROM || "sanzo <onboarding@resend.dev>",
      to: destino.split(",").map((s) => s.trim()).filter(Boolean),
      subject: "Nuevo suscriptor de la web",
      text: `${email} se anotó en "No te lo pierdas" para recibir novedades y promos.`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

/**
 * POST /api/suscribir { email }: "¡No te lo pierdas!" del inicio. Guarda el mail en `sanzo_suscriptores`
 * (sanzo-hub/supabase/migrations/009_suscriptores.sql). Si la base no lo pudo guardar, nos llega por mail, así no se pierde.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (body?.empresa) return NextResponse.json({ ok: true }); // robot
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ ok: false, error: "Revisá el mail." }, { status: 400 });
  }

  if (hubActivo()) {
    try {
      await guardar(email);
      return NextResponse.json({ ok: true });
    } catch (err) {
      console.error("[suscribir] No se pudo guardar en la base", err);
    }
  }
  if (process.env.RESEND_API_KEY && process.env.PEDIDOS_EMAIL) {
    try {
      await avisar(email);
      return NextResponse.json({ ok: true });
    } catch (err) {
      console.error("[suscribir] Falló el mail", err);
    }
  }
  // En local, sin claves, se hace de cuenta que salió para poder probar la pantalla.
  if (process.env.NODE_ENV !== "production") return NextResponse.json({ ok: true });
  return NextResponse.json({ ok: false, error: "No pudimos anotarte." }, { status: 502 });
}
