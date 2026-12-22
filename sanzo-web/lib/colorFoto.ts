/** Tomar un color de la foto del cliente y buscar el filamento más parecido. Todo en el navegador. */

type Lab = [number, number, number];

function aLab(hex: string): Lab {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function colorMasCercano<T extends { hex: string }>(hex: string, paleta: T[]): T {
  const [l, a, b] = aLab(hex);
  // La luz de la foto cambia mucho lo claro u oscuro: pesa menos que el tono.
  const lejos = (o: Lab) => ((o[0] - l) * 0.45) ** 2 + (o[1] - a) ** 2 + (o[2] - b) ** 2;
  return paleta.reduce((m, c) => (lejos(aLab(c.hex)) < lejos(aLab(m.hex)) ? c : m));
}

/** Color alrededor de donde tocó (x, y de 0 a 1). */
export function colorEnFoto(img: HTMLImageElement, x: number, y: number) {
  const lado = 24;
  const zona = Math.max(4, Math.min(img.naturalWidth, img.naturalHeight) * 0.03);
  const c = document.createElement("canvas");
  c.width = c.height = lado;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, x * img.naturalWidth - zona / 2, y * img.naturalHeight - zona / 2, zona, zona, 0, 0, lado, lado);
  const d = ctx.getImageData(0, 0, lado, lado).data;
  const puntos: number[][] = [];
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 127) puntos.push([d[i], d[i + 1], d[i + 2]]);
  if (!puntos.length) return "#ffffff";
  // Se queda con la mitad más clara: las arrugas y sombras de la ropa ensucian el color.
  puntos.sort((p, q) => q[0] + q[1] + q[2] - p[0] - p[1] - p[2]);
  const claros = puntos.slice(0, Math.ceil(puntos.length / 2));
  return `#${[0, 1, 2].map((k) => Math.round(claros.reduce((s, p) => s + p[k], 0) / claros.length).toString(16).padStart(2, "0")).join("")}`;
}
