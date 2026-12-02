import { NextResponse } from "next/server";

/**
 * Ubica la casa del cliente en el mapa (para ordenar las sucursales por cercanía).
 * Usa Georef, la API pública de direcciones del Estado (apis.datos.gob.ar), sin clave.
 * Si no la encuentra devuelve { ok: false } y el checkout usa el centro de su código postal.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const calle = (q.get("calle") || "").slice(0, 80).trim();
  const altura = (q.get("altura") || "").replace(/\D/g, "").slice(0, 6);
  const provincia = (q.get("provincia") || "").slice(0, 60).trim();
  const localidad = (q.get("localidad") || "").slice(0, 80).trim();
  if (!calle || !provincia) return NextResponse.json({ ok: false });

  const buscar = async (conLocalidad: boolean) => {
    const p = new URLSearchParams({ direccion: `${calle} ${altura}`.trim(), provincia, max: "1", campos: "ubicacion" });
    if (conLocalidad && localidad) p.set("localidad_censal", localidad);
    const r = await fetch(`https://apis.datos.gob.ar/georef/api/direcciones?${p}`, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return null;
    const j = await r.json();
    const u = j?.direcciones?.[0]?.ubicacion;
    return u && typeof u.lat === "number" && typeof u.lon === "number" ? { lat: u.lat, lng: u.lon } : null;
  };

  try {
    const punto = (localidad && (await buscar(true))) || (await buscar(false));
    if (punto) return NextResponse.json({ ok: true, ...punto }, { headers: { "Cache-Control": "public, max-age=86400" } });
  } catch {
    // sin respuesta de Georef: sigue con el CP
  }
  return NextResponse.json({ ok: false });
}
