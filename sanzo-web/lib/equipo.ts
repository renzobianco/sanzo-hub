/**
 * Qué tan potente es el celu o la compu, para no trabar el 3D (Santi, 2026-12-22: "que no corra en celulares pochos").
 * alto = compu. medio = celular normal: figura liviana. bajo = celular flojo o con ahorro de datos: además sin sombras, y la figura se carga recién si la piden.
 * Si igual anda lento, lib/escena3d.ts baja la calidad solo.
 */
export type Nivel = "alto" | "medio" | "bajo";

export function nivelEquipo(): Nivel {
  // Para probar: ?equipo=bajo en la dirección.
  const forzado = new URLSearchParams(location.search).get("equipo");
  if (forzado === "alto" || forzado === "medio" || forzado === "bajo") return forzado;
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
  const nucleos = n.hardwareConcurrency || 4;
  const memoria = n.deviceMemory;
  const celu = matchMedia("(pointer: coarse)").matches || innerWidth < 768;
  if (n.connection?.saveData || /2g|3g/.test(n.connection?.effectiveType ?? "") || (memoria !== undefined && memoria <= 2) || nucleos <= 2) return "bajo";
  // En Android, 4 núcleos es un equipo viejo. (El iPhone no dice la memoria y puede informar 4 siendo rápido.)
  if (celu && memoria !== undefined && nucleos <= 4) return "bajo";
  return celu || (memoria !== undefined && memoria <= 4) ? "medio" : "alto";
}
