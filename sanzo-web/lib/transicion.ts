import { flushSync } from "react-dom";

const NOMBRE = "pieza-foto";

/**
 * Hace un cambio de pantalla en el que una foto "viaja" de un lugar a otro (de la tarjeta a la ficha, como en monolith.nyc; Santi, 2026-12-23).
 * Usa View Transitions. Devuelve false si el navegador no las tiene o la persona pidió menos movimiento: ahí el cambio lo hace quien llama.
 */
export function viajar(origen: Element | null | undefined, cambio: () => void, destino: () => Element | null | undefined): boolean {
  if (!(origen instanceof HTMLElement) || typeof document.startViewTransition !== "function") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  let llegada: HTMLElement | null = null;
  origen.style.viewTransitionName = NOMBRE;
  const t = document.startViewTransition(() => {
    flushSync(cambio);
    origen.style.viewTransitionName = "";
    const d = destino();
    if (d instanceof HTMLElement) {
      llegada = d;
      d.style.viewTransitionName = NOMBRE;
    }
  });
  // Si otra la interrumpe, `ready` falla: el cambio ya se hizo igual.
  t.ready.catch(() => {});
  t.finished.finally(() => {
    origen.style.viewTransitionName = "";
    if (llegada) llegada.style.viewTransitionName = "";
  });
  return true;
}

/** La foto que ya se ve, de fondo en el marco nuevo: así no aparece vacío mientras baja la grande. */
export function fondoDe(marco: Element | null | undefined) {
  const img = marco?.querySelector("img");
  return img?.currentSrc ? `url("${img.currentSrc}")` : "";
}
