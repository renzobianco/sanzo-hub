import { NextResponse } from "next/server";
import { avisarAlCelular } from "@/lib/aviso";
import { hubActivo, pedidoParaComprobante, subirArchivoComprobante, sumarComprobante } from "@/lib/hub";

export const runtime = "nodejs";

// Comprobante de la transferencia: lo sube el cliente en /gracias y aparece en "Pedidos web" del Hub
// para verificarlo. Solo con el número de pedido y su clave (la guarda el navegador de quien compró).
// Foto o captura (el navegador la achica si pesa mucho) o el PDF que da el banco.
const TIPOS: Record<string, { ext: string; tipo: "imagen" | "pdf" }> = {
  "image/jpeg": { ext: "jpg", tipo: "imagen" },
  "image/png": { ext: "png", tipo: "imagen" },
  "image/webp": { ext: "webp", tipo: "imagen" },
  "image/heic": { ext: "heic", tipo: "imagen" },
  "image/heif": { ext: "heif", tipo: "imagen" },
  "application/pdf": { ext: "pdf", tipo: "pdf" },
};
// Vercel corta los pedidos de más de 4,5 MB.
const MAX_BYTES = 4_400_000;

const mal = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });

export async function POST(req: Request) {
  if (!hubActivo()) return mal("Ahora no podemos recibirlo. Mandalo por WhatsApp.", 503);
  let datos: FormData;
  try {
    datos = await req.formData();
  } catch {
    return mal("Archivo inválido.", 400);
  }
  const numero = String(datos.get("numero") ?? "").slice(0, 20);
  const clave = String(datos.get("clave") ?? "").slice(0, 60);
  const archivo = datos.get("archivo");
  if (!/^SZ-[A-Z0-9]{1,10}$/.test(numero) || !clave) return mal("No encontramos el pedido. Mandalo por WhatsApp.", 400);
  if (!(archivo instanceof Blob) || !TIPOS[archivo.type]) return mal("Subí una foto, captura o PDF del comprobante.", 400);
  if (archivo.size > MAX_BYTES) return mal("El archivo pesa mucho. Probá con una captura.", 413);

  try {
    const r = await pedidoParaComprobante(numero, clave);
    if (r.error === "no-existe") return mal("No encontramos el pedido. Mandalo por WhatsApp.", 404);
    if (r.error === "lleno") return mal("Ya recibimos varios comprobantes de este pedido. Si falta algo, escribinos.", 409);
    const { ext, tipo } = TIPOS[archivo.type];
    const url = await subirArchivoComprobante(archivo, numero, ext);
    const nombre = archivo instanceof File && archivo.name ? archivo.name.slice(0, 120) : `comprobante.${ext}`;
    await sumarComprobante(numero, { url, tipo, nombre, subidoAt: new Date().toISOString() });
    const cliente = (r.pedido.cliente as { nombre?: string } | undefined)?.nombre ?? "";
    await avisarAlCelular(`Comprobante del pedido ${numero}`, `${cliente} subió el comprobante de la transferencia. Revisalo en Pedidos web y confirmá la venta si llegó la plata.`, "pago");
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error(`[comprobante] No se pudo guardar el de ${numero}`, err);
    return mal("No pudimos guardarlo. Probá de nuevo o mandalo por WhatsApp.", 502);
  }
}
