/** Resultado de pasar una imagen a "grabado láser", listo para la vista previa. */
export interface Grabado {
  /** Lo quemado: blanco con transparencia (PNG data URL). La vista lo pinta del color del grabado de cada cuerina. */
  grabado: string;
  /** Ancho / alto del grabado (ya recortado a lo que tiene dibujo). */
  proporcion: number;
  /** Contorno para recortar el parche siguiendo el dibujo ("Su silueta"): blanco lleno, con un margen alrededor. */
  silueta: string;
  proporcionSilueta: number;
  /** Margen de la silueta alrededor del grabado (parte del ancho y del alto de la silueta). */
  margen: { x: number; y: number };
  /** La cara elegida no sale bien (borrosa, muy chica o sin poder sacarle el fondo): conviene mostrar «Tu imagen» y no esto. */
  flojo: boolean;
}

function lienzo(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Sin canvas");
  return { canvas, ctx };
}

/** Desenfoque gaussiano separable (para las líneas y el relleno del grabado). */
function desenfocar(src: Float32Array, w: number, h: number, sigma: number) {
  const r = Math.max(1, Math.ceil(sigma * 3));
  const nucleo = new Float32Array(r * 2 + 1);
  let suma = 0;
  for (let i = -r; i <= r; i++) suma += nucleo[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma));
  for (let i = 0; i < nucleo.length; i++) nucleo[i] /= suma;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let i = -r; i <= r; i++) v += src[y * w + Math.min(w - 1, Math.max(0, x + i))] * nucleo[i + r];
      tmp[y * w + x] = v;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let i = -r; i <= r; i++) v += tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x] * nucleo[i + r];
      out[y * w + x] = v;
    }
  return out;
}

const percentil = (vals: number[], p: number) => {
  const o = [...vals].sort((a, b) => a - b);
  return o[Math.min(o.length - 1, Math.floor(o.length * p))] ?? 0;
};

/** Todo se dibuja en este tamaño: así el grosor de las líneas no depende de la foto. */
const LADO_TRAZOS = 640;
/** Qué parte de la cara queda grabada, como mínimo y como máximo. */
const MENOS_CARGADO = 0.43, MAS_CARGADO = 0.47;
/** Menos nitidez que esto es una foto borrosa. */
const DETALLE_MINIMO = 0.014;

/** Junta de a un grupo por vez los puntos que se tocan y cumplen `vale`. Devuelve el número de grupo de cada punto y cuántos tiene cada uno. */
function grupos(vale: (i: number) => boolean, w: number, h: number) {
  const grupo = new Int32Array(w * h);
  const cuantos = [0];
  const pila: number[] = [];
  const sumar = (p: number, n: number) => {
    if (grupo[p] || !vale(p)) return;
    grupo[p] = n;
    pila.push(p);
  };
  for (let i = 0; i < w * h; i++) {
    if (grupo[i] || !vale(i)) continue;
    const n = cuantos.push(0) - 1;
    sumar(i, n);
    while (pila.length) {
      const p = pila.pop()!;
      cuantos[n]++;
      const x = p % w;
      if (x > 0) sumar(p - 1, n);
      if (x < w - 1) sumar(p + 1, n);
      if (p >= w) sumar(p - w, n);
      if (p < w * (h - 1)) sumar(p + w, n);
    }
  }
  return { grupo, cuantos };
}

/**
 * De lo que dice el modelo a una silueta limpia: una sola pieza, sin agujeros ni flecos. Con fotos borrosas o quemadas el modelo duda
 * y deja la cara a medio marcar, por eso el corte entre mascota y fondo se busca en cada foto y no es fijo.
 */
