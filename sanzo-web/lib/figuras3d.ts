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

const piezas: Record<string, Promise<THREE.BufferGeometry>> = {};

/** Baja una parte de public/3d/figura/ (formato en scripts/figuras3d.py). */
function traerPieza(nombre: string) {
  piezas[nombre] ??= fetch(`/3d/figura/${nombre}.bin.gz`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(nombre))))
    .then(async (buf) => {
      // Si el servidor ya lo descomprimió (Content-Encoding), llega listo: un gzip empieza con 1f 8b.
      const [a, b] = new Uint8Array(buf, 0, 2);
      if (a !== 0x1f || b !== 0x8b) return buf;
      if ("DecompressionStream" in window) return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
      // Celulares viejos: se descomprime a mano.
      const { gunzipSync } = await import("three/examples/jsm/libs/fflate.module.js");
      return new Uint8Array(gunzipSync(new Uint8Array(buf))).buffer;
    })
    .then((buf) => {
      const cab = new DataView(buf);
      const v = cab.getUint32(0, true);
      const i = cab.getUint32(4, true);
      const [x, y, z, escala] = [8, 12, 16, 20].map((o) => cab.getFloat32(o, true));
      const crudo = new Uint16Array(buf, 24, v * 4);
      const pos = new Float32Array(v * 3);
      const luz = new Float32Array(v);
      for (let k = 0; k < v; k++) {
        pos[k * 3] = crudo[k * 4] * escala + x;
        pos[k * 3 + 1] = crudo[k * 4 + 1] * escala + y;
        pos[k * 3 + 2] = crudo[k * 4 + 2] * escala + z;
        luz[k] = crudo[k * 4 + 3] / 65535;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const nor = new THREE.InterleavedBuffer(new Int8Array(buf, 24 + v * 8, v * 4), 4);
      g.setAttribute("normal", new THREE.InterleavedBufferAttribute(nor, 3, 0, true));
      g.setAttribute("segundo", new THREE.InterleavedBufferAttribute(nor, 1, 3, true));
      g.setAttribute("luz", new THREE.BufferAttribute(luz, 1));
      const Tipo = v < 65536 ? Uint16Array : Uint32Array;
      g.setIndex(new THREE.BufferAttribute(new Tipo(buf, 24 + v * 12, i), 1));
      return g;
    });
  piezas[nombre].catch(() => delete piezas[nombre]);
  return piezas[nombre];
}

const letras: Record<string, Promise<Font>> = {};
const traerLetra = (id: string) => (letras[id] ??= new FontLoader().loadAsync(`/3d/letra-${id}.json`));

/**
 * Plástico PLA mate con las capas de la impresora. `segundo` = el otro color de la pieza (pecho, hocico): la malla dice dónde va.
 * En las partes de la figura, los rincones (entre mechones, debajo de los brazos) vienen oscurecidos en la malla (`luz`).
 */
function pla(hex: string, { capas = 26, segundo, figura = false }: { capas?: number; segundo?: string; figura?: boolean } = {}, simple = false) {
  // La luz cálida del living satura los colores: se los baja un poco para que se vean como el rollo.
  const tono = (h: string) => {
    const c = new THREE.Color(h);
    const gris = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    return c.lerp(new THREE.Color(gris, gris, gris), 0.24);
  };
  // `simple`: en celulares, un material que cuesta menos dibujar.
  const m = simple
    ? new THREE.MeshStandardMaterial({ color: tono(hex), roughness: 0.68 })
    : new THREE.MeshPhysicalMaterial({ color: tono(hex), roughness: 0.62, specularIntensity: 0.55, sheen: 0.12, sheenRoughness: 0.6, sheenColor: new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), 0.4) });
  m.onBeforeCompile = (s) => {
    s.uniforms.otro = { value: tono(segundo ?? hex) };
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\nvarying float vCapa;${figura ? "\nattribute float luz;\nattribute float segundo;\nvarying float vLuz;\nvarying float vSegundo;" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>\nvCapa = (modelMatrix * vec4(position, 1.0)).y;${figura ? "\nvLuz = luz;\nvSegundo = segundo;" : ""}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying float vCapa;\nuniform vec3 otro;${figura ? "\nvarying float vLuz;\nvarying float vSegundo;" : ""}`)
      .replace(
        "#include <color_fragment>",
        figura
          ? `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, otro, smoothstep(0.42, 0.58, vSegundo));
        // Cerca de los rincones, la luz que rebota toma el color del plástico.
        diffuseColor.rgb *= mix(vec3(0.24) + diffuseColor.rgb * 0.4, vec3(1.0), smoothstep(0.1, 0.95, vLuz));`
          : "#include <color_fragment>",
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        float paso = fwidth(vCapa) * ${capas.toFixed(1)};
        normal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * sin(vCapa * ${(capas * Math.PI * 2).toFixed(2)}) * 0.1 * (1.0 - smoothstep(0.15, 0.5, paso)));`,
      );
  };
  m.customProgramCacheKey = () => `pla${capas}${figura}${simple}`;
  return m;
}

