// Dibuja un código QR, sin librerías. Solo lo que usan las chapitas: direcciones en MAYÚSCULAS (así entran en menos cuadraditos y cada uno
// se graba más grande) y corrección de errores M (aguanta un 15 % rayado). Versiones 1 a 3: hasta 61 caracteres.
const LETRAS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";
/** Por versión: cuántos bytes de datos y cuántos de corrección. */
const VERSIONES = [[16, 10], [28, 16], [44, 26]] as const;

const EXP: number[] = [];
const LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  LOG[x] = i;
  x <<= 1;
  if (x & 256) x ^= 0x11d;
}
const por = (a: number, b: number) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function correccion(datos: number[], n: number) {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const s = new Array<number>(g.length + 1).fill(0);
    g.forEach((c, j) => {
      s[j] ^= c;
      s[j + 1] ^= por(c, EXP[i]);
    });
    g = s;
  }
  const r = [...datos, ...new Array<number>(n).fill(0)];
  for (let i = 0; i < datos.length; i++) {
    const f = r[i];
    if (f) g.forEach((c, j) => (r[i + j] ^= por(c, f)));
  }
  return r.slice(datos.length);
}

const MASCARAS: ((f: number, c: number) => boolean)[] = [
  (f, c) => (f + c) % 2 === 0,
  (f) => f % 2 === 0,
  (_, c) => c % 3 === 0,
  (f, c) => (f + c) % 3 === 0,
  (f, c) => (Math.floor(f / 2) + Math.floor(c / 3)) % 2 === 0,
  (f, c) => ((f * c) % 2) + ((f * c) % 3) === 0,
  (f, c) => (((f * c) % 2) + ((f * c) % 3)) % 2 === 0,
  (f, c) => (((f + c) % 2) + ((f * c) % 3)) % 2 === 0,
];

/** Qué tan difícil es de leer (las cuatro reglas del estándar): se queda la máscara con menos. */
function puntaje(m: boolean[][]) {
  const n = m.length;
  let p = 0;
  let negros = 0;
  const lineas = [...m.map((f) => f), ...m.map((_, c) => m.map((f) => f[c]))];
  for (const l of lineas) {
    let largo = 1;
    for (let i = 1; i <= n; i++) {
      if (i < n && l[i] === l[i - 1]) largo++;
      else {
        if (largo >= 5) p += largo - 2;
        largo = 1;
      }
    }
    const s = l.map((x) => (x ? "1" : "0")).join("");
    for (let i = 0; i + 11 <= n; i++) if (["10111010000", "00001011101"].includes(s.slice(i, i + 11))) p += 40;
  }
  for (let f = 0; f < n; f++)
    for (let c = 0; c < n; c++) {
      if (m[f][c]) negros++;
      if (f && c && m[f][c] === m[f - 1][c] && m[f][c] === m[f][c - 1] && m[f][c] === m[f - 1][c - 1]) p += 3;
    }
  return p + Math.floor(Math.abs((negros * 100) / (n * n) - 50) / 5) * 10;
}

/** El QR en cuadraditos: true = negro (lo que se graba). */
export function qr(texto: string): boolean[][] {
  if ([...texto].some((x) => !LETRAS.includes(x))) throw new Error("El QR solo lleva mayúsculas, números y : / . -");
  const bits: number[] = [];
  const poner = (v: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1);
  };
  poner(0b0010, 4);
  poner(texto.length, 9);
  for (let i = 0; i < texto.length; i += 2) {
    const a = LETRAS.indexOf(texto[i]);
    if (i + 1 < texto.length) poner(a * 45 + LETRAS.indexOf(texto[i + 1]), 11);
    else poner(a, 6);
  }
  const v = VERSIONES.findIndex(([d]) => bits.length <= d * 8);
  if (v < 0) throw new Error("No entra en el QR");
  const [nDatos, nEc] = VERSIONES[v];
  poner(0, Math.min(4, nDatos * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const datos: number[] = [];
  for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let i = 0; datos.length < nDatos; i++) datos.push(i % 2 ? 0x11 : 0xec);
  const todo = [...datos, ...correccion(datos, nEc)].flatMap((b) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (b >> i) & 1));

  const n = 21 + v * 4;
  const m: (boolean | null)[][] = Array.from({ length: n }, () => new Array<boolean | null>(n).fill(null));
  // Los tres cuadrados grandes de las esquinas, con su borde blanco.
  for (const [f0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]])
    for (let f = -1; f < 8; f++)
      for (let c = -1; c < 8; c++) {
        if (m[f0 + f]?.[c0 + c] === undefined) continue;
        const borde = Math.max(Math.abs(f - 3), Math.abs(c - 3));
        m[f0 + f][c0 + c] = borde !== 2 && borde < 4;
      }
  // El cuadradito de abajo a la derecha.
  if (v) for (let f = -2; f <= 2; f++) for (let c = -2; c <= 2; c++) m[n - 7 + f][n - 7 + c] = Math.max(Math.abs(f), Math.abs(c)) !== 1;
  for (let i = 8; i < n - 8; i++) m[6][i] = m[i][6] = i % 2 === 0;
  const formato: [number, number][][] = [
    [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]],
    [...Array.from({ length: 7 }, (_, i): [number, number] => [n - 1 - i, 8]), ...Array.from({ length: 8 }, (_, i): [number, number] => [8, n - 8 + i])],
  ];
  for (const g of formato) for (const [f, c] of g) m[f][c] = false;
  m[n - 8][8] = true;
  // Los datos, en zigzag desde abajo a la derecha.
  const libres: [number, number][] = [];
  for (let c = n - 1, sube = true; c > 0; c -= 2, sube = !sube) {
    if (c === 6) c--;
    for (let i = 0; i < n; i++) for (const x of [c, c - 1]) if (m[sube ? n - 1 - i : i][x] === null) libres.push([sube ? n - 1 - i : i, x]);
  }
  let mejor: { p: number; q: boolean[][] } | null = null;
  MASCARAS.forEach((mascara, k) => {
    const q = m.map((f) => f.map((x) => !!x));
    libres.forEach(([f, c], i) => (q[f][c] = !!(todo[i] ?? 0) !== mascara(f, c)));
    // Corrección M = 00, y la máscara: 5 bits + 10 de control.
    let r = k << 10;
    for (let i = 14; i >= 10; i--) if ((r >> i) & 1) r ^= 0x537 << (i - 10);
    const fmt = ((k << 10) | r) ^ 0x5412;
    for (const g of formato) g.forEach(([f, c], i) => (q[f][c] = !!((fmt >> (14 - i)) & 1)));
    const p = puntaje(q);
    if (!mejor || p < mejor.p) mejor = { p, q };
  });
  return mejor!.q;
}

/** El QR en una imagen. `tinta`: el color de lo que se graba. `aire`: cuántos cuadraditos vacíos alrededor. Sin `fondo` queda transparente. */
export function imagenQr(texto: string, { tinta, fondo, aire, paso }: { tinta: string; fondo?: string; aire: number; paso: number }) {
  const m = qr(texto);
  const c = document.createElement("canvas");
  c.width = c.height = (m.length + aire * 2) * paso;
  const x = c.getContext("2d")!;
  if (fondo) (x.fillStyle = fondo), x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = tinta;
  m.forEach((f, i) => f.forEach((negro, j) => negro && x.fillRect((j + aire) * paso, (i + aire) * paso, paso, paso)));
  return c;
}
