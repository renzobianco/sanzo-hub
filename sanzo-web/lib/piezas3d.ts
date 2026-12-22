import * as THREE from "three";
import { vaciar, type Escena } from "./escena3d";
import type { ColorPieza, PiezaGrabable } from "@/data/grabados";

/** Lo que se graba de un lado. */
export interface Cara {
  texto: string;
  /** Imagen ya pasada a grabado (blanco con transparencia, de lib/laser.ts). */
  imagen?: HTMLImageElement;
}

type Quemado = "acero" | "pintado" | "madera";

interface Zona {
  geometria: THREE.BufferGeometry;
  /** Ancho / alto de la zona que se graba. */
  proporcion: number;
  /** El texto va a lo largo (bombilla). */
  vertical?: boolean;
}

export interface PiezaArmada {
  medida: [number, number, number?];
  zonas: { adelante: Zona; atras: Zona };
}

const LADO = 1024;

/** El grabado en un canvas transparente: imagen arriba y texto abajo, lo más grande que entre. */
function dibujarCara(ctx: CanvasRenderingContext2D, w: number, h: number, cara: Cara, fuente: { familia: string; peso: number }, tamano: number) {
  const lineas = cara.texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const img = cara.imagen;
  const altoImg = img ? (lineas.length ? h * 0.62 : h * 0.92) * Math.min(1, 0.72 + tamano * 0.28) : 0;
  let y = 0;
  let total = 0;
  let px = 0;
  if (lineas.length) {
    const libre = h - (img ? altoImg + h * 0.05 : 0);
    px = Math.min((libre / lineas.length) * 0.78, h * (w > h * 3 ? 0.8 : 0.4)) * tamano;
    ctx.font = `${fuente.peso} 100px ${fuente.familia}`;
    const ancho = Math.max(...lineas.map((l) => ctx.measureText(l).width));
    px = Math.min(px, ((w * 0.94) / ancho) * 100, (libre / lineas.length) * 0.84);
    total = px * 1.16 * lineas.length;
  }
  y = (h - total - (img ? altoImg + (lineas.length ? h * 0.05 : 0) : 0)) / 2;
  if (img) {
    const k = Math.min(altoImg / img.height, (w * 0.94) / img.width);
    ctx.drawImage(img, (w - img.width * k) / 2, y + (altoImg - img.height * k) / 2, img.width * k, img.height * k);
    y += altoImg + h * 0.05;
  }
  ctx.font = `${fuente.peso} ${px}px ${fuente.familia}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  for (const l of lineas) {
    ctx.fillText(l, w / 2, y + px * 0.6);
    y += px * 1.16;
  }
}

const TINTAS: Record<Quemado, { color: string; borde: string; rugoso: number; metal: number }> = {
  // Marca oscura del láser sobre el acero.
  acero: { color: "#2b2623", borde: "rgba(255,255,255,.55)", rugoso: 0.75, metal: 0.2 },
  // Donde el láser saca la pintura, aparece el acero.
  pintado: { color: "#e2dfda", borde: "rgba(0,0,0,.45)", rugoso: 0.36, metal: 0.75 },
  madera: { color: "#3a2010", borde: "rgba(255,226,186,.4)", rugoso: 0.95, metal: 0 },
};

function texturaCara(zona: Zona, cara: Cara, tipo: Quemado, fuente: { familia: string; peso: number }, tamano: number) {
  const p = zona.vertical ? 1 / zona.proporcion : zona.proporcion;
  const w = p >= 1 ? LADO : Math.round(LADO * p);
  const h = p >= 1 ? Math.round(LADO / p) : LADO;
  const lienzo = (a: number, b: number) => {
    const c = document.createElement("canvas");
    c.width = a;
    c.height = b;
    return { c, x: c.getContext("2d")! };
  };
  const base = lienzo(w, h);
  dibujarCara(base.x, w, h, cara, fuente, tamano);
  const pintar = (color: string) => {
    const t = lienzo(w, h);
    t.x.drawImage(base.c, 0, 0);
    t.x.globalCompositeOperation = "source-in";
    t.x.fillStyle = color;
    t.x.fillRect(0, 0, w, h);
    return t.c;
  };
  const tinta = TINTAS[tipo];
  // Bajo relieve: el filo de abajo agarra la luz.
  const final = zona.vertical ? lienzo(h, w) : lienzo(w, h);
  if (zona.vertical) {
    final.x.translate(0, w);
    final.x.rotate(-Math.PI / 2);
  }
  const filo = Math.max(1.5, Math.min(w, h) * 0.004);
  final.x.drawImage(pintar(tinta.borde), filo * 0.6, filo);
  final.x.drawImage(pintar(tinta.color), 0, 0);
  const t = new THREE.CanvasTexture(final.c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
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
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const x = c.getContext("2d")!;
  x.fillStyle = hex;
  x.fillRect(0, 0, 512, 1024);
  let s = 11;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 120; i++) {
    const oscuro = azar() > 0.35;
    x.strokeStyle = oscuro ? `rgba(70,36,12,${0.05 + azar() * 0.14})` : `rgba(255,232,196,${0.06 + azar() * 0.12})`;
    x.lineWidth = 0.6 + azar() * 4;
    const x0 = azar() * 512;
    const am = 6 + azar() * 16;
    const fa = azar() * 6;
    x.beginPath();
    for (let y = 0; y <= 1024; y += 16) x.lineTo(x0 + Math.sin(y / 210 + fa) * am + Math.sin(y / 70 + fa) * 2, y);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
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

// --- Piezas ----------------------------------------------------------------

const PIEZAS: Record<PiezaGrabable["id"], (g: THREE.Group, color: ColorPieza) => PiezaArmada> = {
  llavero(g, color) {
    const placa = new THREE.Group();
    placa.add(malla(chapa(agujero(rectangulo(2.1, 3.5, 0.42, 1.75), 3.08, 0.19), 0.17, 0.045), acero(color.hex, true)));
    const aro = malla(argolla(0.62, 0.055), pulido());
    aro.rotation.y = Math.PI / 2 - 0.35;
    aro.position.set(0, 3.62, 0);
    placa.add(aro);
    placa.position.y = 0.12;
    g.add(placa);
    return { medida: [3.3, 4.5, 0.1], zonas: { adelante: zonaPlana(1.78, 2.35, 1.45, 0.09, false), atras: zonaPlana(1.78, 2.35, 1.45, 0.09, true) } };
  },
  termo(g, color) {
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
    return { medida: [4.2, 6.8, 0.14], zonas: { adelante: zonaCurva(1.15, 1.15, 1.05, 4.35, 1.5, 0), atras: zonaCurva(1.15, 1.15, 1.05, 4.35, 1.5, Math.PI) } };
  },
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
    return { medida: [3.4, 4.15, 0.2], zonas: { adelante: zonaCurva(1.31, 1.09, 0.75, 3.2, 1.5, 0), atras: zonaCurva(1.31, 1.09, 0.75, 3.2, 1.5, Math.PI) } };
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
    eje.add(malla(placa, acero(color.hex)));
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
    return { medida: [4.7, 1.7, 0.3], zonas: { adelante, atras: { geometria: geo, proporcion: (arco * 0.9 * R) / 0.48 } } };
  },
  tabla(g, color) {
    const madera = new THREE.MeshStandardMaterial({ map: vetas(color.hex), roughness: 0.72 });
    madera.map!.repeat.set(0.28, 0.17);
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
    return { medida: [4.2, 5.9, 0.1], zonas: { adelante: zonaPlana(2.8, 3.3, 2.1, 0.155, false), atras: zonaPlana(2.8, 3.3, 2.1, 0.155, true) } };
  },
  bombilla(g, color) {
    const metal = acero(color.hex, true);
    // Pico chato, cuerpo y coco. Se muestra parada y de cerca.
    g.add(malla(torno([[0, 0], [0.26, 0.02], [0.44, 0.25], [0.46, 0.6], [0.36, 0.98], [0.2, 1.2], [0.17, 1.3], [0, 1.3]], 0.12), pulido()));
    g.add(malla(torno([[0, 1.2], [0.2, 1.2], [0.2, 1.75], [0, 1.75]], 0.03), metal));
    g.add(malla(torno([[0, 4.62], [0.2, 4.62], [0.2, 5.1], [0, 5.1]], 0.03), metal));
    // Tramo plano del medio: ahí se graba.
    g.add(malla(chapa(rectangulo(0.74, 3.3, 0.36, 3.18), 0.42, 0.12), metal));
    for (const y of [1.36, 5.0]) g.add(malla(torno([[0.15, y - 0.09], [0.25, y - 0.05], [0.25, y + 0.05], [0.15, y + 0.09]], 0.04), pulido("#c79a55")));
    const pico = torno([[0, 5.05], [0.19, 5.05], [0.15, 5.6], [0.17, 6.25], [0.1, 6.3], [0, 6.3]], 0.05);
    const pos = pico.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const t = Math.max(0, (pos.getY(i) - 5.3) / 1);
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
    return { medida: [2, 6.3, 0.08], zonas: { adelante: { ...zonaPlana(0.66, 2.9, 3.18, 0.215, false), vertical: true }, atras: { ...zonaPlana(0.66, 2.9, 3.18, 0.215, true), vertical: true } } };
  },
};

/** Pone una pieza en la escena. Devuelve cómo actualizarle el grabado. */
export function ponerPieza(e: Escena, pieza: PiezaGrabable, color: ColorPieza) {
  vaciar(e.grupo);
  const armada = PIEZAS[pieza.id](e.grupo, color);
  const tipo: Quemado = pieza.id === "tabla" ? "madera" : color.metal && color.id !== "negro" ? "acero" : "pintado";
  const tinta = TINTAS[tipo];
  const clara = tipo === "pintado" && new THREE.Color(color.hex).getHSL({ h: 0, s: 0, l: 0 }).l > 0.4;
  const calcos = (["adelante", "atras"] as const).map((lado) => {
    const m = new THREE.Mesh(
      armada.zonas[lado].geometria,
      new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: tinta.rugoso, metalness: tinta.metal, color: clara ? "#8d877f" : "#ffffff" }),
    );
    m.receiveShadow = true;
    m.visible = false;
    e.grupo.add(m);
    return m;
  });
  e.encuadrar(...armada.medida);
  return (caras: { adelante: Cara; atras: Cara }, fuente: { familia: string; peso: number }, tamano: number) => {
    (["adelante", "atras"] as const).forEach((lado, i) => {
      const mat = calcos[i].material;
      mat.map?.dispose();
      mat.map = null;
      const cara = caras[lado];
      calcos[i].visible = !!(cara.texto.trim() || cara.imagen);
      if (calcos[i].visible) mat.map = texturaCara(armada.zonas[lado], cara, tipo, fuente, tamano);
      mat.needsUpdate = true;
    });
    e.pedir();
  };
}
