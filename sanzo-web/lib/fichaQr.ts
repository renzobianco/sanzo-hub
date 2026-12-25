// Los datos que se ven al escanear el QR de una chapita (Santi, 2026-12-24). El QR lleva solo la dirección /Q/ABC2345: así es chico, se
// puede leer grabado, y los datos se cambian cuando quieran sin hacer otra chapita.
export interface FichaQr {
  nombre: string;
  dueno: string;
  telefono: string;
  telefono2: string;
  lugar: string;
  nota: string;
}
export const CAMPOS_QR: { id: keyof FichaQr; etiqueta: string; ejemplo: string; tope: number; falta?: string; tel?: boolean }[] = [
  { id: "nombre", etiqueta: "Nombre de tu mascota", ejemplo: "Kala", tope: 30, falta: "Escribí cómo se llama." },
  { id: "telefono", etiqueta: "Tu teléfono", ejemplo: "11 2345 6789", tope: 20, falta: "Escribí un teléfono para que te llamen.", tel: true },
  { id: "dueno", etiqueta: "Tu nombre (opcional)", ejemplo: "Juan", tope: 40 },
  { id: "telefono2", etiqueta: "Otro teléfono (opcional)", ejemplo: "11 9876 5432", tope: 20, tel: true },
  { id: "lugar", etiqueta: "Dónde llevarla (opcional)", ejemplo: "Av. Siempreviva 742, Morón", tope: 120 },
  { id: "nota", etiqueta: "Algo que tengan que saber (opcional)", ejemplo: "Toma un remedio, es miedosa…", tope: 160 },
];

/** Limpia y revisa lo que escribieron. Lo usan el formulario y el servidor. */
export function leerFicha(x: unknown): { ficha: FichaQr; errores: Partial<Record<keyof FichaQr, string>> } {
  const de = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const ficha = {} as FichaQr;
  const errores: Partial<Record<keyof FichaQr, string>> = {};
  for (const c of CAMPOS_QR) {
    const v = typeof de[c.id] === "string" ? (de[c.id] as string).replace(/\s+/g, " ").trim().slice(0, c.tope) : "";
    ficha[c.id] = v;
    if (!v && c.falta) errores[c.id] = c.falta;
    const digitos = v.replace(/\D/g, "").length;
    if (v && c.tel && (!/^[\d ()+-]+$/.test(v) || digitos < 8 || digitos > 13)) errores[c.id] = "Revisá el teléfono, con el código de área.";
  }
  return { ficha, errores };
}

/** El número para WhatsApp (celular argentino). null si no se puede saber: queda solo el botón de llamar. */
export function paraWhatsapp(tel: string) {
  let d = tel.replace(/\D/g, "");
  if (d.startsWith("54")) d = d.slice(2).replace(/^9/, "");
  d = d.replace(/^0/, "");
  return d.length === 10 ? `549${d}` : null;
}

/** Sin 0, O, 1, I ni L, que se confunden. */
const LETRAS_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODIGO_QR = /^[A-HJKMNP-Z2-9]{7}$/;
export function codigoNuevo() {
  // Se descartan los bytes que harían más probables a las primeras letras.
  let s = "";
  while (s.length < 7) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && s.length < 7) s += LETRAS_CODIGO[b % 31];
  return s;
}
