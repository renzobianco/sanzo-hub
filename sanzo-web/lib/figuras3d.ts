import * as THREE from "three";
import { FontLoader, type Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { vaciar, type Escena } from "./escena3d";
import { perros, type Oreja } from "@/data/tresd";

/** Todo lo que se elige de una figura. Los colores son hex. */
export interface Figura {
  quienes: "los-dos" | "perro";
  perro: string;
  oreja: Oreja;
  accesorio: "bandana" | "collar" | "mono" | "nada";
  peinado: "corto" | "rulos" | "largo" | "rodete" | "nada";
  barba: boolean;
  nombre: string;
  colores: Record<ParteColor, string>;
}
export type ParteColor = "pelo" | "detalle" | "accesorio" | "piel" | "cabello" | "remera" | "pantalon" | "zapatillas" | "base" | "letras";

type Piezas = Record<string, THREE.BufferGeometry>;
let piezas: Promise<Piezas> | null = null;

/** Lee public/3d/figuras.bin (formato en scripts/figuras3d.py). */
function traerPiezas() {
  piezas ??= fetch("/3d/figuras.bin")
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("figuras"))))
    .then((buf) => {
      const largo = new DataView(buf).getUint32(0, true);
      const info: Record<string, { desde: number; v: number; i: number; min: number[]; escala: number }> = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, largo)));
      const res: Piezas = {};
      for (const [nombre, p] of Object.entries(info)) {
        let o = 4 + largo + p.desde;
        const crudo = new Uint16Array(buf, o, p.v * 3);
        const pos = new Float32Array(p.v * 3);
        for (let k = 0; k < pos.length; k++) pos[k] = crudo[k] * p.escala + p.min[k % 3];
        o += Math.ceil((p.v * 6) / 4) * 4;
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        g.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(buf, o, p.v * 4), 4), 3, 0, true));
        g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, o + p.v * 4, p.i), 1));
        res[nombre] = g;
      }
      return res;
    });
  piezas.catch(() => (piezas = null));
  return piezas;
}

const letras: Record<string, Promise<Font>> = {};
const traerLetra = (id: string) => (letras[id] ??= new FontLoader().loadAsync(`/3d/letra-${id}.json`));

