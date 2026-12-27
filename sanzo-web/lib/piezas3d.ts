import * as THREE from "three";
import { vaciar, type Escena } from "./escena3d";
import type { ColorPieza, PiezaGrabable } from "@/data/grabados";

/** Lo que se graba de un lado: textos e imágenes, de arriba para abajo (o de izquierda a derecha en las piezas finitas). */
export type Elemento = ({ tipo: "texto"; texto: string } | { tipo: "imagen"; imagen: HTMLImageElement; /** Una cara: no tiene nada en las esquinas, así que entra más grande en las piezas redondas. */ redonda?: boolean }) & {
  id?: number;
  /** El tamaño elegido (1 = lo que mide un solo renglón o imagen). Sin esto, lo más grande que entre. */
  escala?: number;
  /** El centro, de 0 a 1 dentro de la zona que se graba. Sin esto, se acomoda solo. */
  x?: number;
  y?: number;
};
/** Dónde quedó cada elemento (de 0 a 1). `tope` = ya no puede ser más grande. */
export interface Caja {
  id?: number;
  x: number;
  y: number;
  ancho: number;
  alto: number;
  /** El tamaño que tiene ahora, en la medida de `Elemento.escala`. */
  escala: number;
  /** Lo más grande que entra en la pieza, en la misma medida. */
  maxima: number;
  tope: boolean;
}
export type Cara = Elemento[];

type Quemado = "acero" | "pintado" | "madera";

interface Zona {
  geometria: THREE.BufferGeometry;
  /** Ancho / alto de la zona que se graba. */
  proporcion: number;
  /** El texto va a lo largo (bombilla). */
  vertical?: boolean;
  /** Está acostada, en la cara de arriba de la pieza (la virola del mate). */
  arriba?: boolean;
  /** Pieza finita: los elementos van uno al lado del otro. */
  fila?: boolean;
  /** Pieza ancha (huesito): una imagen con textos van lado a lado, la imagen a la izquierda (como la vista del carrito). */
  alLado?: boolean;
  /** Qué parte del ancho se puede usar a esa altura (0 = arriba, 1 = abajo). Sin esto, todo el ancho. */
  ancho?: (y: number) => number;
  /** El borde de la pieza, de 0 a 1 en la zona (puede pasarse): se dibuja en la guía para grabar. */
  contorno?: [number, number][];
  /** Con qué parte del tamaño más grande arranca lo que todavía no tocaron (para que se pueda agrandar). Sin esto, lo más grande que entre. */
  arranque?: number;
}

export interface PiezaArmada {
  /** Ancho, alto, desde qué altura se mira y a qué distancia le queda la tela. */
  medida: [number, number, number, number];
  zonas: { adelante: Zona; atras: Zona };
}

const LADO = 1024;

interface Fuente {
  familia: string;
  peso: number;
}

const renglones = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean);

/**
 * Dónde y de qué tamaño va cada elemento (en píxeles de la zona). Lo que no movieron se acomoda solo, centrado y lo más grande que entre;
 * lo que movieron queda donde lo dejaron. Nada se sale de la zona: primero se corre y, si no hay lugar, se achica.
 */
function repartir(ctx: CanvasRenderingContext2D, w: number, h: number, cara: Cara, fuente: Fuente, zona: Zona) {
  const cosas = cara.map((e) => {
    const k = e.escala;
    if (e.tipo === "imagen") return { e, k, lineas: [] as string[], aspecto: e.imagen.width / e.imagen.height, m: 0, cx: w / 2, cy: h / 2, tope: false };
    const lineas = renglones(e.texto);
    ctx.font = `${fuente.peso} 100px ${fuente.familia}`;
    // Ancho del texto cuando la letra mide 1.
    return { e, k, lineas, aspecto: Math.max(...lineas.map((l) => ctx.measureText(l).width)) / 100, m: 0, cx: w / 2, cy: h / 2, tope: false };
  });
  type Cosa = (typeof cosas)[number];
  const alto = (c: Cosa) => (c.e.tipo === "imagen" ? c.m : c.m * 1.14 * c.lineas.length);
  const ancho = (c: Cosa) => c.aspecto * c.m;
  const mitadLibre = (de: number, a: number) => (zona.ancho ? (w / 2) * Math.min(zona.ancho(Math.max(0, de / h)), zona.ancho(Math.min(1, a / h))) : w / 2) * 0.98;

  // Lo que movieron: se corre hacia adentro hasta que entre.
  const quietos = cosas.filter((c) => c.e.x !== undefined && c.e.y !== undefined);
  const sueltos = cosas.filter((c) => !quietos.includes(c));
  const base = (c: Cosa, libre: number) =>
    zona.fila
      ? c.e.tipo === "imagen" ? h * 0.94 : h * 0.74
      : c.e.tipo === "imagen" ? Math.min(libre, (w * 0.94) / c.aspecto) : Math.min((libre / c.lineas.length) * 0.86, h * (w > h * 1.6 ? 0.56 : 0.4), (w * 0.94) / c.aspecto);

  // Lo suelto, en el lugar que dejó lo que movieron: el hueco más grande.
  const largo = zona.fila ? w : h;
  const aire = zona.fila ? h * 0.35 : sueltos.length > 1 ? h * 0.045 : 0;
  const flujo = (de: number, a: number) => {
    const libre = (a - de) * 0.96 - aire * (sueltos.length - 1);
    // Primero lo que tiene un tamaño elegido; el resto se reparte lo que queda.
    const mide = (c: Cosa) => (zona.fila ? ancho(c) : alto(c));
    const achicar = (cs: Cosa[], entra: number) => {
      const total = cs.reduce((x, c) => x + mide(c), 0);
      if (total > entra) for (const c of cs) (c.m *= entra / total), (c.tope ||= !!c.k);
    };
    const elegidos = sueltos.filter((c) => c.k);
    const solos = sueltos.filter((c) => !c.k);
    for (const c of elegidos) {
      c.m = base(c, h * 0.96) * c.k!;
      const max = Math.min((w * 0.96) / c.aspecto, (h * 0.96) / (alto(c) / c.m));
      if (c.m > max) (c.m = max), (c.tope = true);
    }
    achicar(elegidos, libre * (solos.length ? 0.75 : 1));
    const queda = libre - elegidos.reduce((x, c) => x + mide(c), 0);
    // Una imagen pide más lugar que un renglón.
    const pide = (c: Cosa) => (c.e.tipo === "imagen" ? 2.6 : c.lineas.length * 1.05);
    const suma = solos.reduce((x, c) => x + pide(c), 0);
    for (const c of solos) c.m = base(c, zona.fila ? h : (queda * pide(c)) / suma) * (zona.arranque ?? 1);
    achicar(solos, queda);
    const ubicar = () => {
      let p = de + (a - de - sueltos.reduce((x, c) => x + mide(c), 0) - aire * (sueltos.length - 1)) / 2;
      for (const c of sueltos) {
        if (zona.fila) c.cx = p + mide(c) / 2;
        else c.cy = p + mide(c) / 2;
        p += mide(c) + aire;
      }
    };
    ubicar();
    // En las formas redondas, cerca de los bordes entra menos: se achica lo que no entra y se vuelve a acomodar.
    if (zona.ancho)
      for (let vuelta = 0; vuelta < 6; vuelta++) {
        for (const c of sueltos) {
          const media = alto(c) * (c.e.tipo === "imagen" && c.e.redonda ? 0.25 : 0.5);
          const entra = 2 * mitadLibre(c.cy - media, c.cy + media);
          if (ancho(c) > entra) (c.m *= Math.max(0.6, entra / ancho(c))), (c.tope ||= !!c.k);
        }
        ubicar();
      }
  };

  for (const c of quietos) {
    c.m = base(c, h * 0.96) * (c.k ?? 1);
    for (let i = 0; i < 80; i++) {
      const [an, al] = [ancho(c), alto(c)];
      if (an <= w * 0.98 && al <= h * 0.98) {
        c.cx = c.e.x! * w;
        c.cy = Math.min(h * 0.99 - al / 2, Math.max(h * 0.01 + al / 2, c.e.y! * h));
        let entra = mitadLibre(c.cy - al / 2, c.cy + al / 2);
        for (let p = 0; p < 60 && entra < Math.abs(c.cx - w / 2) + an / 2; p++) {
          const antes = entra;
          const cy = c.cy + (h * 0.46 - c.cy) * 0.06;
          entra = mitadLibre(cy - al / 2, cy + al / 2);
          if (entra <= antes) break;
          c.cy = cy;
        }
        if (entra >= an / 2) {
          c.cx = w / 2 + Math.max(-(entra - an / 2), Math.min(entra - an / 2, c.cx - w / 2));
          break;
        }
      }
      c.m *= 0.96;
      c.tope = true;
    }
  }
  if (sueltos.length) {
    const orden = [...quietos].sort((a, b) => (zona.fila ? a.cx - b.cx : a.cy - b.cy));
    const borde = (c: Cosa, signo: number) => (zona.fila ? c.cx + (signo * ancho(c)) / 2 : c.cy + (signo * alto(c)) / 2);
    const huecos: [number, number][] = [];
    let p = 0;
    for (const c of orden) {
      huecos.push([p, borde(c, -1)]);
      p = Math.max(p, borde(c, 1));
    }
    huecos.push([p, largo]);
    const [de, a] = huecos.reduce((x, y) => (y[1] - y[0] > x[1] - x[0] ? y : x));
    // Sin lugar libre, va encima: después lo mueven.
    if (a - de > largo * 0.12) flujo(de, a);
    else flujo(0, largo);
  }
  return cosas.map((c) => ({ ...c, ancho: ancho(c), alto: alto(c), escala: c.m / base(c, h * 0.96), maxima: Math.min((w * 0.96) / c.aspecto, (h * 0.96) / (alto(c) / c.m)) / base(c, h * 0.96) }));
}

