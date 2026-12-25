import { medidaQr } from "@/data/qr";
import { esCodigoQr, svgQr } from "@/lib/qr";

/** /Q/<código>/grabar?forma=Huesito (o ?mm=18): el QR para el láser, a escala. Lo abre el búnker desde el pedido. Solo dibuja el link: no muestra datos. */
export async function GET(req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  if (!esCodigoQr(codigo)) return new Response("No existe", { status: 404 });
  const q = new URL(req.url).searchParams;
  const mm = Math.min(60, Math.max(8, Number(q.get("mm")) || medidaQr[q.get("forma") ?? ""] || 18));
  return new Response(svgQr(codigo, mm), {
    headers: { "Content-Type": "image/svg+xml", "X-Robots-Tag": "noindex", ...(q.has("bajar") && { "Content-Disposition": `attachment; filename="qr-${codigo}-${mm}mm.svg"` }) },
  });
}
