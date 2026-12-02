import { NextResponse } from "next/server";
import { conectar, estadoValido, mlActivo, sincronizar, urlLogin } from "@/lib/mercadolibre";

export const runtime = "nodejs";

// Conectar la cuenta de Mercado Libre de Sanzo (una sola vez, o de nuevo si se desconecta).
// Sin ?code → manda al login de ML. ML vuelve acá con ?code → se guardan los tokens y se traen las ventas.

const pagina = (titulo: string, texto: string, status = 200) =>
  new NextResponse(
    `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title>` +
      `<body style="font-family:system-ui,sans-serif;background:#F8F3EC;color:#3b2a20;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px">` +
      `<div style="max-width:440px;text-align:center"><h1 style="font-weight:500">${titulo}</h1><p style="line-height:1.5">${texto}</p>` +
      `<p><a href="https://sanzo-hub.vercel.app" style="color:#7a5236">Ir al Hub</a></p></div></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );

const escapar = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function GET(req: Request) {
  if (!mlActivo()) return pagina("Falta configurar", "Faltan ML_CLIENT_ID y ML_CLIENT_SECRET en Vercel (proyecto sanzo-web).", 503);
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (!code) return NextResponse.redirect(urlLogin());
  if (!estadoValido(url.searchParams.get("state"))) return pagina("Probá de nuevo", "El link venció. Volvé a abrir esta página para conectar.", 400);
  try {
    const { usuario } = await conectar(code);
    const r = await sincronizar(30).catch((err) => (console.error("[ml] Primera sincronización", err), null));
    const extra = r ? ` Revisé ${r.revisadas} ventas de los últimos 30 días y cargué ${r.nuevas} en el Hub.` : "";
    return pagina("Mercado Libre conectado", `Listo, quedó conectada la cuenta ${escapar(usuario)}. Desde ahora cada venta entra sola al Hub.${extra}`);
  } catch (err) {
    console.error("[ml] conectar", err);
    return pagina("No se pudo conectar", escapar(err instanceof Error ? err.message : "Error desconocido"), 500);
  }
}