/** Lo mismo, y en las piezas anchas con imagen y texto, la imagen a la izquierda y el texto a la derecha: apilados quedaban diminutos. */
function acomodar(ctx: CanvasRenderingContext2D, w: number, h: number, cara: Cara, fuente: Fuente, zona: Zona) {
  const imagenes = cara.filter((e) => e.tipo === "imagen");
  if (!zona.alLado || !imagenes.length || imagenes.length === cara.length) return repartir(ctx, w, h, cara, fuente, zona);
  const parte = (c: Cara, de: number, a: number) => repartir(ctx, w * (a - de), h, c, fuente, zona).map((x) => ({ ...x, cx: x.cx + w * de }));
  return [...parte(imagenes, 0, 0.38), ...parte(cara.filter((e) => e.tipo !== "imagen"), 0.41, 1)];
}

type Acomodado = ReturnType<typeof acomodar>;

/** El grabado, en blanco sobre un canvas transparente. */
function dibujarCara(ctx: CanvasRenderingContext2D, puestas: Acomodado, fuente: Fuente, trazo = 0) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  for (const c of puestas) {
    if (c.e.tipo === "imagen") {
      ctx.drawImage(c.e.imagen, c.cx - c.ancho / 2, c.cy - c.alto / 2, c.ancho, c.alto);
      continue;
    }
    ctx.font = `${fuente.peso} ${c.m}px ${fuente.familia}`;
    ctx.strokeStyle = "#fff";
    ctx.lineJoin = "round";
    ctx.lineWidth = c.m * trazo;
    c.lineas.forEach((l, n) => {
      const y = c.cy - c.alto / 2 + c.m * (0.6 + 1.14 * n);
      ctx.fillText(l, c.cx, y);
      if (trazo) ctx.strokeText(l, c.cx, y);
    });
  }
}

const lienzoDe = (a: number, b: number) => {
  const c = document.createElement("canvas");
  c.width = a;
  c.height = b;
  return { c, x: c.getContext("2d")! };
};
/** El mismo dibujo, de otro color. */
function tenir(de: HTMLCanvasElement, color: string) {
  const t = lienzoDe(de.width, de.height);
  t.x.drawImage(de, 0, 0);
  t.x.globalCompositeOperation = "source-in";
  t.x.fillStyle = color;
  t.x.fillRect(0, 0, de.width, de.height);
  return t.c;
}

const TINTAS: Record<Quemado, { color: string; borde: string; rugoso: number; metal: number }> = {
  // Marca oscura del láser sobre el acero.
  acero: { color: "#2b2623", borde: "rgba(255,255,255,.55)", rugoso: 0.75, metal: 0.2 },
  // Donde el láser saca la pintura, aparece el acero.
  pintado: { color: "#a5a4a2", borde: "rgba(0,0,0,.5)", rugoso: 0.4, metal: 0.45 },
  madera: { color: "#3a2010", borde: "rgba(255,226,186,.4)", rugoso: 0.95, metal: 0 },
};

/** El elemento que están acomodando: lleva un recuadro, y las líneas del medio cuando queda centrado. */
export interface Marcado {
  id: number;
  arrastra: boolean;
}

function texturaCara(zona: Zona, cara: Cara, tipo: Quemado, fuente: Fuente, marcado?: Marcado) {
  const p = zona.vertical ? 1 / zona.proporcion : zona.proporcion;
  // Las zonas largas y finitas necesitan más detalle para que la letra no se vea borrosa.
  const lado = zona.arriba ? LADO * 2 : LADO;
  const w = p >= 1 ? lado : Math.round(lado * p);
  const h = p >= 1 ? Math.round(lado / p) : lado;
  const base = lienzoDe(w, h);
  const puestas = acomodar(base.x, w, h, cara, fuente, zona);
  // Sobre lo pintado, el láser come un poco más que la letra: sin esto, las cursivas finas casi no se leían en el celu.
  dibujarCara(base.x, puestas, fuente, zona.arriba || zona.vertical ? 0.03 : tipo === "pintado" ? 0.02 : 0);
  const tinta = TINTAS[tipo];
  // Bajo relieve: el filo de abajo agarra la luz.
  const final = zona.vertical ? lienzoDe(h, w) : lienzoDe(w, h);
  if (zona.vertical) {
    final.x.translate(0, w);
    final.x.rotate(-Math.PI / 2);
  }
  const filo = Math.max(1.5, Math.min(w, h) * 0.004);
  final.x.drawImage(tenir(base.c, tinta.borde), filo * 0.6, filo);
  final.x.drawImage(tenir(base.c, tinta.color), 0, 0);
  const m = marcado && puestas.find((c) => c.e.id === marcado.id);
  if (m) {
    const g = Math.min(w, h) * 0.009;
    const aire = Math.min(w, h) * 0.025;
    final.x.strokeStyle = tipo === "pintado" ? "rgba(255,255,255,.95)" : "#9a5f34";
    final.x.lineWidth = g;
    final.x.setLineDash([g * 4, g * 3]);
    final.x.strokeRect(Math.max(g, m.cx - m.ancho / 2 - aire), Math.max(g, m.cy - m.alto / 2 - aire), Math.min(w - g * 2, m.ancho + aire * 2), Math.min(h - g * 2, m.alto + aire * 2));
    if (marcado.arrastra) {
      final.x.setLineDash([]);
      final.x.lineWidth = g * 0.6;
      final.x.beginPath();
      if (Math.abs(m.cx / w - 0.5) < 0.002) final.x.moveTo(w / 2, 0), final.x.lineTo(w / 2, h);
      if (Math.abs(m.cy / h - 0.5) < 0.002) final.x.moveTo(0, h / 2), final.x.lineTo(w, h / 2);
      final.x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(final.c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const cajas: Caja[] = puestas.map((c) => ({ id: c.e.id, x: c.cx / w, y: c.cy / h, ancho: c.ancho / w, alto: c.alto / h, escala: c.escala, maxima: c.maxima, tope: c.tope }));
  return { t, cajas };
}

/** Los dos lados en negro sobre blanco, con el borde de la pieza: lo que ve quien graba, con el tamaño y el lugar que eligió el cliente. */
function hacerGuia(zonas: PiezaArmada["zonas"], caras: { adelante: Cara; atras: Cara }, fuente: Fuente, titulo: string, nombres = { adelante: "Adelante", atras: "Atrás" }) {
  const lados = (["adelante", "atras"] as const).filter((l) => caras[l].length);
  const [PANEL, AIRE, ARRIBA] = [900, 60, 150];
  const g = lienzoDe(PANEL * Math.max(1, lados.length), PANEL + ARRIBA);
  g.x.fillStyle = "#fff";
  g.x.fillRect(0, 0, g.c.width, g.c.height);
  g.x.textAlign = "center";
  g.x.fillStyle = "#111";
  g.x.font = "600 34px sans-serif";
  g.x.fillText(titulo, g.c.width / 2, 52);
  lados.forEach((l, i) => {
    const zona = zonas[l];
    const borde = zona.contorno ?? ([[0, 0], [1, 0], [1, 1], [0, 1]] as [number, number][]);
    const p = zona.vertical ? 1 / zona.proporcion : zona.proporcion;
    const xs = borde.map((b) => b[0] * p);
    const ys = borde.map((b) => b[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min((PANEL - AIRE * 2) / (x1 - x0), (PANEL - AIRE * 2) / (y1 - y0));
    const ox = PANEL * i + PANEL / 2 - ((x0 + x1) / 2) * k;
    const oy = ARRIBA + PANEL / 2 - ((y0 + y1) / 2) * k;
    g.x.font = "30px sans-serif";
    g.x.fillStyle = "#555";
    g.x.fillText(nombres[l], PANEL * (i + 0.5), 112);
    g.x.strokeStyle = "#999";
    g.x.lineWidth = 3;
    g.x.beginPath();
    borde.forEach(([x, y]) => g.x.lineTo(ox + x * p * k, oy + y * k));
    g.x.closePath();
    g.x.stroke();
    const cara = lienzoDe(Math.round(p * k), Math.round(k));
    dibujarCara(cara.x, acomodar(cara.x, cara.c.width, cara.c.height, caras[l], fuente, zona), fuente);
    g.x.drawImage(tenir(cara.c, "#111"), ox, oy);
  });
  return g.c;
}

// --- Materiales ------------------------------------------------------------

function ruidoLineal(vertical: boolean) {
  // Cepillado del acero: rayitas finitas en la rugosidad.
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, 256, 256);
  let s = 7;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 900; i++) {
    const v = Math.round(90 + azar() * 110);
    x.fillStyle = `rgba(${v},${v},${v},.35)`;
    const a = azar() * 256;
    const b = azar() * 256 - 60;
    if (vertical) x.fillRect(a, b, 0.8, 90 + azar() * 160);
    else x.fillRect(b, a, 90 + azar() * 160, 0.8);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function vetas(hex: string) {
  const [w, h] = [256, 512];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  const d = x.createImageData(w, h);
  const base = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let s = 11;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  // Fibra fina, a lo largo.
  const fibra = Array.from({ length: w }, () => azar() - 0.5);
  for (let y = 0; y < h; y++)
    for (let i = 0; i < w; i++) {
      // Anillos muy estirados con el centro en el medio de la tabla: en el centro hacen punta y a los costados corren derechos.
      const a = i / w - 0.44 + 0.012 * Math.sin(y / 47) + 0.007 * Math.sin(y / 19 + 2);
      const b = (y / h - 0.42) * (y / h < 0.42 ? 0.5 : 0.62);
      const anillo = (Math.sqrt(a * a * 1.15 + b * b + 0.004) * 27 + 0.25 * Math.sin(y / 90 + i / 60)) % 1;
      const linea = (0.55 + 0.45 * Math.sin(i / 23 + y / 140)) * Math.pow(anillo, 9) * (anillo > 0.94 ? (1 - anillo) / 0.06 : 1);
      const tono = 1.04 - 0.17 * linea + 0.035 * fibra[i] + 0.03 * fibra[(i * 7 + (y >> 5)) % w];
      const k = (y * w + i) * 4;
      for (let n = 0; n < 3; n++) d.data[k + n] = Math.min(255, base[n] * (tono - n * 0.05 * linea));
      d.data[k + 3] = 255;
    }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
  t.offset.x = 0.47;
  t.anisotropy = 8;
  return t;
}

const acero = (hex = "#c9c6c1", vertical = false) => {
  const r = ruidoLineal(vertical);
  return new THREE.MeshPhysicalMaterial({ color: hex, metalness: 1, roughness: 0.42, roughnessMap: r, bumpMap: r, bumpScale: 0.12 });
};
const pulido = (hex = "#d3d0cb") => new THREE.MeshStandardMaterial({ color: hex, metalness: 1, roughness: 0.17 });
// Pintura en polvo: mate, con un granito apenas.
const pintura = (hex: string) => new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.08, roughness: 0.56, clearcoat: 0.18, clearcoatRoughness: 0.55 });
const plastico = (hex: string) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6 });

function malla(g: THREE.BufferGeometry, m: THREE.Material) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = x.receiveShadow = true;
  return x;
}

