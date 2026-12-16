import { NextResponse } from "next/server";
import { confirmarTransferencias } from "@/lib/confirmarTransferencias";
import { corsHub } from "@/lib/corsHub";

export const runtime = "nodejs";
export const maxDuration = 60;

// Lo llama el Hub mientras hay pedidos esperando transferencia, y el agente de WhatsApp cuando alguien dice que ya pagó.
// No recibe nada: solo mira qué plata entró a Mercado Pago, así que no hay forma de confirmar un pedido que no se pagó.

export function OPTIONS(req: Request) {
  return new NextResponse(null, { status: 204, headers: corsHub(req, "POST, OPTIONS") });
}

// Varias pestañas del Hub abiertas a la vez comparten la misma consulta.
let enCurso: ReturnType<typeof confirmarTransferencias> | null = null;

export async function POST(req: Request) {
  const headers = { ...corsHub(req, "POST, OPTIONS"), "Cache-Control": "no-store" };
  try {
    enCurso ??= confirmarTransferencias().finally(() => {
      enCurso = null;
    });
    return NextResponse.json({ ok: true, ...(await enCurso) }, { headers });
  } catch (err) {
    console.error("[verificar-transferencias]", err);
    return NextResponse.json({ ok: false }, { status: 502, headers });
  }
}
