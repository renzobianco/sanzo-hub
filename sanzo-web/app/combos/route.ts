import { NextResponse } from "next/server";

// Link de los anuncios de Meta (tarjetas de combos del carrusel): /combos lleva directo a la sección de combos.
// Igual que /kit: redirige a /?<mismos parámetros>#combos para no perder las UTM ni el fbclid.
// ?combo=<id> hace que el carrusel arranque en ese combo (si no, arranca en Estilo).
// Los anuncios de chapitas (Renzo, 2026-12-09) ya apuntan a /combos y no se editan (se perdería el aprendizaje):
// si el utm_content es de chapitas, caen en la sección del Combo Manada (3 chapitas, 3x2), al lado del kit.
const UTM_CHAPITAS = /chapita|3x2|^[a-e]-/i;

export function GET(req: Request) {
  const u = new URL(req.url);
  const p = u.searchParams;
  // Chapitas (por la UTM o ?combo=combo-manada): el Combo Manada tiene su sección propia arriba (2026-12-12).
  const chapitas = p.get("combo") === "combo-manada" || (!p.has("combo") && UTM_CHAPITAS.test(p.get("utm_content") ?? ""));
  if (chapitas) p.delete("combo");
  const q = p.toString();
  return NextResponse.redirect(new URL(`/${q ? `?${q}` : ""}${chapitas ? "#manada-titulo" : "#combos"}`, u.origin), 307);
}