/** Torneado a partir de un perfil [radio, alto], con las esquinas redondeadas. */
function torno(perfil: [number, number][], redondeo = 0.06) {
  const ruta = new THREE.Path();
  perfil.forEach(([r, y], i) => {
    if (i === 0) return void ruta.moveTo(r, y);
    if (i === perfil.length - 1) return void ruta.lineTo(r, y);
    const p = new THREE.Vector2(r, y);
    const a = new THREE.Vector2(...perfil[i - 1]);
    const b = new THREE.Vector2(...perfil[i + 1]);
    const k = Math.min(redondeo, a.distanceTo(p) * 0.45, b.distanceTo(p) * 0.45);
    const p1 = p.clone().add(a.sub(p).setLength(k));
    const p2 = p.clone().add(b.sub(p).setLength(k));
    ruta.lineTo(p1.x, p1.y);
    ruta.quadraticCurveTo(p.x, p.y, p2.x, p2.y);
  });
  const g = new THREE.LatheGeometry(ruta.getPoints(6), 96);
  return g;
}

/** Zona de grabado sobre un cilindro (o cono): `lado` 0 = adelante, π = atrás. */
function zonaCurva(rArriba: number, rAbajo: number, y0: number, y1: number, angulo: number, lado: number): Zona {
  const g = new THREE.CylinderGeometry(rArriba + 0.006, rAbajo + 0.006, y1 - y0, 48, 1, true, lado - angulo / 2, angulo);
  g.translate(0, (y0 + y1) / 2, 0);
  return { geometria: g, proporcion: (angulo * (rArriba + rAbajo)) / 2 / (y1 - y0) };
}

/** Zona de grabado sobre un cuerpo torneado con panza: sigue el radio que tiene a cada altura. */
function zonaTorneada(radio: (y: number) => number, y0: number, y1: number, angulo: number, lado: number): Zona {
  const g = new THREE.CylinderGeometry(1, 1, y1 - y0, 48, 24, true, lado - angulo / 2, angulo);
  g.translate(0, (y0 + y1) / 2, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const r = radio(p.getY(i)) + 0.008;
    p.setX(i, p.getX(i) * r);
    p.setZ(i, p.getZ(i) * r);
  }
  g.computeVertexNormals();
  return { geometria: g, proporcion: (angulo * radio((y0 + y1) / 2)) / (y1 - y0) };
}

function zonaPlana(w: number, h: number, y: number, z: number, atras: boolean): Zona {
  const g = new THREE.PlaneGeometry(w, h);
  if (atras) g.rotateY(Math.PI);
  g.translate(0, y, atras ? -z : z);
  return { geometria: g, proporcion: w / h };
}

function rectangulo(w: number, h: number, r: number, cy = 0) {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + r, cy - y);
  s.lineTo(x - r, cy - y);
  s.absarc(x - r, cy - y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, cy + y - r);
  s.absarc(x - r, cy + y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, cy + y);
  s.absarc(-x + r, cy + y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, cy - y + r);
  s.absarc(-x + r, cy - y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

const agujero = (s: THREE.Shape, y: number, r: number) => {
  const p = new THREE.Path();
  p.absarc(0, y, r, 0, Math.PI * 2, true);
  s.holes.push(p);
  return s;
};

/** Chapa con canto redondeado, centrada en z = 0. */
function chapa(s: THREE.Shape, grosor: number, bisel: number) {
  const g = new THREE.ExtrudeGeometry(s, { depth: grosor - bisel * 2, bevelEnabled: true, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 5, curveSegments: 32 });
  g.translate(0, 0, -(grosor - bisel * 2) / 2);
  return g;
}

function argolla(r: number, tubo: number) {
  // Argolla doble de llavero: dos vueltas de alambre.
  const puntos: THREE.Vector3[] = [];
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 4;
    puntos.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (i / 160 - 0.5) * tubo * 2.3));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(puntos), 240, tubo, 12);
}

// --- Chapitas ---------------------------------------------------------------

/** El reflejo del acero pulido: una franja clara que corre al girar la chapita (Santi, 2026-12-23: "tipo reflejo"). */
function reflejo() {
  const { c, x } = lienzoDe(512, 32);
  const g = x.createLinearGradient(0, 0, 512, 0);
  for (const [d, tono] of [[0, "#b9b5b1"], [0.18, "#a19d99"], [0.3, "#a5a19d"], [0.36, "#dcd8d3"], [0.5, "#ebe7e2"], [0.64, "#ffffff"], [0.8, "#dedad5"], [1, "#c4c0bc"]] as const) g.addColorStop(d, tono);
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.repeat.set(0.2, 0.2);
  t.offset.set(0.5, 0.5);
  t.rotation = -0.12;
  return t;
}

/** Las formas de las chapitas reales, con el pasador y la argolla doble. Todas en la misma escala, para que se note cuál es más grande:
 * 1 cm = 0,8. El huesito mide 4,5 cm de ancho (Santi, 2026-12-24); las demás salen de las fotos reales, que tienen todas la misma argolla. */
