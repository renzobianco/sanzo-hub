import { NextResponse } from "next/server";
import { PROVINCIAS } from "@/data/envios";

/**
 * Buscador de direcciones del checkout ("Escribí tu dirección" con sugerencias).
 * - Con GOOGLE_PLACES_API_KEY (la misma de las reseñas, Places API New): sugerencias de Google y, al elegir una,
 *   sus datos (calle, altura, localidad, provincia, CP y ubicación).
 * - Sin clave o si Google falla: Georef (direcciones del Estado, sin CP).
 *
 * GET ?q=moldes 13      → { sugerencias: [{ id, texto, detalle, datos? }] }
 * GET ?id=<placeId>&s=… → { ok, datos }
 */

export interface DatosDireccion {
  calle: string;
  altura: string;
  localidad: string;
  provincia: string;
  cp: string;
  lat?: number;
  lng?: number;
}

const sinTildes = (x: string) => x.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

function provinciaNuestra(nombre: string) {
  const n = sinTildes(nombre.replace(/^provincia de /i, ""));
  if (/autonoma de buenos aires|^ciudad de buenos aires|^caba$/.test(n)) return "Ciudad Autónoma de Buenos Aires";
  return PROVINCIAS.find((p) => sinTildes(p) === n) || "";
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const key = process.env.GOOGLE_PLACES_API_KEY?.trim();
  const texto = (q.get("q") || "").slice(0, 120).trim();
  const id = (q.get("id") || "").slice(0, 300);
  const sesion = (q.get("s") || "").slice(0, 64);

  if (id) {
    if (!key) return NextResponse.json({ ok: false });
    try {
      const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=es&regionCode=AR${sesion ? `&sessionToken=${encodeURIComponent(sesion)}` : ""}`, {
        headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": "addressComponents,location" },
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) return NextResponse.json({ ok: false });
      const j = await r.json();
      const comp = (tipo: string) => (j.addressComponents || []).find((c: { types: string[] }) => c.types.includes(tipo))?.longText || "";
      const provincia = provinciaNuestra(comp("administrative_area_level_1"));
      const datos: DatosDireccion = {
        calle: comp("route"),
        altura: comp("street_number").replace(/\D.*$/, ""),
        localidad: provincia === "Ciudad Autónoma de Buenos Aires" ? "CABA" : comp("locality") || comp("sublocality") || comp("administrative_area_level_2"),
        provincia,
        cp: (comp("postal_code").match(/\d{4}/) || [""])[0],
        lat: j.location?.latitude,
        lng: j.location?.longitude,
      };
      return NextResponse.json({ ok: true, datos });
    } catch {
      return NextResponse.json({ ok: false });
    }
  }

  if (texto.length < 3) return NextResponse.json({ sugerencias: [] });

  if (key) {
    try {
      const r = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
        body: JSON.stringify({ input: texto, includedRegionCodes: ["ar"], languageCode: "es", ...(sesion ? { sessionToken: sesion } : {}) }),
        signal: AbortSignal.timeout(5000),
      });
      if (r.ok) {
        const j = await r.json();
        const sugerencias = (j.suggestions || [])
          .map((s: { placePrediction?: { placeId: string; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } }; text?: { text: string } } }) => s.placePrediction)
          .filter(Boolean)
          .slice(0, 5)
          .map((p: { placeId: string; structuredFormat?: { mainText?: { text: string }; secondaryText?: { text: string } }; text?: { text: string } }) => ({
            id: p.placeId,
            texto: p.structuredFormat?.mainText?.text || p.text?.text || "",
            detalle: (p.structuredFormat?.secondaryText?.text || "").replace(/, Argentina$/, ""),
          }));
        if (sugerencias.length) return NextResponse.json({ sugerencias });
      }
    } catch {
      // sigue con Georef
    }
  }

  try {
    const p = new URLSearchParams({ direccion: texto, max: "5" });
    const r = await fetch(`https://apis.datos.gob.ar/georef/api/direcciones?${p}`, { signal: AbortSignal.timeout(5000) });
    const j = r.ok ? await r.json() : null;
    const sugerencias = (j?.direcciones || []).map(
      (d: { calle?: { nombre?: string }; altura?: { valor?: number | null }; localidad_censal?: { nombre?: string }; departamento?: { nombre?: string }; provincia?: { nombre?: string }; ubicacion?: { lat?: number; lon?: number } }, i: number) => {
        const calle = titulo(d.calle?.nombre || "");
        const altura = d.altura?.valor ? String(d.altura.valor) : "";
        const provincia = provinciaNuestra(d.provincia?.nombre || "");
        const localidad = provincia === "Ciudad Autónoma de Buenos Aires" ? "CABA" : titulo(d.localidad_censal?.nombre || d.departamento?.nombre || "");
        return {
          id: `g${i}`,
          texto: `${calle} ${altura}`.trim(),
          detalle: [localidad, d.provincia?.nombre].filter(Boolean).join(", "),
          datos: { calle, altura, localidad, provincia, cp: "", lat: d.ubicacion?.lat, lng: d.ubicacion?.lon } satisfies DatosDireccion,
        };
      },
    );
    return NextResponse.json({ sugerencias });
  } catch {
    return NextResponse.json({ sugerencias: [] });
  }
}

function titulo(s: string) {
  return s.toLowerCase().replace(/(^|[\s.(/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}