function silueta(m: Float32Array, w: number, h: number): Float32Array {
  const suave = desenfocar(m, w, h, 5);
  const cuenta = new Float64Array(256);
  for (const v of suave) cuenta[Math.min(255, Math.max(0, Math.round(v * 255)))]++;
  const N = w * h;
  let todo = 0;
  for (let i = 0; i < 256; i++) todo += i * cuenta[i];
  let abajo = 0, suma = 0, mejor = -1, corte = 0.5;
  for (let i = 0; i < 255; i++) {
    abajo += cuenta[i];
    suma += i * cuenta[i];
    if (!abajo || abajo === N) continue;
    const separa = abajo * (N - abajo) * (suma / abajo - (todo - suma) / (N - abajo)) ** 2;
    if (separa > mejor) (mejor = separa), (corte = (i + 0.5) / 255);
  }
  corte = Math.min(0.5, Math.max(0.15, corte));
  const { grupo, cuantos } = grupos((i) => suave[i] > corte, w, h);
  const mayor = cuantos.indexOf(Math.max(...cuantos));
  const esSujeto = (i: number) => mayor > 0 && grupo[i] === mayor;
  // Lo que no es mascota y no llega al borde es un agujero.
  const fondo = grupos((i) => !esSujeto(i), w, h);
  const alBorde = new Set<number>();
  for (let x = 0; x < w; x++) alBorde.add(fondo.grupo[x]).add(fondo.grupo[(h - 1) * w + x]);
  for (let y = 0; y < h; y++) alBorde.add(fondo.grupo[y * w]).add(fondo.grupo[y * w + w - 1]);
  const out = new Float32Array(N);
  for (let i = 0; i < N; i++) out[i] = esSujeto(i) || !alBorde.has(fondo.grupo[i]) ? 1 : 0;
  return out;
}

/**
 * Una foto en líneas que siguen el pelo, como las chapitas de verdad: sin grises ni rellenos (Santi, 2026-12-23 y 24).
 * Primero empareja la luz por zonas (para que un perro negro o uno blanco también tengan dibujo), después busca hacia dónde va el pelo
 * en cada punto y marca los bordes a lo largo de esa dirección. `sujeto`: 1 = la mascota, 0 = el fondo.
 */
