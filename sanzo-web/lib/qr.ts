import qrcode from "qrcode-generator";
import { BASE_QR, textosQr } from "@/data/qr";

/** Lo que el dueño deja para que lo vean al escanear la chapita. */
export interface DatosQr {
  mascota: string;
  dueno: string;
  telefono: string;
  telefono2: string;
  donde: string;
  nota: string;
}
export type CampoQr = keyof DatosQr;
export const CAMPOS_QR = Object.keys(textosQr.campos) as CampoQr[];
export const datosQrVacios = (): DatosQr => ({ mascota: "", dueno: "", telefono: "", telefono2: "", donde: "", nota: "" });

/** Sin 0, O, 1, I ni L, que se confunden si alguien lo tiene que tipear. */
const LETRAS_CODIGO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LARGO_CODIGO = 7;
const FORMATO = new RegExp(`^[A-Z2-9]{${LARGO_CODIGO}}$`);
export const esCodigoQr = (x: string) => FORMATO.test(x);

/** Al azar, para que no se puedan adivinar los datos de otro. */
export function codigoNuevo(largo = LARGO_CODIGO) {
  let c = "";
  while (c.length < largo) {
    // Los que pasan de 248 (31 × 8) se descartan: si no, unas letras saldrían más que otras.
    for (const b of crypto.getRandomValues(new Uint8Array(largo * 2))) if (b < 248 && c.length < largo) c += LETRAS_CODIGO[b % 31];
  }
  return c;
}

/** El celular sin 0, 15 ni 54 9: "011 15 2345-6789" → "1123456789". null si no es un número argentino con código de área. */
export function celular(x: string): string | null {
  let n = x.replace(/\D/g, "").replace(/^00/, "");
  if (n.length > 10) n = n.replace(/^54/, "").replace(/^9(?=\d{10})/, "");
  n = n.replace(/^0/, "");
  if (n.length === 12) n = n.replace(/^(11|[23]\d{2,3})15/, "$1");
  return n.length === 10 && /^(11|[23])/.test(n) ? n : null;
}

/** Deja los datos prolijos y dice qué falta. */
export function revisarQr(d: Partial<Record<CampoQr, unknown>>) {
  const datos = datosQrVacios();
  const errores: Partial<Record<CampoQr, string>> = {};
  for (const c of CAMPOS_QR) datos[c] = String(d[c] ?? "").replace(/[\s\u0000-\u001f]+/g, " ").trim().slice(0, textosQr.campos[c].tope);
  if (!datos.mascota) errores.mascota = "Falta su nombre.";
  if (!datos.dueno) errores.dueno = "Falta tu nombre.";
  const mal = "Ponelo con el código de área (ej. 11 2345 6789).";
  if (!celular(datos.telefono)) errores.telefono = mal;
  if (datos.telefono2 && !celular(datos.telefono2)) errores.telefono2 = mal;
  return { datos, errores };
}

/** Los cuadraditos del QR: true = se graba. Con 38 caracteres en mayúscula entra en 25 × 25 y se lee aunque se raye un 15 %. */
export function cuadraditos(codigo: string): boolean[][] {
  const q = qrcode(0, "M");
  q.addData(`${BASE_QR}${codigo}`, "Alphanumeric");
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => q.isDark(y, x)));
}

/**
 * Los contornos del dibujo, en cuadraditos. Los pegados van unidos en una sola figura: con uno por uno,
 * el láser pasaría dos veces por cada línea compartida.
 */
export function contornos(m: boolean[][]): [number, number][][] {
  const hay = (x: number, y: number) => !!m[y]?.[x];
  // Cada borde va de un punto a otro con lo grabado a la derecha.
  const desde = new Map<string, [number, number][]>();
  const sumar = (a: [number, number], b: [number, number]) => desde.set(`${a}`, [...(desde.get(`${a}`) ?? []), b]);
  m.forEach((fila, y) =>
    fila.forEach((v, x) => {
      if (!v) return;
      if (!hay(x, y - 1)) sumar([x, y], [x + 1, y]);
      if (!hay(x + 1, y)) sumar([x + 1, y], [x + 1, y + 1]);
      if (!hay(x, y + 1)) sumar([x + 1, y + 1], [x, y + 1]);
      if (!hay(x - 1, y)) sumar([x, y + 1], [x, y]);
    }),
  );
  const figuras: [number, number][][] = [];
  while (desde.size) {
    const inicio = desde.keys().next().value!.split(",").map(Number) as [number, number];
    const figura: [number, number][] = [];
    let p = inicio;
    let dir: [number, number] = [0, 0];
    do {
      const salidas = desde.get(`${p}`)!;
      // Donde dos cuadraditos se tocan por la punta, se dobla a la derecha: quedan separados.
      const i = Math.max(0, salidas.findIndex((s) => s[0] - p[0] === -dir[1] && s[1] - p[1] === dir[0]));
      const [q] = salidas.splice(i, 1);
      if (!salidas.length) desde.delete(`${p}`);
      const nueva: [number, number] = [q[0] - p[0], q[1] - p[1]];
      if (nueva[0] !== dir[0] || nueva[1] !== dir[1]) figura.push(p);
      dir = nueva;
      p = q;
    } while (p[0] !== inicio[0] || p[1] !== inicio[1]);
    figuras.push(figura);
  }
  return figuras;
}

/** El archivo para el láser: a escala en milímetros, sin margen. Se graba lo negro. */
export function svgQr(codigo: string, mm: number) {
  const m = cuadraditos(codigo);
  const d = contornos(m).map((f) => `M${f.map((p) => p.join(" ")).join("L")}Z`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${mm}mm" height="${mm}mm" viewBox="0 0 ${m.length} ${m.length}"><path d="${d}" fill="#000" fill-rule="evenodd"/></svg>`;
}

/** Los links para cambiar los datos quedan en el navegador de quien compró: se muestran en /gracias y en el carrito. */
export interface QrGuardado {
  codigo: string;
  clave: string;
  mascota: string;
  fecha: number;
}
const GUARDADOS = "sanzo-qr";
export function qrGuardados(): QrGuardado[] {
  try {
    const x = JSON.parse(window.localStorage.getItem(GUARDADOS) ?? "[]");
    return Array.isArray(x) ? x : [];
  } catch {
    return [];
  }
}
export function guardarQr(q: QrGuardado) {
  try {
    window.localStorage.setItem(GUARDADOS, JSON.stringify([...qrGuardados(), q].slice(-12)));
  } catch {
    // Sin almacenamiento: el link igual va en el mail.
  }
}
export const linkQr = (codigo: string, clave?: string) => `/Q/${codigo}${clave ? `?editar=${clave}` : ""}`;