function malla(g: THREE.BufferGeometry, m: THREE.Material, compartida = false) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = x.receiveShadow = true;
  x.userData.compartida = compartida;
  return x;
}

const oscuro = (brillo: number) => new THREE.MeshStandardMaterial({ color: "#171413", roughness: brillo });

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

const ALTO_BASE = 0.6;

export async function ponerFigura(e: Escena, f: Figura, sigue: () => boolean) {
  const c = f.colores;
  const simple = e.nivel !== "alto";
  const carpeta = simple ? "liviana/" : "";
  const estilo = perros.find((x) => x.id === f.perro) ?? perros[0];
  const figura = (hex: string, segundo?: string) => () => pla(hex, { figura: true, segundo }, simple);
  const dePerro: [string, () => THREE.Material][] = [
    [`perro-${estilo.id}`, figura(c.pelo, c.detalle)],
    [`oreja-${f.oreja}`, figura(c.pelo)],
    [`nariz-${estilo.hocico}`, () => oscuro(0.3)],
  ];
  if (f.accesorio !== "nada") dePerro.push([f.accesorio, figura(c.accesorio)]);
  if (f.accesorio === "collar") dePerro.push(["chapita", figura("#c4c3be")]);
  const dePersona: [string, () => THREE.Material][] = [];
  if (f.quienes === "los-dos") {
    dePersona.push(["piel", figura(c.piel)], ["remera", figura(c.remera)], ["pantalon", figura(c.pantalon)], ["zapatillas", figura(c.zapatillas)], ["ojos", () => oscuro(0.45)]);
    dePersona.push(["cejas", figura(f.peinado === "nada" && !f.barba ? "#5b3a27" : c.cabello)]);
    if (f.peinado !== "nada") dePersona.push([`pelo-${f.peinado}`, figura(c.cabello)]);
    if (f.barba) dePersona.push(["barba", figura(c.cabello)]);
  }
  const [fuente, geoPerro, geoPersona] = await Promise.all([traerLetra("redonda"), Promise.all(dePerro.map(([n]) => traerPieza(carpeta + n))), Promise.all(dePersona.map(([n]) => traerPieza(carpeta + n)))]);
  if (!sigue()) return;
  vaciar(e.grupo);
  const armar = (partes: typeof dePerro, geos: THREE.BufferGeometry[]) => {
    const g = new THREE.Group();
    partes.forEach(([, material], i) => g.add(malla(geos[i], material(), true)));
    e.grupo.add(g);
    return g;
  };
  const perro = armar(dePerro, geoPerro);
  const radio = f.quienes === "perro" ? 2.2 : 3.2;
  if (f.quienes === "perro") {
    perro.position.set(0, ALTO_BASE, 0.1);
  } else {
    armar(dePersona, geoPersona).position.set(-1.05, ALTO_BASE, -0.25);
    perro.scale.setScalar(0.8);
    perro.position.set(1.72, ALTO_BASE, 0.75);
    perro.rotation.y = -0.12;
  }

  // Base redonda, con el nombre en relieve siguiendo el borde.
  const perfil = [[0, 0], [radio - 0.08, 0], [radio, 0.08], [radio, 0.5], [radio - 0.1, ALTO_BASE], [0, ALTO_BASE]].map(([x, y]) => new THREE.Vector2(x, y));
  const base = new THREE.LatheGeometry(perfil, 128);
  e.grupo.add(malla(toCreasedNormals(base, 0.4), pla(c.base, {}, simple)));
  if (f.nombre.trim()) {
    const g = texto(fuente, f.nombre.trim(), 0.38, 0.06, radio * 1.75, 0.012);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const a = pos.getX(i) / radio;
      const r = radio - 0.02 + pos.getZ(i);
      pos.setXYZ(i, Math.sin(a) * r, pos.getY(i) + 0.11, Math.cos(a) * r);
    }
    g.computeVertexNormals();
    e.grupo.add(malla(g, pla(c.letras, {}, simple)));
  }
  e.encuadrar(radio * 2, f.quienes === "perro" ? 5.5 : f.peinado === "rodete" ? 8.4 : 7.6, 0.17);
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
  e.grupo.add(malla(g, pla(c.colorLetras, { capas: 20 })));
  const s = new THREE.ExtrudeGeometry(redondeada(ancho + 0.9, 1.9, 0.5), { depth: y0 - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 24 });
  s.rotateX(-Math.PI / 2);
  s.translate(0, 0.06, 0);
  e.grupo.add(malla(s, pla(c.colorBase, { capas: 20 })));
  e.encuadrar(ancho + 1.2, 5.6, 0.22);
}