function trazos(lum: Float32Array, sujeto: Float32Array, w: number, h: number, conContorno: boolean) {
  const N = w * h;
  const peso = Float32Array.from(sujeto, (v) => v + 1e-3);
  const nuevo = (f: (i: number) => number) => {
    const o = new Float32Array(N);
    for (let i = 0; i < N; i++) o[i] = f(i);
    return o;
  };
  const ZONA = 23;
  const pz = desenfocar(peso, w, h, ZONA);
  const media = desenfocar(nuevo((i) => lum[i] * peso[i]), w, h, ZONA);
  for (let i = 0; i < N; i++) media[i] /= pz[i];
  const varia = desenfocar(nuevo((i) => (lum[i] - media[i]) ** 2 * peso[i]), w, h, ZONA);
  const pareja = nuevo((i) => Math.min(1, Math.max(0, 0.5 + (lum[i] - media[i]) / (Math.sqrt(varia[i] / pz[i]) * 3.2 + 0.06))));
  // Suaviza sin borrar los bordes.
  const cerca: [number, number, number][] = [];
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 10) cerca.push([x, y, Math.exp(-(x * x + y * y) / 32)]);
  const parecido = Float32Array.from({ length: 256 }, (_, i) => Math.exp(-((i / 255) ** 2) / (2 * 0.13 ** 2)));
  const n = new Float32Array(N);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = pareja[y * w + x];
      let suma = 0, total = 0;
      for (const [dx, dy, k] of cerca) {
        const v = pareja[Math.min(h - 1, Math.max(0, y + dy)) * w + Math.min(w - 1, Math.max(0, x + dx))];
        const q = k * parecido[(Math.abs(v - c) * 255) | 0];
        suma += v * q;
        total += q;
      }
      n[y * w + x] = suma / total;
    }
  // Hacia dónde va el pelo en cada punto.
  const xx = new Float32Array(N), xy = new Float32Array(N), yy = new Float32Array(N);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = n[i - w + 1] + 2 * n[i + 1] + n[i + w + 1] - n[i - w - 1] - 2 * n[i - 1] - n[i + w - 1];
      const gy = n[i + w - 1] + 2 * n[i + w] + n[i + w + 1] - n[i - w - 1] - 2 * n[i - w] - n[i - w + 1];
      xx[i] = gx * gx;
      xy[i] = gx * gy;
      yy[i] = gy * gy;
    }
  const [E, F, G] = [xx, xy, yy].map((a) => desenfocar(a, w, h, 2.6));
  const tx = new Float32Array(N), ty = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = 0.5 * Math.atan2(2 * F[i], E[i] - G[i]);
    tx[i] = -Math.sin(a);
    ty[i] = Math.cos(a);
  }
  const leer = (a: Float32Array, x: number, y: number) => {
    x = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x;
    y = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
    const X = x | 0, Y = y | 0, fx = x - X, fy = y - Y, i = Y * w + X;
    return (a[i] * (1 - fx) + a[i + 1] * fx) * (1 - fy) + (a[i + w] * (1 - fx) + a[i + w + 1] * fx) * fy;
  };
  const adentro = desenfocar(sujeto, w, h, 2);
  // De un lado al otro del trazo: qué tan marcado está.
  const S1 = 1.15, S2 = S1 * 1.6, FUERZA = 20, PLANO = 0.9, ANCHO = Math.floor(3 * S2);
  const k1: number[] = [], k2: number[] = [];
  let t1 = 0, t2 = 0;
  for (let i = -ANCHO; i <= ANCHO; i++) {
    t1 += k1[i + ANCHO] = Math.exp((-i * i) / 2 / S1 ** 2);
    t2 += k2[i + ANCHO] = Math.exp((-i * i) / 2 / S2 ** 2);
  }
  const marca = new Float32Array(N);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      // Fuera de la mascota no hace falta calcular (con margen, porque después se mezcla a lo largo).
      if (adentro[i] < 0.001) continue;
      let a = 0, b = 0;
      for (let j = -ANCHO; j <= ANCHO; j++) {
        const v = leer(n, x + ty[i] * j, y - tx[i] * j);
        a += v * k1[j + ANCHO];
        b += v * k2[j + ANCHO];
      }
      // Lo oscuro parejo pesa menos que los trazos: si no, un perro negro queda hecho una mancha.
      marca[i] = 0.5 + PLANO * (a / t1 - 0.5) + FUERZA * (a / t1 - b / t2);
    }
  // A lo largo del pelo: une los puntos en trazos.
  const LARGO = 9;
  const kl = Array.from({ length: LARGO + 1 }, (_, i) => Math.exp((-i * i) / 2 / (LARGO / 2.2) ** 2));
  const total = kl.reduce((s, v, i) => s + v * (i ? 2 : 1), 0);
  const valor = new Float32Array(N).fill(1);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const m = adentro[i];
      if (m > 0.5) {
        let suma = marca[i];
        for (const lado of [1, -1]) {
          let px = x, py = y, dx = tx[i] * lado, dy = ty[i] * lado;
          for (let j = 1; j <= LARGO; j++) {
            px += dx;
            py += dy;
            const c = Math.min(h - 1, Math.max(0, Math.round(py))) * w + Math.min(w - 1, Math.max(0, Math.round(px)));
            const s = tx[c] * dx + ty[c] * dy < 0 ? -1 : 1;
            dx = tx[c] * s;
            dy = ty[c] * s;
            suma += (adentro[c] < 0.001 ? 1 : leer(marca, px, py)) * kl[j];
          }
        }
        valor[i] = suma / total;
      }
    }
  // La misma cantidad de grabado para todas: un perro blanco no queda vacío ni uno de rulos, cargado.
  const orden = valor.filter((_, i) => adentro[i] > 0.5).sort();
  const parte = (p: number) => orden[Math.min(orden.length - 1, Math.floor(orden.length * p))] ?? 0.5;
  const corte = Math.min(0.8, Math.max(0.3, Math.min(parte(MAS_CARGADO), Math.max(parte(MENOS_CARGADO), 0.5))));
  const out = new Float32Array(N);
  for (let i = 0; i < N; i++) {
      const m = adentro[i], v = valor[i];
      const t = v >= corte ? 0 : Math.tanh(8 * (corte - v));
      const c = Math.min(1, Math.max(0, (t - 0.3) / 0.4));
      let q = c * c * (3 - 2 * c);
      // El contorno, un poco más grueso (Santi, 2026-12-23).
      if (conContorno) q = Math.max(q, Math.min(1, 2 * Math.max(0, 1 - Math.abs(m - 0.5) / 0.38)));
      out[i] = q;
    }
  // Qué tan nítida es la cara: cuánto cambia al desenfocarla un poco.
  const [fino, menosFino] = [desenfocar(n, w, h, 1.6), desenfocar(n, w, h, 2.6)];
  const cambios: number[] = [];
  for (let i = 0; i < N; i++) if (adentro[i] > 0.9) cambios.push(Math.abs(fino[i] - menosFino[i]));
  return { dibujo: out, detalle: percentil(cambios, 0.9) };
}

