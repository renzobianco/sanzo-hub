// Arma public/sucursales/<provincia>.json a partir del listado crudo de la web del Correo.
//
// Cómo sacar el crudo (no hay API pública con coordenadas): en https://www.correoargentino.com.ar/formularios/sucursales,
// por cada provincia pedir `action=localidadesconsucursales` y por cada localidad `action=sucursales` a
// /sites/all/modules/custom/ca_forms/api/wsFacade.php (POST), y leer de cada bloque el nombre, la dirección, la
// localidad, el horario y las coordenadas de `L.marker([lat, lng])`. Queda un array de
// [letraProvincia, esSucursal(1|0), nombre, direccion, localidad, cp, horario, lat, lng].
//
// Uso: node scripts/sucursales-correo.mjs crudo.json
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const PROV = {
  C: "Ciudad Autónoma de Buenos Aires", B: "Buenos Aires", K: "Catamarca", H: "Chaco", U: "Chubut", X: "Córdoba",
  W: "Corrientes", E: "Entre Ríos", P: "Formosa", Y: "Jujuy", L: "La Pampa", F: "La Rioja", M: "Mendoza",
  N: "Misiones", Q: "Neuquén", R: "Río Negro", A: "Salta", J: "San Juan", D: "San Luis", Z: "Santa Cruz",
  S: "Santa Fe", G: "Santiago del Estero", V: "Tierra del Fuego", T: "Tucumán",
};
const slug = (p) => p.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");

const crudo = JSON.parse(readFileSync(process.argv[2], "utf8"));
const porProv = {};
for (const [p, of, n, d, l, cp, h, lat, lng] of crudo) {
  if (!PROV[p] || !isFinite(lat) || !isFinite(lng) || lat === 0) continue;
  (porProv[p] ||= []).push([n.trim(), d.trim(), l.trim(), (cp || "").trim(), (h || "").replace(/\s+/g, " ").trim(), lat, lng, of ? 1 : 0]);
}
mkdirSync("public/sucursales", { recursive: true });
let total = 0;
for (const [p, filas] of Object.entries(porProv)) {
  filas.sort((a, b) => a[0].localeCompare(b[0]));
  writeFileSync(`public/sucursales/${slug(PROV[p])}.json`, JSON.stringify(filas));
  total += filas.length;
  console.log(PROV[p], filas.length);
}
console.log("Total", total);
