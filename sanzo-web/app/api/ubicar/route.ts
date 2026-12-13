import { NextResponse } from "next/server";
import { PROVINCIAS } from "@/data/envios";

const sinTildes = (x: string) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * "Usar mi ubicación": de las coordenadas del celu a calle, altura, localidad, provincia y CP,
 * con Nominatim (OpenStreetMap, gratis, sin clave). Lo que no encuentra vuelve vacío y el cliente lo completa.
 */
async function direccionDesdeUbicacion(lat: number, lng: number) {
  // Solo Argentina (aprox.).
  if (!isFinite(lat) || !isFinite(lng) || lat > -21 || lat < -56 || lng > -53 || lng < -74) return NextResponse.json({ ok: false });
  try {
    const p = new URLSearchParams({ format: "jsonv2", lat: String(lat), lon: String(lng), addressdetails: "1", "accept-language": "es", zoom: "18" });
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?${p}`, {
      headers: { "User-Agent": "sanzo-web/1.0 (checkout, retiro en sucursal)" },
      signal: AbortSignal.timeout(7000),
    });
    if (!r.ok) return NextResponse.json({ ok: false });
    const a = (await r.json())?.address || {};
    const estado = sinTildes(String(a.state || "").replace(/^provincia de /i, ""));
    const caba = /autonoma de buenos aires|^ciudad de buenos aires/.test(estado);
    const provincia = caba ? "Ciudad Autónoma de Buenos Aires" : PROVINCIAS.find((x) => sinTildes(x) === estado) || "";
    const cp = (String(a.postcode || "").match(/\d{4}/) || [""])[0];
    const localidad = caba ? "CABA" : String(a.city || a.town || a.village || a.suburb || a.municipality || "");
    return NextResponse.json({ ok: true, calle: String(a.road || ""), altura: String(a.house_number || "").replace(/\D.*$/, ""), localidad, provincia, cp });
  } catch {
    return NextResponse.json({ ok: false });
  }
}

/**
 * Ubica la casa del cliente en el mapa (para ordenar las sucursales por cercanía).
 * Usa Georef, la API pública de direcciones del Estado (apis.datos.gob.ar), sin clave.
 * Si no la encuentra devuelve { ok: false } y el checkout usa el centro de su código postal.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (q.get("lat") && q.get("lng")) return direccionDesdeUbicacion(Number(q.get("lat")), Number(q.get("lng")));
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