/** ¿Es un logo o un dibujo? Casi todo es claro u oscuro, sin tonos en el medio. */
function esDibujo(lum: Float32Array) {
  let medio = 0;
  for (const v of lum) if (v > 0.22 && v < 0.82) medio++;
  return medio / lum.length < 0.12;
}

/** La cara elegida en la foto: el centro y el radio del círculo, en píxeles de la foto. */
export interface Encuadre {
  x: number;
  y: number;
  radio: number;
}

/** Modelo para sacar el fondo (ISNet general, 8 bits, con entrada de 640×640: tarda la tercera parte que con 1024). Se baja la primera vez que alguien sube una foto. */
const MODELO_FONDO = "/modelos/isnet-640.onnx";
const LADO_MODELO = 640;
let sesionFondo: Promise<import("onnxruntime-web/wasm").InferenceSession> | null = null;

/** Se puede llamar antes de tener la foto lista, para que después no haya que esperar. */
export async function cargarModelo() {
  const ort = await import("onnxruntime-web/wasm");
  if (!sesionFondo) {
    // El motor (wasm) va servido por la web, en public/ort (copiado de onnxruntime-web/dist, misma versión).
    ort.env.wasm.wasmPaths = "/ort/";
    ort.env.wasm.numThreads = 1;
    sesionFondo = ort.InferenceSession.create(MODELO_FONDO, { executionProviders: ["wasm"], logSeverityLevel: 3 });
    sesionFondo.catch(() => (sesionFondo = null));
  }
  return sesionFondo;
}

/**
 * Qué parte de la imagen es lo importante (el perro, la persona, el logo) y qué es fondo: 1 = sujeto, 0 = fondo,
 * del tamaño w×h. null si no se pudo (sin red, celular sin memoria…): entonces se graba la imagen entera.
 */
async function mascaraSujeto(bmp: CanvasImageSource, w: number, h: number, otraVez = true): Promise<Float32Array | null> {
  try {
    const ort = await import("onnxruntime-web/wasm");
    const sesion = await cargarModelo();
    const L = LADO_MODELO;
    const { ctx } = lienzo(L, L);
    ctx.drawImage(bmp, 0, 0, L, L);
    const px = ctx.getImageData(0, 0, L, L).data;
    const entrada = new Float32Array(3 * L * L);
    for (let i = 0; i < L * L; i++) {
      entrada[i] = px[i * 4] / 255 - 0.5;
      entrada[L * L + i] = px[i * 4 + 1] / 255 - 0.5;
      entrada[2 * L * L + i] = px[i * 4 + 2] / 255 - 0.5;
    }
    const res = await sesion.run({ [sesion.inputNames[0]]: new ort.Tensor("float32", entrada, [1, 3, L, L]) });
    const salida = res[sesion.outputNames[0]].data as Float32Array;
    let mn = Infinity, mx = -Infinity;
    for (const v of salida) {
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    const rango = Math.max(1e-6, mx - mn);
    // A w×h con el canvas (escala bien y rápido).
    const m = lienzo(L, L);
    const img = m.ctx.createImageData(L, L);
    for (let i = 0; i < L * L; i++) {
      const v = Math.round(((salida[i] - mn) / rango) * 255);
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
      img.data[i * 4 + 3] = 255;
    }
    m.ctx.putImageData(img, 0, 0);
    const chico = lienzo(w, h);
    chico.ctx.drawImage(m.canvas, 0, 0, w, h);
    const dm = chico.ctx.getImageData(0, 0, w, h).data;
    const mascara = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) mascara[i] = dm[i * 4] / 255;
    return mascara;
  } catch {
    // Se cortó la señal o faltó memoria un momento: se prueba una vez más desde cero.
    sesionFondo = null;
    return otraVez ? mascaraSujeto(bmp, w, h, false) : null;
  }
}

/**
 * Convierte cualquier imagen en cómo se vería grabada con láser. Una foto (`foto`): se le saca el fondo solo y
 * queda en trazos finos, como un grabado de verdad. Con `encuadre` se graba solo la cara, aunque la foto sea de lejos o de cuerpo entero.
 * Un dibujo a mano (`foto: false`): lo oscuro se quema tal cual. Además recorta los bordes vacíos y arma
 * el contorno para la forma "Su silueta".
 */
