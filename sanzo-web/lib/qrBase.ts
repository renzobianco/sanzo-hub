import { baseSupabase, hubActivo, supabase } from "./hub";
import { claveSupabase } from "./claveSupabase";
import { codigoNuevo, type DatosQr } from "./qr";

// Los datos de las chapitas con QR (sanzo-hub/supabase/migrations/010_qr_chapitas.sql). Solo desde el servidor, con la clave secreta.
export type FilaQr = DatosQr & { codigo: string; clave: string };

const headers = () => ({ apikey: claveSupabase(), Authorization: `Bearer ${claveSupabase()}`, "Content-Type": "application/json" });
const tabla = (filtro: string) => `${baseSupabase()}/rest/v1/sanzo_qr?${filtro}`;

/** ¿Ya está creada la tabla? Mientras no, el personalizador no ofrece el QR. */
export async function qrListo(): Promise<boolean> {
  if (!hubActivo()) return false;
  const res = await fetch(tabla("select=codigo&limit=1"), { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  return !!res?.ok;
}

export async function crearQr(datos: DatosQr): Promise<{ codigo: string; clave: string }> {
  for (let i = 0; ; i++) {
    const fila = { codigo: codigoNuevo(), clave: codigoNuevo(20), ...datos };
    try {
      await supabase("sanzo_qr", fila);
      return { codigo: fila.codigo, clave: fila.clave };
    } catch (err) {
      // Justo ese código ya existía: se prueba con otro.
      if (i >= 2 || !(err instanceof Error && err.message.startsWith("Supabase 409"))) throw err;
    }
  }
}

export async function leerQr(codigo: string): Promise<FilaQr | null> {
  if (!hubActivo()) return null;
  const res = await fetch(tabla(`codigo=eq.${codigo}&select=codigo,clave,mascota,dueno,telefono,telefono2,donde,nota`), { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return ((await res.json()) as FilaQr[])[0] ?? null;
}

export async function cambiarQr(codigo: string, clave: string, datos: DatosQr) {
  const res = await fetch(tabla(`codigo=eq.${codigo}&clave=eq.${encodeURIComponent(clave)}`), {
    method: "PATCH",
    headers: headers(),
    body: JSON.stringify({ ...datos, updated_at: new Date().toISOString() }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
}