/** Plástico PLA mate, con las capas de la impresora apenas marcadas. */
function pla(hex: string, capas = 26) {
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.82 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vCapa;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvCapa = (modelMatrix * vec4(position, 1.0)).y;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vCapa;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        float paso = fwidth(vCapa) * ${capas.toFixed(1)};
        normal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * sin(vCapa * ${(capas * Math.PI * 2).toFixed(2)}) * 0.09 * (1.0 - smoothstep(0.15, 0.5, paso)));`,
      );
  };
  m.customProgramCacheKey = () => `pla${capas}`;
  return m;
}

function malla(g: THREE.BufferGeometry, m: THREE.Material, compartida = false) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = x.receiveShadow = true;
  x.userData.compartida = compartida;
  return x;
}

const oscuro = () => new THREE.MeshStandardMaterial({ color: "#191615", roughness: 0.32 });
const blanco = () => new THREE.MeshStandardMaterial({ color: "#f6f1e8", roughness: 0.5 });

/** Texto con volumen, centrado en x, apoyado en y = 0 y de ancho máximo `ancho`. */
function texto(fuente: Font, t: string, alto: number, fondo: number, ancho: number, bisel = 0.03) {
  const g = new TextGeometry(t, { font: fuente, size: alto, depth: fondo, curveSegments: 10, bevelEnabled: true, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 4 });
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const k = Math.min(1, ancho / (b.max.x - b.min.x));
  g.translate(-(b.min.x + b.max.x) / 2, 0, 0);
  g.scale(k, k, 1);
  g.computeBoundingBox();
  return g;
}

function redondeada(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2, false);
  s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI, false);
  s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  s.absarc(w / 2 - r, -h / 2 + r, r, Math.PI * 1.5, Math.PI * 2, false);
  return s;
}

const ALTO_BASE = 0.75;

export async function ponerFigura(e: Escena, f: Figura, sigue: () => boolean) {
  const [p, fuente] = await Promise.all([traerPiezas(), traerLetra("redonda")]);
  if (!sigue()) return;
  vaciar(e.grupo);
  const c = f.colores;
  const estilo = perros.find((x) => x.id === f.perro) ?? perros[0];
  const poner = (donde: THREE.Group, nombre: string, m: THREE.Material) => donde.add(malla(p[nombre], m, true));

  const perro = new THREE.Group();
  poner(perro, estilo.cuerpo, pla(c.pelo));
  poner(perro, `oreja-${f.oreja}`, pla(c.pelo));
  poner(perro, "pecho", pla(c.detalle));
  poner(perro, estilo.hocico === "largo" ? "hocico-largo" : "hocico", pla(c.detalle));
  poner(perro, estilo.hocico === "largo" ? "nariz-larga" : "nariz", oscuro());
  poner(perro, "brillo-perro", blanco());
  if (estilo.cejas) poner(perro, "cejas-perro", pla(c.detalle));
  if (f.accesorio !== "nada") poner(perro, f.accesorio, pla(c.accesorio));
  if (f.accesorio === "collar") poner(perro, "chapita", pla("#c4c3be"));

  const radio = f.quienes === "perro" ? 2.75 : 4.35;
  if (f.quienes === "perro") {
    perro.position.set(0, ALTO_BASE, 0.15);
  } else {
    const yo = new THREE.Group();
    poner(yo, "piel", pla(c.piel));
    poner(yo, "remera", pla(c.remera));
    poner(yo, "pantalon", pla(c.pantalon));
    poner(yo, "zapatillas", pla(c.zapatillas));
    poner(yo, "cara", oscuro());
    poner(yo, "brillo", blanco());
    poner(yo, "cejas", pla(f.peinado === "nada" ? "#5b3a27" : c.cabello));
    if (f.peinado !== "nada") poner(yo, `pelo-${f.peinado}`, pla(c.cabello));
    if (f.barba) poner(yo, "barba", pla(c.cabello));
    yo.position.set(-1.25, ALTO_BASE, -0.35);
    yo.rotation.y = 0.1;
    perro.scale.setScalar(0.78);
    perro.position.set(2.2, ALTO_BASE, 0.35);
    perro.rotation.y = -0.16;
    e.grupo.add(yo);
  }
  e.grupo.add(perro);

  // Base redonda, con el nombre en relieve siguiendo el borde.
  const perfil = [[0, 0], [radio - 0.08, 0], [radio, 0.08], [radio, 0.62], [radio - 0.13, ALTO_BASE], [0, ALTO_BASE]].map(([x, y]) => new THREE.Vector2(x, y));
  const base = new THREE.LatheGeometry(perfil, 128);
  e.grupo.add(malla(toCreasedNormals(base, 0.4), pla(c.base)));
  if (f.nombre.trim()) {
    const g = texto(fuente, f.nombre.trim(), 0.5, 0.07, radio * 1.75, 0.012);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i) / radio;
      const r = radio - 0.02 + pos.getZ(i);
      pos.setXYZ(i, Math.sin(a) * r, pos.getY(i) + 0.12, Math.cos(a) * r);
    }
    g.computeVertexNormals();
    e.grupo.add(malla(g, pla(c.letras)));
  }
  e.encuadrar(radio * 2, f.quienes === "perro" ? 6.8 : f.peinado === "rodete" ? 8.9 : 8, 0.2);
}

export interface Cartel {
  nombre: string;
  letra: string;
  colorLetras: string;
  colorBase: string;
}

/** Nombre parado sobre una base, con las letras de otro color. */
export async function ponerCartel(e: Escena, c: Cartel, sigue: () => boolean) {
  const fuente = await traerLetra(c.letra);
  if (!sigue()) return;
  vaciar(e.grupo);
  const g = texto(fuente, c.nombre.trim() || "Sanzo", 2.2, 0.75, 9.5, 0.07);
  const b = g.boundingBox!;
  const ancho = Math.max(3, b.max.x - b.min.x);
  const y0 = 0.42;
  g.translate(0, y0 - b.min.y * 1 - 0.09, -0.375);
  e.grupo.add(malla(g, pla(c.colorLetras, 20)));
  const s = new THREE.ExtrudeGeometry(redondeada(ancho + 0.9, 1.9, 0.5), { depth: y0 - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 24 });
  s.rotateX(-Math.PI / 2);
  s.translate(0, 0.06, 0);
  e.grupo.add(malla(s, pla(c.colorBase, 20)));
  e.encuadrar(ancho + 1.2, Math.max(2.4, y0 + b.max.y - b.min.y), 0.24);
}
