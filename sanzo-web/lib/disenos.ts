import { disenosListos, marcos, marcosDe, type DisenoListo, type Marco } from "@/data/ediciones";

// Los diseños pregrabados: cómo se escriben en el pedido y cómo se arma la imagen con su marco.

export interface Elegido {
  diseno: DisenoListo;
  marco: Marco;
}
export const archivoDiseno = (id: string) => `/grabados/disenos/${id}.svg`;

/** Lo que se lee en el pedido: "Diseño Casco, edición Gran Premio, marco Rayos". */
export const textoDiseno = ({ diseno: d, marco: m }: Elegido) => `Diseño ${d.nombre}, edición ${d.edicion.nombre}${m.id === "solo" ? "" : `, marco ${m.nombre}`}`;
let porTexto: Map<string, Elegido> | undefined;
export function leerDiseno(texto: string): Elegido | undefined {
  if (!texto.startsWith("Diseño ")) return undefined;
  porTexto ??= new Map(disenosListos.flatMap((diseno) => marcosDe(diseno.edicion).map((marco) => [textoDiseno({ diseno, marco }), { diseno, marco }])));
  return porTexto.get(texto);
}

const cargadas = new Map<string, Promise<HTMLImageElement>>();
function cargar(id: string) {
  const ya = cargadas.get(id);
  if (ya) return ya;
  const p = (async () => {
    const img = document.createElement("img");
    img.src = archivoDiseno(id);
    await img.decode();
    return img;
  })();
  cargadas.set(id, p);
  p.catch(() => cargadas.delete(id));
  return p;
}

/** El diseño con su marco, en negro sobre transparente. `ancho` en píxeles. */
export async function armarDiseno({ diseno, marco }: Elegido, ancho: number) {
  const [img, borde] = await Promise.all([cargar(diseno.id), marco.caja ? cargar(`marco-${marco.id}`) : undefined]);
  const c = document.createElement("canvas");
  const x = c.getContext("2d");
  if (!x) throw new Error("Sin canvas");
  const [w, h] = [img.naturalWidth, img.naturalHeight];
  if (marco.id === "solo") {
    const k = Math.min(ancho / w, (ancho * 1.5) / h);
    [c.width, c.height] = [Math.round(w * k), Math.round(h * k)];
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  // Todos los marcos miden 600 × 900.
  const e = ancho / 600;
  [c.width, c.height] = [ancho, Math.round(ancho * 1.5)];
  const meter = ([cx, cy, cw, ch]: number[]) => {
    const k = Math.min(cw / w, ch / h);
    x.drawImage(img, (cx + (cw - w * k) / 2) * e, (cy + (ch - h * k) / 2) * e, w * k * e, h * k * e);
  };
  if (marco.id === "placa") {
    // Al revés: se graba el fondo y el dibujo queda del color del termo.
    x.beginPath();
    x.roundRect(0, 0, c.width, c.height, 34 * e);
    x.fill();
    x.globalCompositeOperation = "destination-out";
    meter([46, 46, 508, 808]);
  } else if (marco.id === "repetido") {
    const lado = 150;
    for (let fila = 0; fila < 6; fila++)
      for (let i = fila % 2 ? 0 : -0.5; i < 3; i++) if (i >= 0 || fila % 2 === 0) meter([i * 200 + 25, fila * 150 + 8, lado, lado - 16]);
  } else {
    if (borde) x.drawImage(borde, 0, 0, c.width, c.height);
    if (marco.caja) meter(marco.caja);
  }
  return c;
}

/** Listo para poner en la pieza. */
export async function imagenDiseno(e: Elegido) {
  const img = document.createElement("img");
  img.src = (await armarDiseno(e, 900)).toDataURL("image/png");
  await img.decode();
  return img;
}

/** Uno cualquiera, distinto del que está. */
export function alAzar(antes?: string): Elegido {
  const otros = disenosListos.filter((d) => d.id !== antes);
  const diseno = otros[Math.floor(Math.random() * otros.length)];
  const m = marcosDe(diseno.edicion).filter((x) => x.id !== "repetido");
  return { diseno, marco: m[Math.floor(Math.random() * m.length)] ?? marcos[0] };
}
