import { NextResponse } from "next/server";
import { waitUntil } from "@vercel/functions";
import { avisarPregunta, avisoEsNuestro, cargarOrden, mlActivo } from "@/lib/mercadolibre";

export const runtime = "nodejs";

// Avisos de Mercado Libre (URL de notificaciones de la app, temas orders_v2 y questions).
// ML pide respuesta 200 enseguida: se contesta ya y el trabajo sigue en segundo plano. No se confía en
// lo que llega: con el número se consulta a ML con nuestro token. Si algo falla, la sincronización
// diaria (/api/ml/sincronizar) lo levanta igual.

interface Aviso {
  resource?: string;
  user_id?: number;
  topic?: string;
  application_id?: number;
}

async function procesar(a: Aviso) {
  try {
    if (!(await avisoEsNuestro(a.user_id, a.application_id))) return;
    const id = (a.resource || "").split("/").filter(Boolean).pop();
    if (!id || !/^\d+$/.test(id)) return;
    if (a.topic === "orders_v2" || a.topic === "orders") {
      const r = await cargarOrden(id);
      if (r.resultado !== "ok" && r.resultado !== "ya_aplicado" && r.resultado !== "no_pagada") console.warn(`[ml-aviso] Orden ${id}: ${r.resultado}`);
    } else if (a.topic === "questions") {
      await avisarPregunta(id);
    }
  } catch (err) {
    console.error(`[ml-aviso] ${a.topic} ${a.resource}`, err);
  }
}

export async function POST(req: Request) {
  const a = (await req.json().catch(() => ({}))) as Aviso;
  if (mlActivo()) waitUntil(procesar(a));
  return NextResponse.json({ ok: true });
}

export function GET() {
  return NextResponse.json({ ok: true });
}
