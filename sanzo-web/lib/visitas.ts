// Recorrido del cliente: cada vez que alguien entra a la web (una "visita" = más de 30 minutos sin
// actividad entre una y otra) se anota de dónde vino en la cookie sz_vis. Esa lista viaja con el pedido
// (meta.visitas) y el Hub la muestra: de dónde vino cada compra y cuántas veces entró antes de comprar.
// Solo queda en el navegador de la persona hasta que compra; no se guarda nada de quien no compra.

/** [segundos desde 1970, fuente, detalle (anuncio, campaña o sitio)] */
export type Visita = [number, string, string?];

export const COOKIE_VISITAS = "sz_vis";
export const COOKIE_ULTIMA = "sz_ult";
export const MAX_VISITAS = 40;
const PAUSA_SEG = 30 * 60;

const RED_POR_SITIO: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "whatsapp"],
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)google\./, "google"],
  [/(^|\.)(mercadolibre|mercadopago)\.com/, "mercadolibre"],
  [/(^|\.)(t\.co|x\.com|twitter\.com)$/, "x"],
  [/(^|\.)youtube\.com$/, "youtube"],
];

/** De dónde vino esta entrada. null = navegación dentro de la misma web (no es una visita nueva). */
export function fuenteDe(url: URL, referer: string | null): [string, string] | null {
  const p = url.searchParams;
  const src = (p.get("utm_source") || "").toLowerCase().slice(0, 40);
  const med = (p.get("utm_medium") || "").toLowerCase();
  const detalle = (p.get("utm_content") || p.get("utm_campaign") || "").slice(0, 60);
  if (/^(paid|cpc|ads?|paid_social)$/.test(med) || src === "meta") return ["anuncio", detalle];
  if (src) return [src, detalle];
  let host = "";
  try {
    host = referer ? new URL(referer).hostname.replace(/^www\.|^l\.|^lm\.|^m\./, "") : "";
  } catch {
    host = "";
  }
  if (host && host === url.hostname.replace(/^www\./, "")) return null;
  if (host) {
    const red = RED_POR_SITIO.find(([re]) => re.test(host));
    return red ? [red[1], ""] : ["otro sitio", host.slice(0, 60)];
  }
  // Los links que se tocan adentro de Instagram o Facebook llegan con fbclid y sin referer.
  if (p.get("fbclid")) return ["instagram/facebook", ""];
  return ["directo", ""];
}

export function leerVisitas(valor: string | undefined): Visita[] {
  try {
    const v = valor ? JSON.parse(valor) : [];
    if (!Array.isArray(v)) return [];
    return v
      .filter((x) => Array.isArray(x) && typeof x[0] === "number" && typeof x[1] === "string")
      .slice(-MAX_VISITAS)
      .map((x) => (x[2] ? [x[0], String(x[1]).slice(0, 40), String(x[2]).slice(0, 60)] : [x[0], String(x[1]).slice(0, 40)]) as Visita);
  } catch {
    return [];
  }
}

/** Suma una visita si pasaron más de 30 minutos desde la última actividad o si llegó con un link nuevo (utm/fbclid). */
export function anotarVisita(visitas: Visita[], ultimaSeg: number | null, ahoraSeg: number, url: URL, referer: string | null): Visita[] | null {
  const conLink = [...url.searchParams.keys()].some((k) => /^utm_/.test(k) || k === "fbclid");
  const nueva = ultimaSeg === null || ahoraSeg - ultimaSeg > PAUSA_SEG || conLink;
  if (!nueva) return null;
  const f = fuenteDe(url, referer);
  // Sin fuente = vino desde la misma web. Solo cuenta si volvió a una pestaña vieja (más de 30 minutos).
  if (!f && !(ultimaSeg !== null && ahoraSeg - ultimaSeg > PAUSA_SEG)) return null;
  const [fuente, detalle] = f ?? ["directo", ""];
  const v: Visita = detalle ? [ahoraSeg, fuente, detalle] : [ahoraSeg, fuente];
  const lista = [...visitas, v];
  // Si se pasa del máximo, se queda la primera (cómo nos conoció) y las últimas.
  return lista.length > MAX_VISITAS ? [lista[0], ...lista.slice(-(MAX_VISITAS - 1))] : lista;
}
