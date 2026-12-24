/** Sube una imagen del pedido. undefined si no se pudo: /gracias la pide por WhatsApp. */
export async function subirImagen(archivo: Blob) {
  try {
    const datos = new FormData();
    datos.append("imagen", archivo);
    const json = (await (await fetch("/api/imagen", { method: "POST", body: datos, signal: AbortSignal.timeout(20000) })).json()) as { ok: boolean; url?: string };
    return json.ok ? json.url : undefined;
  } catch {
    return undefined;
  }
}

/** Lo que necesita el canvas para escribir con la letra elegida. */
export function fuenteDeCanvas(f: { familia: string; peso: number }) {
  // El canvas necesita el nombre de verdad de la fuente (Jost viene en una variable de CSS).
  const nombre = f.familia.replace(/var\((--[\w-]+)\)/, (_, v) => getComputedStyle(document.body).getPropertyValue(v) || getComputedStyle(document.documentElement).getPropertyValue(v) || "sans-serif");
  return { familia: nombre, peso: f.peso };
}