export async function aGrabadoLaser(archivo: File, { lado = 480, foto = true, sacarFondo = true, encuadre }: { lado?: number; foto?: boolean; sacarFondo?: boolean; encuadre?: Encuadre } = {}): Promise<Grabado> {
  const bmp = await createImageBitmap(archivo);
  if (foto) lado = LADO_TRAZOS;
  // Con la cara elegida se recorta de la foto original: así no pierde detalle aunque ocupe poco.
  const zona = encuadre ? { x: encuadre.x - encuadre.radio, y: encuadre.y - encuadre.radio, w: encuadre.radio * 2, h: encuadre.radio * 2 } : { x: 0, y: 0, w: bmp.width, h: bmp.height };
  const k = foto ? lado / Math.max(zona.w, zona.h) : Math.min(1, lado / Math.max(zona.w, zona.h));
  const w = Math.max(1, Math.round(zona.w * k));
  const h = Math.max(1, Math.round(zona.h * k));
  const { canvas: recorte, ctx } = lienzo(w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, -zona.x * k, -zona.y * k, bmp.width * k, bmp.height * k);
  // Sacar el fondo baja 46 MB y usa mucha memoria: en celulares flojos se saltea (sacarFondo: false).
  let mascara: Float32Array | null = null;
  let menosDuda = Infinity;
  if (foto && sacarFondo && encuadre) {
    // Con la cara llenando el cuadro el modelo se confunde y la borra: se le muestra un poco más de foto y después se corta al círculo.
    // Si igual duda (fotos quemadas o borrosas), se le muestra la foto entera, donde se ve la mascota completa.
    for (const veces of [1.6, Infinity]) {
      const R = encuadre.radio * veces;
      const [ax, ay] = [Math.max(0, encuadre.x - R), Math.max(0, encuadre.y - R)];
      const [aw, ah] = [Math.min(bmp.width, encuadre.x + R) - ax, Math.min(bmp.height, encuadre.y + R) - ay];
      const ka = Math.min(k, LADO_MODELO / Math.max(aw, ah));
      const amplio = lienzo(Math.max(1, Math.round(aw * ka)), Math.max(1, Math.round(ah * ka)));
      const [mw, mh] = [amplio.canvas.width, amplio.canvas.height];
      amplio.ctx.imageSmoothingQuality = "high";
      amplio.ctx.drawImage(bmp, ax, ay, aw, ah, 0, 0, mw, mh);
      const m = await mascaraSujeto(amplio.canvas, mw, mh);
      if (!m) break;
      const cual = new Float32Array(w * h);
      let duda = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const mx = Math.floor((x / k + zona.x - ax) * ka), my = Math.floor((y / k + zona.y - ay) * ka);
          if (mx < 0 || my < 0 || mx >= mw || my >= mh) continue;
          const v = (cual[y * w + x] = m[my * mw + mx]);
          if (v > 0.2 && v < 0.8) duda++;
        }
      const parteDudosa = duda / (w * h);
      if (parteDudosa < menosDuda) (menosDuda = parteDudosa), (mascara = cual);
      if (parteDudosa < 0.2) break;
    }
  } else if (foto && sacarFondo) mascara = await mascaraSujeto(recorte, w, h);
  bmp.close();

  const d = ctx.getImageData(0, 0, w, h).data;
  const lum = new Float32Array(w * h);
  // Luminancia (lo transparente cuenta como blanco: no se graba).
  for (let i = 0; i < w * h; i++) {
    const a = d[i * 4 + 3] / 255;
    const l = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
    lum[i] = l * a + (1 - a);
  }
  // Lo que es sujeto (sin máscara: toda la imagen, salvo lo transparente).
  const sujeto = mascara && silueta(mascara, w, h);
  const adentro = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) adentro[i] = (sujeto ? sujeto[i] > 0.5 : d[i * 4 + 3] > 128) ? 1 : 0;
  const delSujeto: number[] = [];
  for (let i = 0; i < w * h; i++) if (adentro[i]) delSujeto.push(lum[i]);
  const base = delSujeto.length > 50 ? delSujeto : Array.from(lum);
  // Niveles automáticos: estira entre el 2% más oscuro y el 2% más claro del sujeto para que se lea bien.
  const negro = percentil(base, 0.02);
  const rango = Math.max(0.05, percentil(base, 0.98) - negro);
  const gn = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) gn[i] = Math.min(1, Math.max(0, (lum[i] - negro) / rango));

  const quemado = new Float32Array(w * h);
  /** Lo que ocupa la mascota entera (el dibujo tiene partes vacías y la silueta no puede tener agujeros). */
  let cuerpo: Float32Array | null = null;
  let flojo = false;
  if (foto && (encuadre || !esDibujo(lum))) {
    const redondo = (i: number) => (encuadre ? Math.min(1, Math.max(0, (w / 2 - 4 - Math.hypot((i % w) - w / 2, ((i / w) | 0) - h / 2)) / 22)) : 1);
    const { dibujo, detalle } = trazos(lum, sujeto ?? Float32Array.from(adentro), w, h, !!sujeto);
    flojo = !!encuadre && (!sujeto || detalle < DETALLE_MINIMO || encuadre.radio * 2 < 90);
    for (let i = 0; i < w * h; i++) quemado[i] = dibujo[i] * redondo(i);
    if (sujeto) cuerpo = sujeto.map((v, i) => v * redondo(i));
  } else {
    // Curva: los medios tonos se queman menos que lo oscuro, como el láser real.
    for (let i = 0; i < w * h; i++) quemado[i] = Math.pow(1 - gn[i], 1.4);
  }

  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let i = 0; i < w * h; i++) {
    if (quemado[i] > 0.12) {
      const x = i % w;
      const y = (i / w) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  // Sin nada para grabar (en blanco, o un dibujo blanco sin fondo): se avisa, así no compran una pieza vacía.
  if (x1 < 0) throw new Error("imagen vacía");
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;

  // Grabado recortado: blanco con la transparencia de lo quemado, con un granito sutil.
  const g = lienzo(cw, ch);
  const img = g.ctx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const q = quemado[(y + y0) * w + x + x0];
      const o = (y * cw + x) * 4;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = 255;
      img.data[o + 3] = Math.round(Math.min(1, Math.max(0, q + (Math.random() - 0.5) * 0.08)) * 240);
    }
  }
  g.ctx.putImageData(img, 0, 0);

  // Silueta: lo que tiene dibujo, engordado con un margen redondo (en una grilla chica, alcanza).
  const ks = Math.min(1, 140 / Math.max(cw, ch));
  const sw = Math.max(1, Math.round(cw * ks));
  const sh = Math.max(1, Math.round(ch * ks));
  const r = Math.max(3, Math.round(Math.max(sw, sh) * 0.07));
  const pw = sw + r * 2;
  const ph = sh + r * 2;
  const lleno = new Uint8Array(sw * sh);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      const i = (y0 + Math.floor(y / ks)) * w + x0 + Math.floor(x / ks);
      lleno[y * sw + x] = quemado[i] > 0.12 || (cuerpo && cuerpo[i] > 0.5) ? 1 : 0;
    }
  }
  const s = lienzo(pw, ph);
  const sil = s.ctx.createImageData(pw, ph);
  const disco: [number, number][] = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) disco.push([dx, dy]);
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (!lleno[y * sw + x]) continue;
      for (const [dx, dy] of disco) sil.data[((y + r + dy) * pw + x + r + dx) * 4 + 3] = 255;
    }
  }
  for (let i = 0; i < pw * ph; i++) sil.data[i * 4] = sil.data[i * 4 + 1] = sil.data[i * 4 + 2] = 255;
  s.ctx.putImageData(sil, 0, 0);

  return {
    grabado: g.canvas.toDataURL("image/png"),
    proporcion: cw / ch,
    silueta: s.canvas.toDataURL("image/png"),
    proporcionSilueta: pw / ph,
    margen: { x: r / pw, y: r / ph },
    flojo,
  };
}

/**
 * La imagen original para grabar, lista para subir: si pesa más de lo que acepta el servidor,
 * se achica (lado máximo 3000 px, JPG de buena calidad). Si no, va tal cual.
 */
export async function imagenParaSubir(archivo: File, maxBytes = 4_000_000): Promise<Blob> {
  if (archivo.size <= maxBytes) return archivo;
  const bmp = await createImageBitmap(archivo);
  const k = Math.min(1, 3000 / Math.max(bmp.width, bmp.height));
  const { canvas, ctx } = lienzo(Math.round(bmp.width * k), Math.round(bmp.height * k));
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo achicar"))), "image/jpeg", 0.9));
}
