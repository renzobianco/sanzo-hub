import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Comprobación de una sola vez (2026-12-17), antes de cerrar la base: ¿la clave secreta cargada en Vercel sirve?
// Responde solo sí o no; nunca la clave ni datos.
export async function GET() {
  const clave = process.env.SUPABASE_SECRET_KEY?.trim() ?? "";
  const url = (process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  let funciona = false;
  if (clave.startsWith("sb_secret_") && url) {
    const r = await fetch(`${url}/rest/v1/sanzo_products?select=id&limit=1`, { headers: { apikey: clave }, cache: "no-store" }).catch(() => null);
    funciona = !!r?.ok;
  }
  return NextResponse.json({ cargada: !!clave, funciona });
}