function chapita(g: THREE.Group, forma: string): PiezaArmada {
  const metal = new THREE.MeshPhysicalMaterial({ color: "#e6e3de", metalness: 1, roughness: 0.12, envMapIntensity: 1.35 });
  const cuerpo = new THREE.Group();
  const s = new THREE.Shape();
  const redonda = (y: number) => Math.sqrt(Math.max(0, 1 - (2 * y - 1) ** 2));
  // `arriba` = dónde está el agujero; la chapa queda centrada en y = 0.
  let arriba = 0;
  let abajo = 0;
  let zona: { w: number; h: number; y: number; ancho?: Zona["ancho"] };
  if (forma === "Corazón") {
    s.moveTo(0, -1.382);
    s.bezierCurveTo(0.299, -1.126, 1.28, -0.358, 1.28, 0.409);
    s.bezierCurveTo(1.28, 1.126, 0.469, 1.382, 0, 0.955);
    s.bezierCurveTo(-0.469, 1.382, -1.28, 1.126, -1.28, 0.409);
    s.bezierCurveTo(-1.28, -0.358, -0.299, -1.126, 0, -1.382);
    arriba = 1.09;
    abajo = 1.38;
    zona = { w: 2.13, h: 1.62, y: 0.02, ancho: (y) => (y < 0.45 ? 1 : 1 - (y - 0.45) * 1.35) };
  } else if (forma === "Placa") {
    // Arriba y abajo, apenas curva.
    s.moveTo(-1.02, -1.45);
    s.quadraticCurveTo(-0.96, -1.6, -0.8, -1.66);
    s.quadraticCurveTo(0, -1.92, 0.8, -1.66);
    s.quadraticCurveTo(0.96, -1.6, 1.02, -1.45);
    s.lineTo(1.02, 1.45);
    s.quadraticCurveTo(0.96, 1.6, 0.8, 1.66);
    s.quadraticCurveTo(0, 1.92, -0.8, 1.66);
    s.quadraticCurveTo(-0.96, 1.6, -1.02, 1.45);
    arriba = 1.5;
    abajo = 1.8;
    zona = { w: 1.76, h: 2.7, y: -0.22 };
  } else if (forma === "Huesito") {
    // Cuatro redondeles unidos por el medio.
    const [cx, cy, r, medio] = [1.16, 0.5, 0.63, 0.72];
    const lado = Math.acos(cy / r) - Math.PI / 2; // donde se juntan los dos redondeles de un lado
    const borde = Math.asin((medio - cy) / r); // donde el redondel llega al borde recto
    s.absarc(cx, cy, r, lado, Math.PI - borde, false);
    s.absarc(-cx, cy, r, borde, Math.PI - lado, false);
    s.absarc(-cx, -cy, r, Math.PI + lado, Math.PI * 2 - borde, false);
    s.absarc(cx, -cy, r, Math.PI + borde, Math.PI * 2 - lado, false);
    arriba = medio + 0.16;
    abajo = cy + r;
    zona = { w: 2.5, h: 1.22, y: 0 };
  } else {
    const r = forma === "Circular XXL" ? 1.6 : 1.2;
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
    arriba = r + 0.14;
    abajo = r;
    zona = { w: r * 1.84, h: r * 1.84, y: 0, ancho: redonda };
  }
  if (forma === "Placa") agujero(s, arriba, 0.13);
  cuerpo.add(malla(chapa(s, 0.15, 0.04), metal));
  const brillo = reflejo();
  const frente = malla(new THREE.ShapeGeometry(s, 32).translate(0, 0, 0.0768), new THREE.MeshPhysicalMaterial({ color: "#f1eeea", map: brillo, metalness: 1, roughness: 0.14, envMapIntensity: 1.4 }));
  const [normal, ojo, lugar] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  frente.onBeforeRender = (_r, _e, camara) => {
    normal.set(0, 0, 1).transformDirection(frente.matrixWorld);
    ojo.setFromMatrixPosition(camara.matrixWorld).sub(frente.getWorldPosition(lugar)).normalize();
    brillo.offset.x = 0.5 + THREE.MathUtils.clamp(normal.x - ojo.x, -0.6, 0.6) * 0.55;
  };
  cuerpo.add(frente);
  // El frente es brilloso y la parte de atrás, opaca, como las de verdad (Santi, 2026-12-22).
  const dorso = new THREE.ShapeGeometry(s, 32);
  dorso.rotateY(Math.PI);
  dorso.translate(0, 0, -0.0765);
  const grano = ruidoLineal(false);
  grano.repeat.set(0.35, 0.35);
  cuerpo.add(malla(dorso, new THREE.MeshPhysicalMaterial({ color: "#d9d8d6", metalness: 0.6, roughness: 1, roughnessMap: grano, bumpMap: grano, bumpScale: 0.45, envMapIntensity: 1.25, anisotropy: 0.6, anisotropyRotation: Math.PI / 2 })));
  if (forma !== "Placa") {
    // Orejita con el agujero.
    const o = new THREE.Shape();
    o.moveTo(-0.27, arriba - 0.42);
    o.lineTo(0.27, arriba - 0.42);
    o.lineTo(0.25, arriba);
    o.absarc(0, arriba, 0.25, 0, Math.PI, false);
    cuerpo.add(malla(chapa(agujero(o, arriba + 0.02, 0.12), 0.1, 0.03), metal));
  }

  // Pasador: una tirita doblada, más ancha arriba, que cruza el agujero.
  const tira = new THREE.Shape();
  const [y0, y1] = [arriba - 0.02, arriba + 0.86];
  tira.moveTo(0.1, y0);
  tira.lineTo(0.2, y1 - 0.12);
  tira.absarc(0, y1 - 0.12, 0.2, 0, Math.PI, false);
  tira.lineTo(-0.1, y0);
  tira.absarc(0, y0, 0.1, Math.PI, Math.PI * 2, false);
  const hueco = new THREE.Path();
  hueco.moveTo(0.07, y0 + 0.02);
  hueco.absarc(0, y0 + 0.02, 0.07, 0, -Math.PI, true);
  hueco.lineTo(-0.155, y1 - 0.12);
  hueco.absarc(0, y1 - 0.12, 0.155, Math.PI, 0, true);
  tira.holes.push(hueco);
  const pasador = new THREE.ExtrudeGeometry(tira, { depth: 1, bevelEnabled: false, curveSegments: 16 });
  pasador.translate(0, 0, -0.5);
  const pos = pasador.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getZ(i) * (0.2 + 0.24 * THREE.MathUtils.clamp((pos.getY(i) - y0) / (y1 - y0), 0, 1)));
  pasador.rotateY(Math.PI / 2);
  pasador.computeVertexNormals();
  cuerpo.add(malla(pasador, metal));
  const aro = malla(argolla(0.52, 0.045), pulido());
  aro.position.set(0, y1 + 0.33, 0);
  aro.rotation.y = 0.25;
  cuerpo.add(aro);

  cuerpo.position.y = abajo + 0.06;
  g.add(cuerpo);
  const cara = (atras: boolean): Zona => ({ ...zonaPlana(zona.w, zona.h, zona.y + abajo + 0.06, 0.079, atras), alLado: forma === "Huesito", ancho: zona.ancho, contorno: s.getPoints(24).map((q) => [q.x / zona.w + 0.5, 0.5 - (q.y - zona.y) / zona.h] as [number, number]) });
  return { medida: [4.1, 5.2, 0.02, 0.4], zonas: { adelante: cara(false), atras: cara(true) } };
}

/** Bombilla parada: pico chato, caño y coco, con un tramo plano en el medio donde se graba. */
function dibujarBombilla(g: THREE.Group, hex: string) {
  const metal = acero(hex, true);
  g.add(malla(torno([[0, 0], [0.26, 0.02], [0.44, 0.25], [0.46, 0.6], [0.36, 0.98], [0.2, 1.2], [0.17, 1.3], [0, 1.3]], 0.12), pulido()));
  g.add(malla(torno([[0, 1.2], [0.17, 1.2], [0.17, 3.3], [0, 3.3]], 0.03), metal));
  g.add(malla(torno([[0, 6.1], [0.18, 6.1], [0.18, 6.6], [0, 6.6]], 0.03), metal));
  // Tramo plano del medio: ahí se graba.
  g.add(malla(chapa(rectangulo(0.74, 3.3, 0.2, 4.7), 0.42, 0.12), metal));
  for (const y of [3.0, 6.42]) g.add(malla(torno([[0.15, y - 0.09], [0.25, y - 0.05], [0.25, y + 0.05], [0.15, y + 0.09]], 0.04), pulido("#c79a55")));
  const pico = torno([[0, 6.55], [0.17, 6.55], [0.14, 7.2], [0.16, 8], [0.1, 8.05], [0, 8.05]], 0.05);
  const pos = pico.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, (pos.getY(i) - 6.9) / 1);
    pos.setZ(i, pos.getZ(i) * (1 - 0.55 * t));
    pos.setX(i, pos.getX(i) * (1 + 0.55 * t));
  }
  pico.computeVertexNormals();
  g.add(malla(pico, pulido()));
  // Agujeritos del coco.
  const negro = new THREE.MeshStandardMaterial({ color: "#1b1816", roughness: 1 });
  for (let f = 0; f < 3; f++)
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + f * 0.22;
      const h = new THREE.Mesh(new THREE.CircleGeometry(0.028, 10), negro);
      const r = [0.452, 0.466, 0.442][f];
      h.position.set(Math.sin(a) * r, 0.36 + f * 0.17, Math.cos(a) * r);
      h.rotation.y = a;
      g.add(h);
    }
}

// --- Mates -------------------------------------------------------------------

/**
 * El costado de cada forma, de abajo para arriba: [radio, alto]. `base` = radio del pie; `virola` = [radio de afuera, radio de la boca, alto]:
 * el aro de metal de arriba, que es donde se graba (Santi, 2026-12-23).
 */
