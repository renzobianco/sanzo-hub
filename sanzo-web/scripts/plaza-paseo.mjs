// Prepara las capas del paseo en la plaza del cierre a partir de public/inicio/plaza.webp (components/PaseoPlaza.tsx).
// Uso, desde sanzo-web: node scripts/plaza-paseo.mjs
// Deja en public/inicio: plaza-sola.webp (sin el que pasea), plaza-paseo.webp (sus recortes) y plaza-tapa.webp (la silueta de los que lo tapan).
import sharp from "sharp";

const DIR = "public/inicio/";
const { data: D, info } = await sharp(DIR + "plaza.webp").removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [W, H] = [info.width, info.height];
const CREMA = [244, 236, 227];
const dentro = (p, x, y) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [a, b] = p[i];
    const [d, e] = p[j];
    if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c;
  }
  return c;
};

// 1. Recortar cada figura: el contorno va a mano alzada, por afuera; el borde justo lo encuentra el relleno.
const FIGURAS = {
  hombre: [[262, 160], [300, 160], [312, 205], [290, 222], [300, 268], [345, 300], [352, 322], [336, 352], [318, 352], [312, 322], [300, 322], [340, 440], [362, 448], [356, 472], [312, 476], [296, 440], [268, 372], [240, 440], [246, 470], [200, 470], [200, 440], [236, 380], [246, 325], [236, 270], [256, 215], [254, 180]],
  salchicha: [[376, 382], [388, 384], [400, 402], [430, 408], [510, 404], [522, 374], [552, 368], [592, 390], [586, 408], [558, 412], [540, 440], [556, 478], [392, 478], [400, 430], [378, 404]],
  frente: [[905, 178], [990, 180], [1014, 240], [1012, 262], [1050, 290], [1082, 310], [1082, 354], [1058, 372], [1049, 394], [1074, 377], [1100, 372], [1140, 400], [1200, 490], [1250, 505], [1290, 466], [1316, 476], [1308, 540], [1275, 582], [1230, 572], [1060, 576], [1050, 590], [1002, 606], [860, 580], [740, 614], [650, 600], [634, 560], [650, 500], [700, 455], [815, 445], [812, 410], [838, 370], [866, 320], [868, 290], [890, 240]],
  gato: [[1702, 336], [1790, 336], [1800, 420], [1776, 470], [1772, 584], [1700, 586], [1620, 586], [1618, 550], [1640, 460], [1694, 420]],
  bulldog: [[1828, 304], [1926, 304], [1932, 350], [1974, 352], [1972, 388], [2050, 394], [2082, 560], [2050, 572], [1990, 560], [1960, 592], [1910, 592], [1900, 574], [1850, 572], [1852, 480], [1812, 420], [1812, 370]],
  pajaro: [[1500, 446], [1582, 474], [1560, 508], [1520, 508], [1500, 480]],
};
const R = 3;
async function recortar(p) {
  const xs = p.map((q) => q[0]);
  const ys = p.map((q) => q[1]);
  const x0 = Math.min(...xs) - 4;
  const y0 = Math.min(...ys) - 4;
  const w = Math.max(...xs) + 5 - x0;
  const h = Math.min(H, Math.max(...ys) + 5) - y0;
  const gordo = new Uint8Array(w * h);
  const afuera = new Uint8Array(w * h);
  const cola = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!dentro(p, x + x0, y + y0)) {
        afuera[y * w + x] = 1;
        cola.push(y * w + x);
        continue;
      }
      const i = ((y + y0) * W + x + x0) * 3;
      if (D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11 >= 195 && D[i] - D[i + 2] <= 48) continue;
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) if (x + a >= 0 && y + b >= 0 && x + a < w && y + b < h && a * a + b * b <= R * R + 1) gordo[(y + b) * w + x + a] = 1;
    }
  const vecinos = (k) => [k % w < w - 1 ? k + 1 : -1, k % w ? k - 1 : -1, k + w, k - w].filter((q) => q >= 0 && q < w * h);
  while (cola.length)
    for (const q of vecinos(cola.pop()))
      if (!afuera[q] && !gordo[q]) {
        afuera[q] = 1;
        cola.push(q);
      }
  // Devuelve lo que engordó el borde y se queda con el pedazo más grande.
  const r = R - 1;
  const m = new Uint8Array(w * h).fill(1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (a * a + b * b <= r * r + 1 && (x + a < 0 || y + b < 0 || x + a >= w || y + b >= h || afuera[(y + b) * w + x + a])) m[y * w + x] = 0;
  const id = new Int32Array(w * h);
  let mayor = 0;
  let cual = 0;
  for (let k = 0, c = 0; k < w * h; k++) {
    if (!m[k] || id[k]) continue;
    id[k] = ++c;
    let t = 0;
    for (const q = [k]; q.length; t++)
      for (const v of vecinos(q.pop()))
        if (m[v] && !id[v]) {
          id[v] = c;
          q.push(v);
        }
    if (t > mayor) [mayor, cual] = [t, c];
  }
  const alfa = await sharp(Buffer.from(Array.from(id, (v) => (v === cual ? 255 : 0))), { raw: { width: w, height: h, channels: 1 } }).blur(0.7).extractChannel(0).raw().toBuffer();
  const d = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      D.copy(d, k, ((y + y0) * W + x + x0) * 3, ((y + y0) * W + x + x0) * 3 + 3);
      d[k + 3] = alfa[k / 4];
    }
  return { x0, y0, w, h, d };
}
const figura = Object.fromEntries(await Promise.all(Object.entries(FIGURAS).map(async ([n, p]) => [n, await recortar(p)])));

