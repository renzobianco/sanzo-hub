import lista from "./disenos.json";

// -----------------------------------------------------------------------------
// Ediciones del termo (Santi, 2026-12-27): temáticas con diseños ya hechos, para grabar sin tener que inventar nada.
// Los dibujos son propios (scripts/disenos, en `public/grabados/disenos/`): nada de logos, escudos, caras ni letras de canciones de otros.
// Para sumar uno: dibujarlo en scripts/disenos y correr `python3 armar.py`, que actualiza disenos.json. Acá van los nombres y el orden.
// Los nombres viajan escritos en el pedido: si se cambia uno, los carritos guardados con el de antes dejan de servir.
// -----------------------------------------------------------------------------

export interface Edicion {
  id: string;
  nombre: string;
  /** El diseño que se ve en la tapa. */
  tapa: string;
  /** Los que ocupan todo el frente o ya traen su marco no se combinan con otro. */
  sinMarco?: boolean;
}
export const ediciones: Edicion[] = [
  { id: "fierros", nombre: "Gran Premio", tapa: "casco" },
  { id: "musica", nombre: "Música", tapa: "vinilo" },
  { id: "futbol", nombre: "Fútbol", tapa: "camiseta-10" },
  { id: "argentina", nombre: "Argentina", tapa: "sol" },
  { id: "mate", nombre: "Mate", tapa: "mate" },
  { id: "mascotas", nombre: "Mascotas", tapa: "salchicha" },
  { id: "aire", nombre: "Aire libre", tapa: "carpa" },
  { id: "signos", nombre: "Signos", tapa: "signo-leo", sinMarco: true },
  { id: "flores", nombre: "Flores", tapa: "girasol" },
  { id: "cosmos", nombre: "Espacio", tapa: "astronauta" },
  { id: "frases", nombre: "Frases", tapa: "plan-b" },
  { id: "familia", nombre: "Familia", tapa: "casa" },
  { id: "juegos", nombre: "Juegos", tapa: "joystick" },
  { id: "cine", nombre: "Cine", tapa: "claqueta" },
  { id: "oficios", nombre: "Oficios", tapa: "arquitectura" },
  { id: "patrones", nombre: "Texturas", tapa: "azulejos", sinMarco: true },
];

/** Con qué se combina cada diseño. `caja` = en qué parte del marco (600 × 900) entra el dibujo. */
export interface Marco {
  id: string;
  nombre: string;
  caja?: number[];
}
const cajas = lista.marcos as Record<string, number[]>;
export const marcos: Marco[] = [
  { id: "solo", nombre: "Solo" },
  { id: "rayos", nombre: "Rayos" },
  { id: "deco", nombre: "Deco" },
  { id: "estampilla", nombre: "Estampilla" },
  { id: "arco", nombre: "Arco" },
  { id: "laureles", nombre: "Laureles" },
  { id: "medalla", nombre: "Medalla" },
  { id: "ovalo", nombre: "Óvalo" },
  { id: "guarda", nombre: "Guarda" },
  { id: "placa", nombre: "Invertido" },
  { id: "repetido", nombre: "Repetido" },
].map((m) => ({ ...m, caja: cajas[m.id] }));
export const marcosDe = (e: Edicion) => (e.sinMarco ? marcos.filter((m) => m.id === "solo" || m.id === "placa") : marcos);

export interface DisenoListo {
  id: string;
  nombre: string;
  edicion: Edicion;
}
export const disenosDe = (e: Edicion): DisenoListo[] => ((lista.ediciones as Record<string, string[][]>)[e.id] ?? []).map(([id, nombre]) => ({ id, nombre, edicion: e }));
export const disenosListos = ediciones.flatMap(disenosDe);
/** Cuántos grabados distintos salen combinando cada diseño con sus marcos. */
export const combinaciones = ediciones.reduce((n, e) => n + disenosDe(e).length * marcosDe(e).length, 0);

export const textosEdiciones = {
  titulo: "Elegí una edición",
  ayuda: `${disenosListos.length} diseños que se combinan con distintos marcos: ${(Math.floor(combinaciones / 100) * 100).toLocaleString("es-AR")} grabados para elegir, o seguí y escribí el tuyo.`,
  volver: "Ediciones",
  sorpresa: "Sorprendeme",
  marco: "Marco",
  sacar: "Sacar el diseño",
  sumarNombre: "+ Sumarle un nombre",
  lleno: "Ese lado ya está completo. Sacá algo para sumar el diseño.",
  error: "No pudimos cargar ese diseño. Probá de nuevo.",
};