/** Un caño que sigue una curva en el plano (x, y). `medio` = la mitad del ancho (z) y del grosor en cada punto, de 0 a 1. */
function cano(puntos: [number, number][], medio: (t: number) => [number, number], pasos = 160) {
  const curva = new THREE.CatmullRomCurve3(puntos.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
  const vueltas = 28;
  const [lugares, normales, indices]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i <= pasos; i++) {
    const p = curva.getPointAt(i / pasos);
    const d = curva.getTangentAt(i / pasos);
    const [ancho, grosor] = medio(i / pasos);
    for (let j = 0; j <= vueltas; j++) {
      const a = (j / vueltas) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      lugares.push(p.x - d.y * c * grosor, p.y + d.x * c * grosor, s * ancho);
      const n = new THREE.Vector3((-d.y * c) / grosor, (d.x * c) / grosor, s / ancho).normalize();
      normales.push(n.x, n.y, n.z);
      if (i < pasos && j < vueltas) {
        const k = i * (vueltas + 1) + j;
        indices.push(k, k + 1, k + vueltas + 1, k + 1, k + vueltas + 2, k + vueltas + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(lugares, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normales, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(lugares.flatMap((_, i) => (i % 3 ? [] : [lugares[i] * 0.3, lugares[i + 1] * 0.3])), 2));
  g.setIndex(indices);
  return g;
}

/**
 * La bombilla lisa que acompaña al termo, según el tipo (`bombillas` en data/grabados.ts). Parada en y = 0, mide unos 8 de alto.
 * De estos dibujos salen también las fotitos del selector (public/grabados/bombillas).
 */
export function bombillaLisa(tipo: string) {
  const g = new THREE.Group();
  const [metal, brillo, dorado] = [acero("#d6d3ce", true), pulido(), pulido("#c79a55")];
  const oscuro = new THREE.MeshStandardMaterial({ color: "#1b1816", roughness: 1 });
  const suave = (t: number, de: number, a: number) => THREE.MathUtils.smoothstep(t, de, a);
  const aro = (y: number, r = 0.19) => g.add(malla(torno([[r - 0.04, y - 0.1], [r + 0.07, y - 0.05], [r + 0.07, y + 0.05], [r - 0.04, y + 0.1]], 0.04), dorado));
  const agujerito = (x: number, y: number, z: number, giro: number, r = 0.032) => {
    const h = new THREE.Mesh(new THREE.CircleGeometry(r, 10), oscuro);
    h.position.set(x, y, z);
    h.rotation.y = giro;
    g.add(h);
  };
  /** El filtro redondo de siempre, con agujeritos alrededor. */
  const coco = () => {
    g.add(malla(torno([[0, 0], [0.26, 0.02], [0.46, 0.26], [0.48, 0.6], [0.38, 0.98], [0.21, 1.2], [0.16, 1.32], [0, 1.32]], 0.12), brillo));
    for (let f = 0; f < 3; f++)
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + f * 0.22;
        const r = [0.476, 0.488, 0.462][f];
        agujerito(Math.sin(a) * r, 0.36 + f * 0.17, Math.cos(a) * r, a);
      }
  };
  /** El filtro chato, tipo cuchara. */
  const paleta = (w: number, h: number) => {
    const s = new THREE.Shape();
    s.absellipse(0, h / 2, w / 2, h / 2, 0, Math.PI * 2, false, 0);
    g.add(malla(chapa(s, 0.2, 0.08), brillo));
    for (const z of [0.104, -0.104])
      for (let y = 0.24; y < h - 0.2; y += 0.17) {
        const libre = (w / 2 - 0.09) * Math.sqrt(1 - (y / (h / 2) - 1) ** 2);
        const n = Math.floor(libre / 0.155);
        for (let i = -n; i <= n; i++) agujerito(i * 0.155, y, z, z > 0 ? 0 : Math.PI, 0.036);
      }
  };
  /** Derecho, con la boquilla apenas chata. */
  const recto = (de: number) => g.add(malla(cano([[0, de], [0, 4], [0, 8]], (t) => [0.15 + 0.07 * suave(t, 0.82, 1), 0.15 - 0.06 * suave(t, 0.82, 1)]), metal));
  if (tipo === "loro") {
    paleta(0.95, 1.6);
    // Sube derecho y arriba se dobla en un pico ancho y chato.
    g.add(malla(cano([[0, 1.45], [0, 3], [0, 5], [0, 6.4], [0.16, 7.1], [0.62, 7.62], [1.25, 7.86]], (t) => [0.16 + 0.26 * suave(t, 0.7, 0.97), 0.15 - 0.075 * suave(t, 0.7, 0.92)]), metal));
    aro(5.6);
  } else if (tipo === "resorte") {
    recto(0.35);
    const vuelta = Array.from({ length: 321 }, (_, i) => {
      const [t, a] = [i / 320, (i / 320) * Math.PI * 2 * 11];
      const r = 0.36 - 0.17 * suave(t, 0.82, 1) - 0.1 * (1 - suave(t, 0, 0.08));
      return new THREE.Vector3(Math.cos(a) * r, 0.08 + t * 1.75, Math.sin(a) * r);
    });
    g.add(malla(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vuelta), 900, 0.055, 8), brillo));
    g.add(malla(torno([[0, 0], [0.24, 0], [0.26, 0.06], [0.24, 0.12], [0, 0.12]], 0.03), brillo));
    aro(2.05);
    aro(6.3);
  } else if (tipo === "paleta") {
    paleta(1.2, 2.1);
    recto(1.95);
    aro(2.5);
  } else if (tipo === "curva") {
    coco();
    g.add(malla(cano([[0, 1.2], [0, 2.4], [0, 3.8], [0.08, 4.8], [0.5, 5.8], [1.15, 6.9], [1.55, 7.55]], (t) => [0.15 + 0.07 * suave(t, 0.86, 1), 0.15 - 0.06 * suave(t, 0.86, 1)]), metal));
    aro(1.5);
    aro(3.7);
  } else {
    coco();
    recto(1.2);
    aro(1.5);
    aro(6.3);
  }
  return g;
}

/** La bombilla parada al lado del termo, apoyada en él. La manija está del otro lado. */
function bombillaAlLado(g: THREE.Group, tipo: string) {
  const b = bombillaLisa(tipo);
  b.scale.setScalar(0.56);
  // Girada un poco, para que se vean la curva y la boquilla.
  b.rotation.set(0, tipo === "loro" || tipo === "curva" ? Math.PI + 0.55 : 0.3, 0);
  const apoyo = new THREE.Group();
  apoyo.add(b);
  apoyo.position.set(-1.96, 0.02, 0.1);
  apoyo.rotation.z = -0.1;
  g.add(apoyo);
}

const MATES: Record<string, { cuerpo: [number, number][]; base: number; virola: [number, number, number] }> = {
  Camionero: { cuerpo: [[0.92, 0.12], [1.3, 0.5], [1.44, 1.05], [1.4, 1.6], [1.3, 2.05], [1.26, 2.25]], base: 0.94, virola: [1.56, 0.94, 0.3] },
  Torpedo: { cuerpo: [[0.56, 0.12], [0.94, 0.55], [1.16, 1.2], [1.14, 1.9], [0.98, 2.7], [0.92, 3.3]], base: 0.6, virola: [1.2, 0.62, 0.46] },
  Imperial: { cuerpo: [[0.86, 0.28], [1.24, 0.6], [1.5, 1.2], [1.46, 1.8], [1.24, 2.3], [1.16, 2.45]], base: 0.98, virola: [1.3, 0.68, 0.5] },
};

/** Zona de grabado sobre la cara de arriba de un aro, visto desde arriba: el texto sigue la curva y se lee desde `lado` (0 = adelante, π = atrás). */
function zonaAro(rAfuera: number, rAdentro: number, yAfuera: number, yAdentro: number, angulo: number, lado: number): Zona {
  const g = new THREE.PlaneGeometry(1, 1, 96, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = lado + p.getX(i) * angulo;
    // El renglón apoya en el borde de afuera, que es el más cercano al que mira.
    const k = p.getY(i) + 0.5;
    const r = rAfuera + (rAdentro - rAfuera) * k;
    p.setXYZ(i, Math.sin(a) * r, yAfuera + (yAdentro - yAfuera) * k + 0.008, Math.cos(a) * r);
  }
  g.computeVertexNormals();
  return { geometria: g, proporcion: (angulo * (rAfuera + rAdentro)) / 2 / (rAfuera - rAdentro), fila: true, arriba: true, arranque: 1 };
}

function mateCalabaza(g: THREE.Group, color: ColorPieza, forma = "Imperial", conBombilla = false): PiezaArmada {
  const { cuerpo, base, virola } = MATES[forma] ?? MATES.Imperial;
  const [rAfuera, rBoca, altoVirola] = virola;
  const curva = new THREE.SplineCurve(cuerpo.map(([r, y]) => new THREE.Vector2(r, y)));
  const puntos = curva.getPoints(80);
  const material = new THREE.MeshPhysicalMaterial({ map: cascara(color.hex), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  g.add(malla(new THREE.LatheGeometry([new THREE.Vector2(0, puntos[0].y), ...puntos], 96), material));
  const [rCuello, yCuello] = cuerpo[cuerpo.length - 1];
  const alto = yCuello + altoVirola;
  // Base: en el imperial, un pie; en los demás, un arito.
  const pie = cuerpo[0][1];
  g.add(malla(torno([[0, 0], [base, 0], [base, 0.07], [cuerpo[0][0] + 0.05, pie + 0.04], [0, pie + 0.06]], 0.04), pulido()));
  // Satinado y claro: con el reflejo oscuro del acero, el nombre no se leía.
  const aroMetal = acero("#e6e3de");
  aroMetal.metalness = 0.72;
  aroMetal.roughness = 0.62;
  // La virola: sube desde el cuello, se abre y arriba queda un aro ancho, apenas hundido hacia la boca.
  const hundido = 0.05;
  const [rArriba, rAbajo] = [rAfuera - 0.05, rBoca + 0.04];
  g.add(malla(torno([[rCuello - 0.02, yCuello - 0.08], [rAfuera - 0.07, yCuello + 0.02], [rAfuera, yCuello + altoVirola * 0.3], [rAfuera, alto], [rArriba, alto + 0.01], [rAbajo, alto - hundido], [rBoca, alto - hundido - 0.03], [rBoca - 0.02, alto - 0.2]], 0.03), aroMetal));
  // Adentro: yerba en el combo, vacío si va solo.
  const hueco = new THREE.MeshStandardMaterial({ map: vetas("#4a3324"), roughness: 0.9, side: THREE.BackSide });
  hueco.map!.repeat.set(3, 0.4);
  const pared = malla(new THREE.CylinderGeometry(rBoca - 0.01, rBoca * 0.86, 1.1, 64, 1, true), hueco);
  pared.position.y = alto - 0.72;
  g.add(pared);
  const adentro = malla(new THREE.CircleGeometry(rBoca, 48), new THREE.MeshStandardMaterial({ map: conBombilla ? yerba() : null, color: conBombilla ? "#ffffff" : "#2c2019", roughness: 1 }));
  adentro.rotation.x = -Math.PI / 2;
  adentro.position.y = alto - (conBombilla ? 0.24 : 1.2);
  g.add(adentro);
  const cara = (lado: number) => zonaAro(rArriba - 0.03, rAbajo + 0.03, alto + 0.01, alto - hundido, 2.7, lado);
  if (!conBombilla) return { medida: [3.9, alto + 0.9, 0.8, 1.35], zonas: { adelante: cara(0), atras: cara(Math.PI) } };
  const tramo = ponerBombilla(g, alto, rBoca);
  return { medida: [3.4, alto + 1.6, 0.68, 1.35], zonas: { adelante: cara(0), atras: tramo } };
}

/** La bombilla va adentro, contra el fondo y apenas inclinada; se graba el tramo plano, del mismo lado que el mate: así se ven los dos nombres juntos. */
function ponerBombilla(g: THREE.Group, alto: number, rBoca: number): Zona {
  const b = new THREE.Group();
  dibujarBombilla(b, "#e6e3de");
  // Más clara y satinada que suelta: vista de arriba reflejaba oscuro y no se leía el nombre.
  b.traverse((x) => {
    const m = (x as THREE.Mesh).material;
    if (m instanceof THREE.MeshPhysicalMaterial) (m.metalness = 0.72), (m.roughness = 0.62);
  });
  b.scale.setScalar(0.52);
  b.rotation.set(-0.16, 0, -0.1);
  b.position.set(0.08, alto - 1.62, -rBoca * 0.3);
  b.updateMatrix();
  g.add(b);
  const tramo = zonaPlana(0.66, 2.9, 4.7, 0.215, false);
  tramo.geometria.applyMatrix4(b.matrix);
  return { ...tramo, vertical: true, fila: true };
}

/** El mate de metal: sin aro, con el borde finito de acero. Se graba en el cuerpo. */
function mateMetal(g: THREE.Group, color: ColorPieza, conBombilla = false): PiezaArmada {
  const curva = new THREE.SplineCurve(([[0.72, 0.1], [1.02, 0.42], [1.2, 1.05], [1.2, 1.7], [1.08, 2.35], [1.0, 2.75]] as const).map(([r, y]) => new THREE.Vector2(r, y)));
  const puntos = curva.getPoints(80);
  const radio = (y: number) => {
    const i = Math.max(1, puntos.findIndex((p) => p.y >= y));
    const [a, b] = [puntos[i - 1], puntos[i]];
    return a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1);
  };
  g.add(malla(new THREE.LatheGeometry([new THREE.Vector2(0, 0.1), ...puntos], 96), color.metal ? acero(color.hex) : pintura(color.hex)));
  g.add(malla(torno([[0, 0], [0.68, 0], [0.72, 0.06], [0.72, 0.12], [0, 0.12]], 0.03), pulido()));
  const alto = 2.87;
  g.add(malla(torno([[0.98, 2.7], [1.01, 2.74], [1.0, alto - 0.02], [0.96, alto], [0.92, alto - 0.03], [0.93, 1.5], [0, 1.4]], 0.02), pulido()));
  const cara = (lado: number) => zonaTorneada(radio, 0.62, 2.2, 1.5, lado);
  if (!conBombilla) return { medida: [3.6, alto, 0.05, 1.35], zonas: { adelante: cara(0), atras: cara(Math.PI) } };
  const hojas = malla(new THREE.CircleGeometry(0.93, 48), new THREE.MeshStandardMaterial({ map: yerba(), roughness: 1 }));
  hojas.rotation.x = -Math.PI / 2;
  hojas.position.y = alto - 0.24;
  g.add(hojas);
  // Un poco menos desde arriba que los de calabaza: acá se graba el costado.
  return { medida: [3.4, alto + 2, 0.36, 1.35], zonas: { adelante: cara(0), atras: ponerBombilla(g, alto, 0.93) } };
}

/** La cáscara de la calabaza: lisa, con manchas suaves y puntitos. */
function cascara(hex: string) {
  const { c, x } = lienzoDe(1024, 512);
  x.fillStyle = hex;
  x.fillRect(0, 0, 1024, 512);
  let s = 9;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mancha = (px: number, py: number, r: number, tono: string) => {
    // Repetida en los costados, para que no se vea la costura.
    for (const corre of [-1024, 0, 1024]) {
      const d = x.createRadialGradient(px + corre, py, 0, px + corre, py, r);
      d.addColorStop(0, tono);
      d.addColorStop(1, tono.replace(/[\d.]+\)$/, "0)"));
      x.fillStyle = d;
      x.fillRect(px + corre - r, py - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 70; i++) mancha(azar() * 1024, azar() * 512, 40 + azar() * 120, azar() > 0.5 ? "rgba(214,160,100,.2)" : "rgba(96,54,24,.24)");
  for (let i = 0; i < 320; i++) mancha(azar() * 1024, azar() * 512, 2 + azar() * 4, "rgba(92,52,20,.13)");
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** La yerba, vista de arriba: hojitas y palitos. */
function yerba() {
  const { c, x } = lienzoDe(512, 512);
  x.fillStyle = "#6d7440";
  x.fillRect(0, 0, 512, 512);
  let s = 5;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const tonos = ["#565d31", "#7f874d", "#8f9560", "#646b39", "#a19c6a", "#4c532b"];
  for (let i = 0; i < 5200; i++) {
    x.save();
    x.translate(azar() * 512, azar() * 512);
    x.rotate(azar() * Math.PI);
    x.fillStyle = i % 23 ? tonos[Math.floor(azar() * tonos.length)] : "#b8ab7c";
    x.fillRect(0, 0, i % 23 ? 4 + azar() * 9 : 22 + azar() * 16, 2 + azar() * 3);
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// --- Piezas ----------------------------------------------------------------

const PIEZAS: Record<PiezaGrabable["id"], (g: THREE.Group, color: ColorPieza, forma?: string, bombilla?: string) => PiezaArmada> = {
  chapita: (g, _, forma) => chapita(g, forma ?? "Huesito"),
  termo(g, color, _forma, bombilla) {
    const cuerpo = color.metal ? acero(color.hex) : pintura(color.hex);
    g.add(malla(torno([[0, 0.12], [1.12, 0.12], [1.15, 0.2], [1.15, 5.0], [1.06, 5.35], [0.82, 5.62], [0, 5.62]], 0.16), cuerpo));
    g.add(malla(torno([[0, 0], [1.08, 0], [1.13, 0.1], [1.13, 0.2], [0, 0.2]], 0.04), pulido()));
    g.add(malla(torno([[0.7, 5.55], [0.86, 5.58], [0.86, 5.74], [0.7, 5.76]], 0.03), pulido()));
    // Tapa vaso, con su aro de acero.
    g.add(malla(torno([[0, 5.72], [0.8, 5.72], [0.83, 5.8], [0.77, 6.72], [0.7, 6.8], [0, 6.8]], 0.07), color.metal ? acero(color.hex) : pintura(color.hex)));
    g.add(malla(torno([[0.8, 5.78], [0.845, 5.8], [0.84, 5.92], [0.79, 5.93]], 0.015), pulido()));
    // Manija.
    const curva = new THREE.CatmullRomCurve3([[1.05, 4.75], [1.62, 4.78], [1.86, 4.45], [1.86, 2.6], [1.66, 2.2], [1.05, 2.15]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "catmullrom", 0.35);
    const manija = malla(new THREE.TubeGeometry(curva, 80, 0.16, 16), plastico("#1c1a18"));
    g.add(manija);
    if (bombilla) bombillaAlLado(g, bombilla);
    return { medida: [bombilla ? 5.1 : 4.2, 6.8, 0.02, 1.25], zonas: { adelante: zonaCurva(1.15, 1.15, 1.05, 4.35, 1.5, 0), atras: zonaCurva(1.15, 1.15, 1.05, 4.35, 1.5, Math.PI) } };
  },
  mate: (g, color, forma) => mateCalabaza(g, color, forma),
  "mate-metal": (g, color) => mateMetal(g, color),
  "mate-bombilla": (g, color, forma) => (forma === "Metal" ? mateMetal(g, color, true) : mateCalabaza(g, color, forma, true)),
  vaso(g, color) {
    const cuerpo = color.metal ? acero(color.hex) : pintura(color.hex);
    g.add(malla(torno([[0, 0], [0.98, 0], [1.02, 0.1], [1.34, 3.55], [1.34, 3.7], [0, 3.7]], 0.08), cuerpo));
    g.add(malla(torno([[1.25, 3.66], [1.365, 3.68], [1.38, 3.86], [1.25, 3.88]], 0.03), pulido()));
    // Tapa con la corredera.
    g.add(malla(torno([[0, 3.8], [1.39, 3.8], [1.42, 3.88], [1.4, 4.06], [1.3, 4.12], [1.22, 4.03], [0, 4.03]], 0.04), plastico("#23201d")));
    const perilla = malla(chapa(rectangulo(0.42, 0.62, 0.16), 0.14, 0.04), plastico("#35302b"));
    perilla.rotation.x = -Math.PI / 2;
    perilla.position.set(0, 4.08, 0.62);
    g.add(perilla);
    return { medida: [3.4, 4.15, 0.04, 1.45], zonas: { adelante: zonaCurva(1.31, 1.09, 0.75, 3.2, 1.5, 0), atras: zonaCurva(1.31, 1.09, 0.75, 3.2, 1.5, Math.PI) } };
  },
  pulsera(g, color) {
    // Placa curva (queda en +z) y cadena alrededor.
    const R = 2.15;
    const alto = 0.62;
    const y = 0.75;
    const arco = 1.5;
    const eje = new THREE.Group();
    const s = new THREE.Shape();
    s.absarc(0, 0, R + 0.1, Math.PI / 2 - arco / 2, Math.PI / 2 + arco / 2, false);
    s.absarc(0, 0, R, Math.PI / 2 + arco / 2, Math.PI / 2 - arco / 2, true);
    const placa = new THREE.ExtrudeGeometry(s, { depth: alto - 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 64 });
    placa.translate(0, 0, -(alto - 0.06) / 2);
    placa.rotateX(Math.PI / 2);
    // Vista de arriba, la placa refleja el piso y se ponía marrón: con menos metal se ve plateada y se lee el grabado.
    const frente = acero(color.hex);
    if (color.id === "acero") {
      frente.metalness = 0.45;
      frente.color.set("#d6d4d0");
    }
    eje.add(malla(placa, frente));
    const eslabon = new THREE.TorusGeometry(0.17, 0.052, 12, 28);
    eslabon.scale(1.35, 1, 1);
    const metal = pulido(color.hex);
    const desde = arco / 2 + 0.05;
    const n = 24;
    for (let i = 0; i < n; i++) {
      const a = desde + ((Math.PI * 2 - desde * 2) * (i + 0.5)) / n;
      const m = malla(eslabon, metal);
      const c = new THREE.Group();
      m.rotation.x = i % 2 ? 0.95 : -0.55;
      c.add(m);
      c.position.set(Math.sin(a) * (R + 0.05), 0, Math.cos(a) * (R + 0.05));
      c.rotation.y = a;
      eje.add(c);
    }
    eje.position.y = y;
    g.add(eje);
    const adelante = zonaCurva(R + 0.1 + 0.028, R + 0.1 + 0.028, y - 0.24, y + 0.24, arco * 0.9, 0);
    // Atrás = la cara de adentro de la placa: se ve al darla vuelta, a través de la cadena.
    const geo = new THREE.CylinderGeometry(R - 0.036, R - 0.036, 0.48, 48, 1, true, -arco * 0.45, arco * 0.9);
    geo.translate(0, y, 0);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
    const idx = geo.index!;
    for (let i = 0; i < idx.count; i += 3) {
      const t = idx.getX(i);
      idx.setX(i, idx.getX(i + 2));
      idx.setX(i + 2, t);
    }
    geo.computeVertexNormals();
    return { medida: [4.7, 1.7, 0.5, 2.3], zonas: { adelante: { ...adelante, fila: true }, atras: { geometria: geo, proporcion: (arco * 0.9 * R) / 0.48, fila: true } } };
  },
  tabla(g, color) {
    const madera = new THREE.MeshStandardMaterial({ map: vetas(color.hex), roughness: 0.72 });
    madera.map!.repeat.set(0.26, 0.17);
    const s = new THREE.Shape();
    // Tabla con mango.
    s.moveTo(-1.35, 0);
    s.lineTo(1.35, 0);
    s.quadraticCurveTo(1.65, 0, 1.65, 0.3);
    s.lineTo(1.65, 3.7);
    s.quadraticCurveTo(1.65, 4.15, 1.2, 4.2);
    s.bezierCurveTo(0.6, 4.28, 0.42, 4.4, 0.42, 4.8);
    s.lineTo(0.42, 5.35);
    s.absarc(0, 5.35, 0.42, 0, Math.PI, false);
    s.lineTo(-0.42, 4.8);
    s.bezierCurveTo(-0.42, 4.4, -0.6, 4.28, -1.2, 4.2);
    s.quadraticCurveTo(-1.65, 4.15, -1.65, 3.7);
    s.lineTo(-1.65, 0.3);
    s.quadraticCurveTo(-1.65, 0, -1.35, 0);
    const m = malla(chapa(agujero(s, 5.32, 0.15), 0.3, 0.06), madera);
    m.position.y = 0.06;
    g.add(m);
    return { medida: [4.2, 5.9, 0.02, 0.5], zonas: { adelante: zonaPlana(2.8, 3.3, 2.1, 0.155, false), atras: zonaPlana(2.8, 3.3, 2.1, 0.155, true) } };
  },
  cuchillo(g, color) {
    // Acostado sobre la piedra, apenas en diagonal, con el mango a la izquierda. El color es el del mango.
    const alto = 1.02;
    const eje = new THREE.Group();
    // Hoja: lomo recto y filo que sube hacia la punta.
    const h = new THREE.Shape();
    h.moveTo(-0.75, 0.06);
    h.lineTo(-0.75, alto);
    h.lineTo(2.6, alto);
    h.quadraticCurveTo(3.35, alto - 0.04, 3.8, alto - 0.34);
    h.bezierCurveTo(3.3, 0.18, 2.5, 0, 1.6, 0);
    h.lineTo(-0.62, 0);
    h.quadraticCurveTo(-0.75, 0, -0.75, 0.06);
    eje.add(malla(chapa(h, 0.09, 0.03), acero("#d3d0cb")));
    // Virola y mango, con dos remaches.
    const virola = malla(chapa(rectangulo(0.26, 0.86, 0.1, alto - 0.42), 0.36, 0.05), pulido());
    virola.position.x = -0.86;
    eje.add(virola);
    const m = new THREE.Shape();
    m.moveTo(-0.96, alto - 0.8);
    m.lineTo(-0.96, alto - 0.05);
    m.bezierCurveTo(-1.7, alto + 0.08, -2.6, alto - 0.02, -3.45, alto + 0.06);
    m.quadraticCurveTo(-3.85, alto - 0.1, -3.8, alto - 0.62);
    m.quadraticCurveTo(-3.72, alto - 0.98, -3.4, alto - 0.92);
    m.bezierCurveTo(-2.7, alto - 0.72, -1.7, alto - 0.94, -0.96, alto - 0.8);
    const madera = new THREE.MeshStandardMaterial({ map: vetas(color.hex), roughness: 0.55 });
    madera.map!.rotation = Math.PI / 2;
    madera.map!.repeat.set(0.3, 0.2);
    eje.add(malla(chapa(m, 0.46, 0.14), madera));
    for (const x of [-1.6, -2.9]) {
      const remache = malla(new THREE.CylinderGeometry(0.085, 0.085, 0.475, 24), pulido());
      remache.rotation.x = Math.PI / 2;
      remache.position.set(x, alto - 0.42, 0);
      eje.add(remache);
    }
    g.add(eje);
    g.rotation.z = 0.42;
    g.position.y = 1.75;
    const zona = (atras: boolean): Zona => {
      const z = zonaPlana(3.1, 0.7, 0.58, 0.049, atras);
      z.geometria.translate(1, 0, 0);
      return { ...z, fila: true };
    };
    return { medida: [7.3, 4.4, 0.02, 0.26], zonas: { adelante: zona(false), atras: zona(true) } };
  },
  bombilla(g, color) {
    dibujarBombilla(g, color.hex);
    // Un poco más arriba, para que los botones no la tapen.
    g.position.y = 0.75;
    return { medida: [2, 9, 0.02, 0.47], zonas: { adelante: { ...zonaPlana(0.66, 2.9, 4.7, 0.215, false), vertical: true, fila: true }, atras: { ...zonaPlana(0.66, 2.9, 4.7, 0.215, true), vertical: true, fila: true } } };
  },
};

/** Dónde va cada chapita del combo: dos arriba y una abajo, sobre la sábana. */
const LUGARES_COMBO: [number, number][] = [
  [-2.25, 3.75],
  [2.25, 3.75],
  [0, 0],
];
const MEDIDA_COMBO: PiezaArmada["medida"] = [8.6, 9, 0.02, 0.4];

/**
 * Pone la pieza en la escena (o las tres chapitas del combo, una por forma, cada una girando sobre sí misma).
 * `grabar` le cambia el grabado a una (y devuelve dónde quedó cada cosa); `guia` = la imagen para quien graba; `elegir` agranda apenas la que se está armando; `alElegir` = tocaron una.
 */
export function ponerPieza(
  e: Escena,
  pieza: PiezaGrabable,
  color: ColorPieza,
  formas: (string | undefined)[],
  alElegir?: (cual: number) => void,
  /** Agarraron (`empieza`), llevan o soltaron (`termina`) un elemento: la posición nueva, de 0 a 1. */
  alMover?: (cual: number, lado: "adelante" | "atras", id: number, x: number, y: number, fase: "empieza" | "sigue" | "termina") => void,
  /** El tipo de bombilla que va con el termo, si eligió una. */
  bombilla?: string,
) {
  vaciar(e.grupo);
  const combo = formas.length > 1;
  /** Cómo queda marcado cada lado: el aro del mate de calabaza y la bombilla son de acero, aunque el cuerpo no. */
  const quemado = (lado: "adelante" | "atras") => {
    const tipo: Quemado =
      color.id === "calabaza" || (pieza.lados && lado === "atras") ? "acero" : pieza.id === "tabla" || color.id === "madera" ? "madera" : pieza.id === "cuchillo" ? "acero" : color.metal && color.id !== "negro" ? "acero" : "pintado";
    return { tipo, tinta: TINTAS[tipo], clara: tipo === "pintado" && new THREE.Color(color.hex).getHSL({ h: 0, s: 0, l: 0 }).l > 0.4 };
  };
  // El grupo gira entero: con el combo, este lo compensa y gira cada una en su lugar.
  const quieto = new THREE.Group();
  e.grupo.add(quieto);
  const unidades = formas.map((forma, n) => {
    const g = new THREE.Group();
    if (combo) g.position.set(...LUGARES_COMBO[n], 0);
    quieto.add(g);
    const armada = PIEZAS[pieza.id](g, color, forma, bombilla);
    if (!pieza.carrito) for (const z of Object.values(armada.zonas)) z.arranque ??= 0.88;
    const calcos = (["adelante", "atras"] as const).map((lado) => {
      const { tinta, clara } = quemado(lado);
      const m = new THREE.Mesh(
        armada.zonas[lado].geometria,
        new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: tinta.rugoso, metalness: tinta.metal, color: clara ? "#c3bdb5" : "#ffffff" }),
      );
      m.receiveShadow = true;
      m.visible = false;
      g.add(m);
      return m;
    });
    const cajas: Record<"adelante" | "atras", Caja[]> = { adelante: [], atras: [] };
    const hecho: Partial<Record<"adelante" | "atras", string>> = {};
    return { g, armada, calcos, cajas, hecho };
  });
  e.antes = combo
    ? () => {
        quieto.rotation.y = -e.grupo.rotation.y;
        for (const u of unidades) u.g.rotation.y = e.grupo.rotation.y;
      }
    : undefined;
  e.alElegir =
    combo && alElegir
      ? (x, y, camara) => {
          // La que quedó más cerca del dedo.
          const p = new THREE.Vector3();
          const lejos = unidades.map((u) => p.set(u.g.position.x, u.g.position.y + 2, 0).project(camara) && Math.hypot(p.x - x, p.y - y));
          alElegir(lejos.indexOf(Math.min(...lejos)));
        }
      : undefined;
  // Lo que está acostado se mira de frente; lo que está parado, apenas desde arriba.
  const [ancho, alto, picado, apoyo] = combo ? MEDIDA_COMBO : unidades[0].armada.medida;
  const desdeArriba = pieza.apoyo === "acostada" ? picado : Math.max(picado, 0.13);
  e.encuadrar(ancho, alto, desdeArriba, apoyo);
  // La chapita sola, un poco más arriba: abajo están los botones Adelante y Atrás.
  if (pieza.carrito && !combo) quieto.position.y = alto * 0.08;

  // Mover un texto o una imagen con el dedo, sobre la pieza.
  const rayo = new THREE.Raycaster();
  type Agarre = { n: number; i: 0 | 1; id: number; dx: number; dy: number; x: number; y: number };
  let agarre: Agarre | null = null;
  /** A qué parte de la zona apunta el dedo. */
  const apunta = (x: number, y: number, camara: THREE.Camera, solo?: Agarre) => {
    rayo.setFromCamera(new THREE.Vector2(x, y), camara);
    const golpes = unidades.flatMap(({ calcos, armada }, n) =>
      calcos.flatMap((c, i) => (c.visible && (!solo || (solo.n === n && solo.i === i)) ? rayo.intersectObject(c, false).map((g) => ({ n, i: i as 0 | 1, uv: g.uv!, lejos: g.distance, zona: armada.zonas[i ? "atras" : "adelante"] })) : [])),
    );
    const g = golpes.sort((a, b) => a.lejos - b.lejos)[0];
    return g && { n: g.n, i: g.i, ...(g.zona.vertical ? { x: g.uv.y, y: g.uv.x } : { x: g.uv.x, y: 1 - g.uv.y }) };
  };
  const ladoDe = (i: 0 | 1) => (i ? "atras" : "adelante");
  e.alAgarrar = (x, y, camara) => {
    agarre = null;
    const p = alMover && apunta(x, y, camara);
    if (!p) return false;
    // Un poco de margen, para el dedo.
    const cerca = unidades[p.n].cajas[ladoDe(p.i)]
      .filter((c) => c.id !== undefined && Math.abs(c.x - p.x) < c.ancho / 2 + 0.05 && Math.abs(c.y - p.y) < c.alto / 2 + 0.05)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (!cerca) return false;
    agarre = { n: p.n, i: p.i, id: cerca.id!, dx: cerca.x - p.x, dy: cerca.y - p.y, x: cerca.x, y: cerca.y };
    alMover(p.n, ladoDe(p.i), cerca.id!, cerca.x, cerca.y, "empieza");
    return true;
  };
  e.alArrastrar = (x, y, camara) => {
    const p = agarre && apunta(x, y, camara, agarre);
    if (!agarre || !p) return;
    // Cerca del medio, se acomoda justo al medio.
    const iman = (v: number) => (Math.abs(v - 0.5) < 0.03 ? 0.5 : Math.min(1, Math.max(0, v)));
    agarre.x = iman(p.x + agarre.dx);
    agarre.y = iman(p.y + agarre.dy);
    alMover?.(agarre.n, ladoDe(agarre.i), agarre.id, agarre.x, agarre.y, "sigue");
  };
  e.alSoltar = () => {
    if (agarre) alMover?.(agarre.n, ladoDe(agarre.i), agarre.id, agarre.x, agarre.y, "termina");
    agarre = null;
  };

  // Dónde queda el grabado de cada lado, para acercarse mientras lo arman.
  e.acercar(null);
  e.grupo.updateMatrixWorld(true);
  const alGrupo = e.grupo.matrixWorld.clone().invert();
  const zonas = unidades[0].calcos.map((c, i) => {
    c.geometry.computeBoundingBox();
    const b = c.geometry.boundingBox!.clone().applyMatrix4(alGrupo.clone().multiply(c.matrixWorld));
    // Mirando desde arriba, lo que está más adelante se ve más abajo (la placa de la pulsera).
    if (unidades[0].armada.zonas[ladoDe(i as 0 | 1)].arriba) {
      const [cerca, fondo] = [Math.max(Math.abs(b.min.z), Math.abs(b.max.z)), Math.min(Math.abs(b.min.z), Math.abs(b.max.z))];
      return { x: 0, y: b.max.y - ((cerca + fondo) / 2) * Math.tan(desdeArriba), ancho: b.max.x - b.min.x, alto: (cerca - fondo) * Math.sin(desdeArriba) };
    }
    const adelante = Math.max(Math.abs(b.min.z), Math.abs(b.max.z)) * Math.tan(desdeArriba);
    return { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2 - adelante, ancho: b.max.x - b.min.x, alto: b.max.y - b.min.y };
  });

  const llenos = (c: Cara) => c.filter((x) => x.tipo === "imagen" || x.texto.trim());
  // Los elementos sin cambios no se vuelven a dibujar (al arrastrar, son muchos cuadros por segundo).
  const imagenes = new WeakMap<HTMLImageElement, number>();
  let numero = 0;
  const firma = (c: Cara, f: Fuente, m?: Marcado) =>
    JSON.stringify([f, m, c.map((x) => (x.tipo === "imagen" ? { ...x, imagen: imagenes.get(x.imagen) ?? (imagenes.set(x.imagen, ++numero), numero) } : x))]);
  return {
    grabar(cual: number, caras: { adelante: Cara; atras: Cara }, fuente: Fuente, marcado?: Marcado) {
      const u = unidades[cual];
      (["adelante", "atras"] as const).forEach((lado, i) => {
        const cara = llenos(caras[lado]);
        const f = firma(cara, fuente, marcado && cara.some((x) => x.id === marcado.id) ? marcado : undefined);
        if (u.hecho[lado] === f) return;
        u.hecho[lado] = f;
        const mat = u.calcos[i].material;
        const tenia = !!mat.map;
        mat.map?.dispose();
        mat.map = null;
        u.cajas[lado] = [];
        u.calcos[i].visible = cara.length > 0;
        if (cara.length) {
          const { t, cajas } = texturaCara(u.armada.zonas[lado], cara, quemado(lado).tipo, fuente, marcado);
          mat.map = t;
          u.cajas[lado] = cajas;
        }
        if (tenia !== !!mat.map) mat.needsUpdate = true;
      });
      e.pedir();
      return u.cajas;
    },
    guia: (cual: number, caras: { adelante: Cara; atras: Cara }, fuente: Fuente, titulo: string) =>
      hacerGuia(unidades[cual].armada.zonas, { adelante: llenos(caras.adelante), atras: llenos(caras.atras) }, fuente, titulo, pieza.lados),
    /** La foto de una pieza sola, también cuando hay tres en la vista. */
    foto(cual: number, deAtras?: boolean) {
      if (!combo) return e.foto(deAtras);
      const u = unidades[cual];
      const [lugar, escala] = [u.g.position.clone(), u.g.scale.x];
      const [w, h, desde, apoyada] = u.armada.medida;
      for (const x of unidades) x.g.visible = x === u;
      u.g.position.set(0, h * 0.04, 0);
      u.g.scale.setScalar(1);
      u.g.rotation.y = quieto.rotation.y = 0;
      e.encuadrar(w, h, desde, apoyada);
      const c = e.foto(deAtras);
      for (const x of unidades) x.g.visible = true;
      u.g.position.copy(lugar);
      u.g.scale.setScalar(escala);
      e.encuadrar(ancho, alto, desdeArriba, apoyo);
      return c;
    },
    /** Se acerca al grabado de ese lado; sin lado, se ve la pieza entera. */
    mirar(lado?: "adelante" | "atras") {
      if (combo || pieza.carrito) return; // la chapita ya llena la vista
      const z = zonas[lado === "atras" ? 1 : 0];
      e.acercar(lado ? { ...z, x: lado === "atras" && !pieza.lados ? -z.x : z.x } : null);
    },
    elegir(cual: number) {
      if (combo) unidades.forEach((u, i) => u.g.scale.setScalar(i === cual ? 1.1 : 0.94));
      e.pedir();
    },
  };
}