// 2. Separar lo que se mueve del que pasea y del salchicha.
const parte = (c, si, no = []) => {
  const d = Buffer.from(c.d);
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if ((si && !dentro(si, x + c.x0 + 0.5, y + c.y0 + 0.5)) || no.some((n) => dentro(n, x + c.x0 + 0.5, y + c.y0 + 0.5))) d[(y * c.w + x) * 4 + 3] = 0;
  return { ...c, d };
};
const { hombre, salchicha } = figura;
const PIEZAS = {
  cuerpo: parte(hombre, [[196, 150], [370, 150], [370, 360], [312, 360], [312, 322], [300, 319], [272, 324], [247, 321], [232, 325], [196, 322]]),
  pierna: parte(hombre, [[246, 322], [302, 322], [330, 436], [366, 444], [366, 482], [306, 482], [306, 446], [293, 402], [284, 382], [266, 358], [251, 336]]),
  perro: parte(salchicha, null, [[[372, 360], [392, 360], [404, 398], [424, 404], [424, 419], [404, 416], [372, 396]], [[380, 452], [424, 452], [424, 490], [380, 490]], [[418, 452], [430, 441], [440, 438], [456, 442], [480, 449], [497, 456], [520, 458], [532, 452], [570, 450], [570, 490], [418, 490]]]),
  cola: parte(salchicha, [[372, 364], [392, 364], [404, 398], [429, 403], [429, 419], [404, 416], [376, 396]]),
  pataA: parte(salchicha, [[392, 440], [416, 430], [432, 440], [420, 456], [414, 482], [388, 482]]),
  pataB: parte(salchicha, [[430, 440], [436, 430], [452, 434], [447, 452], [460, 465], [462, 482], [440, 482], [430, 460]]),
  pataC: parte(salchicha, [[494, 482], [489, 466], [498, 452], [524, 454], [513, 468], [508, 482]]),
  pataD: parte(salchicha, [[508, 440], [536, 428], [546, 444], [562, 482], [530, 482], [520, 462]]),
};

// 3. La plaza sin ellos ni la correa.
const sola = Buffer.from(D);
const borrar = (x, y) => x >= 0 && y >= 0 && x < W && y < H && sola.set(CREMA, (y * W + x) * 3);
for (const c of [hombre, salchicha]) for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.d[(y * c.w + x) * 4 + 3] > 20) for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) borrar(x + c.x0 + a, y + c.y0 + b);
const ZONA = [
  [[262, 160], [300, 160], [312, 205], [290, 222], [300, 268], [345, 300], [352, 322], [336, 352], [300, 322], [340, 440], [372, 446], [372, 490], [196, 490], [200, 440], [236, 380], [246, 325], [236, 270], [256, 215], [254, 180]],
  [[374, 382], [400, 402], [510, 404], [522, 374], [592, 390], [586, 408], [558, 440], [600, 466], [600, 490], [374, 490], [400, 430]],
];
for (let y = 150; y < 495; y++) for (let x = 190; x < 605; x++) if (ZONA.some((z) => dentro(z, x, y))) borrar(x, y);
for (let t = 0; t <= 1; t += 0.0008)
  for (let a = -9; a <= 9; a++)
    for (let b = -3; b <= 3; b++) {
      const x = Math.round(342 + 180 * t + b);
      const y = Math.round(316 + 87 * t + Math.sin(t * Math.PI) * 8 + a);
      const k = (y * W + x) * 3;
      if (D[k] - D[k + 2] > 45) for (let q = -2; q <= 2; q++) for (let w = -2; w <= 2; w++) borrar(x + w, y + q);
    }
await sharp(sola, { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 82 }).toFile(DIR + "plaza-sola.webp");

// 4. La silueta de los que lo tapan, en negro.
const tapa = await sharp({ create: { width: W, height: H, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(["frente", "gato", "bulldog", "pajaro"].map((n) => figura[n]).map((c) => ({ input: Buffer.from(c.d.map((v, i) => (i % 4 === 3 ? v : 0))), raw: { width: c.w, height: c.h, channels: 4 }, left: c.x0, top: c.y0 })))
  .png()
  .toBuffer();
await sharp(tapa).resize(1600).webp({ quality: 20, alphaQuality: 70 }).toFile(DIR + "plaza-tapa.webp");

// 5. Los recortes en una sola imagen. Imprime sus lugares, para PIEZAS de components/PaseoPlaza.tsx.
const lista = await Promise.all(
  Object.entries(PIEZAS).map(async ([n, c]) => {
    const xs = [];
    const ys = [];
    for (let k = 0; k < c.w * c.h; k++) if (c.d[k * 4 + 3] > 8) (xs.push(k % c.w), ys.push((k / c.w) | 0));
    const [left, top] = [Math.min(...xs), Math.min(...ys)];
    const [width, height] = [Math.max(...xs) - left + 1, Math.max(...ys) - top + 1];
    return { n, x: c.x0 + left, y: c.y0 + top, width, height, input: await sharp(c.d, { raw: { width: c.w, height: c.h, channels: 4 } }).extract({ left, top, width, height }).png().toBuffer() };
  }),
);
let [x, y, fila] = [0, 0, 0];
const ANCHO = 440;
for (const l of lista.sort((a, b) => b.height - a.height)) {
  if (x + l.width > ANCHO) [x, y, fila] = [0, y + fila + 4, 0];
  [l.left, l.top] = [x, y];
  x += l.width + 4;
  fila = Math.max(fila, l.height);
}
await sharp({ create: { width: ANCHO, height: y + fila, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(lista).webp({ quality: 84, alphaQuality: 90 }).toFile(DIR + "plaza-paseo.webp");
console.log(`hoja: [${ANCHO}, ${y + fila}]`);
for (const l of lista) console.log(`  ${l.n}: [${[l.left, l.top, l.width, l.height, l.x, l.y].join(", ")}],`);
