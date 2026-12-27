import { formatearPrecio } from "@/lib/formato";
import { piezasGrabables } from "./grabados";
import { combos, individuales, kit, preguntas } from "./products";

// -----------------------------------------------------------------------------
// Buscador (Santi, 2026-12-23). Los productos y las piezas para grabar salen solos de sus datos; acá van las otras palabras
// con las que la gente los busca. Ignora mayúsculas y acentos, y perdona una letra mal escrita.
// -----------------------------------------------------------------------------

export const buscador = {
  placeholder: "¿Qué estás buscando?",
  populares: "Probá con",
  borrar: "Borrar",
  preguntas: "Preguntas",
  nada: "No encontramos nada con",
  ayuda: "Probá con otra palabra o escribinos y te ayudamos.",
  whatsapp: "Preguntar por WhatsApp",
};

/** Con qué otras palabras se busca cada cosa. */
const PALABRAS: Record<string, string> = {
  "kit-completo": "set conjunto completo paseo perro regalo todo personalizado parche",
  arnes: "pechera pretal arnes perro paseo personalizado parche",
  correa: "cuerda tira paseo perro personalizada parche",
  collar: "cuello perro gato personalizado parche",
  mono: "mono monito corbatin perro gato",
  bandana: "panuelo pañoleta perro gato",
  "poo-bag": "bolsitas porta bolsas caca popo rollito",
  gorra: "sombrero visera gorro",
  piluso: "sombrero gorro sol",
  chapita: "medalla medallita placa identificacion nombre telefono huesito corazon circular perro gato grabada personalizada combo manada 3x2 collar",
  mate: "calabaza yerba imperial camionero torpedo virola aro regalo papa abuelo grabado personalizado nombre",
  "mate-metal": "acero termico camionero yerba regalo papa abuelo grabado personalizado nombre",
  "mate-bombilla": "combo set matero yerba imperial camionero torpedo regalo papa abuelo grabado personalizado nombre",
  termo: "mate bombilla agua cafe botella regalo grabado personalizado nombre edicion ediciones diseño dibujo carreras autos moto musica rock tango futbol argentina mascotas perro gato montaña signo zodiaco flores espacio frases familia cine juegos",
  vaso: "termico cafe taza regalo grabado personalizado nombre",
  tabla: "madera asado picada cocina regalo papa grabado personalizado",
  cuchillo: "asado parrilla cocina regalo papa grabado personalizado",
  bombilla: "mate yerba regalo grabado personalizado nombre",
  pulsera: "joya brazalete regalo grabado personalizado nombre fecha",
};
const POPULARES = ["chapita", "kit-completo", "arnes", "mate"];
/** Las páginas que no son un producto. */
const PAGINAS = [
  { nombre: "Encontrá su talle", link: "/mascotas#talles", palabras: "talle talles medida medidas tamano tabla de talles guia" },
  { nombre: "Promos y combos", link: "/promos", palabras: "promo promos promocion oferta ofertas descuento descuentos combo combos" },
  { nombre: "Cambios y arrepentimiento", link: "/arrepentimiento", palabras: "devolver devolucion devoluciones cambio cambios cambiar arrepentimiento cancelar anular reembolso" },
  { nombre: "Quiénes somos", link: "/nosotros", palabras: "nosotros quienes somos historia sanzo local" },
].map((p) => ({ ...p, palabras: p.palabras.split(" ") }));

export interface Hallazgo {
  id: string;
  nombre: string;
  detalle: string;
  foto: string;
  link: string;
}

export const limpio = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ");

const todo: (Hallazgo & { titulo: string[]; palabras: string[] })[] = [
  ...piezasGrabables.map((p) => ({ id: p.id as string, nombre: p.nombre, detalle: p.precio === null ? "Grabado a pedido" : `Con tu grabado · ${formatearPrecio(p.precio)}`, foto: p.foto, link: `/grabados?pieza=${p.id}`, mas: p.detalle })),
  ...[kit, ...individuales, ...combos].map((p) => ({
    id: p.id,
    nombre: p.nombre,
    detalle: p.precio === null ? "" : formatearPrecio(p.precio),
    foto: p.imagenes[0],
    link: p.tipo === "kit" ? "/mascotas#kit" : p.chapitas ? "/grabados?pieza=chapita&cuantas=3" : p.tipo === "combo" ? `/mascotas?combo=${p.id}#combos` : `/mascotas#ver-${p.id}`,
    mas: `${p.descripcion ?? ""} ${p.incluye.join(" ")} ${p.tipo === "combo" ? "combo promo" : ""}`,
  })),
].map(({ mas, ...h }) => ({ ...h, titulo: limpio(h.nombre).split(/ +/), palabras: limpio(`${PALABRAS[h.id] ?? ""} ${mas}`).split(/ +/).filter(Boolean) }));

export const populares: Hallazgo[] = POPULARES.flatMap((id) => todo.find((h) => h.id === id) ?? []);

/** ¿Se diferencian en una sola letra (de más, de menos o cambiada) o en dos vecinas cruzadas? */
function casi(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  if (x.length === y.length && x.length > 1 && x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2)) return true;
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}
/** Qué tan bien va una palabra escrita con una lista: 0 = nada. */
const puntos = (q: string, lista: string[]) => (lista.includes(q) ? 3 : lista.some((p) => p.startsWith(q)) ? 2 : q.length > 4 && lista.some((p) => casi(q, p) || casi(q, p.slice(0, q.length))) ? 1 : 0);
const VACIAS = new Set(["de", "para", "con", "el", "la", "los", "las", "un", "una", "mi", "y", "en", "del", "que", "a"]);
const palabrasDe = (texto: string) => limpio(texto).split(/ +/).filter((p) => p && !VACIAS.has(p)).map((p) => (p.length > 4 ? p.replace(/s$/, "") : p));

export function buscar(texto: string): Hallazgo[] {
  const q = palabrasDe(texto);
  if (!q.length) return [];
  return todo
    .map((h) => {
      const p = q.map((x) => Math.max(puntos(x, h.titulo) * 10, puntos(x, h.palabras)));
      return { h, total: p.includes(0) ? 0 : p.reduce((a, b) => a + b, 0) };
    })
    .filter((x) => x.total)
    .sort((a, b) => b.total - a.total)
    .map((x) => x.h)
    .slice(0, 8);
}

export function buscarPaginas(texto: string) {
  const q = palabrasDe(texto).filter((x) => x.length > 3);
  if (!q.length) return [];
  return PAGINAS.filter((p) => q.some((x) => puntos(x, p.palabras) > 0)).slice(0, 2);
}

export function buscarPreguntas(texto: string) {
  const q = palabrasDe(texto).filter((x) => x.length > 3);
  if (!q.length) return [];
  const esta = (t: string) => q.every((x) => puntos(x, limpio(t).split(/ +/)) > 1);
  // Primero las que lo dicen en la pregunta.
  return preguntas
    .filter((p) => esta(`${p.pregunta} ${p.respuesta}`))
    .sort((a, b) => Number(esta(b.pregunta)) - Number(esta(a.pregunta)))
    .slice(0, 2);
}
