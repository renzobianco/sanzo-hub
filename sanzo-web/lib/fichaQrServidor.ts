import { createHash, randomUUID } from "node:crypto";
import { baseSupabase, hubActivo, supabase } from "./hub";
import { claveSupabase } from "./claveSupabase";
import { codigoNuevo, type FichaQr } from "./fichaQr";

// Tabla sanzo_qr (sanzo-hub/supabase/migrations/010_qr.sql). La clave para cambiar los datos se guarda cifrada: solo la tiene el dueño, en su link.
const cifrar = (clave: string) => createHash("sha256").update(clave).digest("hex");
const cabeceras = () => ({ apikey: claveSupabase(), Authorization: `Bearer ${claveSupabase()}`, "Content-Type": "application/json" });

export async function crearFicha(datos: FichaQr) {
  const clave = randomUUID().replace(/-/g, "");
  for (let intento = 0; ; intento++) {
    const codigo = codigoNuevo();
    try {
      await supabase("sanzo_qr", { codigo, datos, clave: cifrar(clave) });
      return { codigo, clave };
    } catch (err) {
      // Ese código ya existía: se prueba con otro.
      if (intento > 2 || !(err instanceof Error && err.message.startsWith("Supabase 409"))) throw err;
    }
  }
}

export async function leerFichaQr(codigo: string): Promise<FichaQr | null> {
  if (!hubActivo()) return null;
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_qr?codigo=eq.${codigo}&select=datos`, { headers: cabeceras(), cache: "no-store" });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return ((await res.json()) as { datos: FichaQr }[])[0]?.datos ?? null;
}

/** false = la clave no es la de esa chapita. */
export async function cambiarFicha(codigo: string, clave: string, datos: FichaQr) {
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_qr?codigo=eq.${codigo}&clave=eq.${cifrar(clave)}`, {
    method: "PATCH",
    headers: { ...cabeceras(), Prefer: "return=representation" },
    body: JSON.stringify({ datos, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return ((await res.json()) as unknown[]).length === 1;
}
