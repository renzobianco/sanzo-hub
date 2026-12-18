import { NextResponse } from "next/server";

// Rutas que solo usa el Hub (mandan mails, contestan Mercado Libre…). Con la base cerrada exigen la sesión de un socio; con
// la base abierta dejan pasar, como siempre. El CORS solo frena a otros sitios, no a quien llama a mano. La pantalla de
// ingreso está en sanzo-hub/src/components/Ingreso.jsx.

async function ve(token?: string) {
  const url = (process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const anon = (process.env.SUPABASE_ANON_KEY ?? "").trim();
  const r = await fetch(`${url}/rest/v1/sanzo_products?select=id&limit=1`, { headers: { apikey: anon, Authorization: `Bearer ${token || anon}` }, cache: "no-store" }).catch(() => null);
  return !!r?.ok && ((await r.json()) as unknown[]).length > 0;
}

/** null si puede seguir; si no, la respuesta que hay que devolver. */
export async function sinSesion(req: Request, headers: Record<string, string>) {
  if (!process.env.SUPABASE_URL) return null;
  const token = req.headers.get("x-sanzo-sesion");
  if ((token && (await ve(token))) || (await ve())) return null;
  return NextResponse.json({ ok: false, error: "sin_sesion" }, { status: 401, headers });
}
