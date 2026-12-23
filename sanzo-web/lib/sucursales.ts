/**
 * Sucursales y puntos de retiro de Correo Argentino (los mismos que lista Fácil Uno al despachar).
 * Salen de la web del Correo (correoargentino.com.ar/formularios/sucursales) y se guardan por provincia
 * en public/sucursales/<slug>.json para no depender de nadie mientras el cliente compra.
 * Para actualizarlas: herramientas/sucursales-correo.md.
 */

/** [nombre, dirección, localidad, cp, horario, lat, lng, esSucursal (1) o punto/unidad postal (0)] */
type Fila = [string, string, string, string, string, number, number, 0 | 1];

export interface Sucursal {
  nombre: string;
  direccion: string;
  localidad: string;
  cp: string;
  horario: string;
  lat: number;
  lng: number;
  /** Sucursal grande del Correo (no un kiosco o comercio adherido). */
  oficial: boolean;
}

export interface ConDistancia extends Sucursal {
  km: number;
}

export interface Punto {
  lat: number;
  lng: number;
}

export function slugProvincia(p: string) {
  return p
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "-")
    .replace(/^-|-$/g, "");
}

const cache = new Map<string, Promise<Sucursal[]>>();

export function cargarSucursales(provincia: string): Promise<Sucursal[]> {
  const slug = slugProvincia(provincia);
  if (!cache.has(slug)) {
    const p = fetch(`/sucursales/${slug}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((filas: Fila[]) =>
        filas.map(([nombre, direccion, localidad, cp, horario, lat, lng, of]) => ({ nombre, direccion, localidad, cp, horario, lat, lng, oficial: of === 1 })),
      )
      .catch(() => {
        cache.delete(slug);
        return [] as Sucursal[];
      });
    cache.set(slug, p);
  }
  return cache.get(slug)!;
}

export function distanciaKm(a: Punto, b: Punto) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function masCercanas(lista: Sucursal[], desde: Punto, n = 8): ConDistancia[] {
  return lista
    .map((s) => ({ ...s, km: distanciaKm(desde, s) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

/** "a 650 m" / "a 3,2 km" */
export function textoDistancia(km: number) {
  if (km < 1) return `a ${Math.max(100, Math.round((km * 1000) / 50) * 50)} m`;
  return `a ${km < 10 ? km.toFixed(1).replace(".", ",") : Math.round(km)} km`;
}

const sinTildes = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .trim();

/**
 * Centro aproximado sin internet: promedio de las sucursales con el mismo CP (4 números) o de la misma localidad.
 * Sirve si no se encuentra la dirección exacta.
 */
export function centroAproximado(lista: Sucursal[], cp: string, localidad: string): Punto | null {
  const num = (cp.match(/\d{4}/) || [""])[0];
  const loc = sinTildes(localidad);
  const prom = (xs: Sucursal[]) => (xs.length ? { lat: xs.reduce((a, s) => a + s.lat, 0) / xs.length, lng: xs.reduce((a, s) => a + s.lng, 0) / xs.length } : null);
  return (
    (num && prom(lista.filter((s) => (s.cp.match(/\d{4}/) || [""])[0] === num))) ||
    (loc && prom(lista.filter((s) => sinTildes(s.localidad) === loc))) ||
    null
  );
}

/**
 * Pueblo sin sucursal propia: el código postal más parecido de su provincia (los cercanos tienen números cercanos).
 * Sin esto, si tampoco aparecía la dirección, no veían ninguna sucursal y no podían terminar la compra.
 */
export function centroPorCpCercano(lista: Sucursal[], cp: string): Punto | null {
  const num = Number((cp.match(/\d{4}/) || [""])[0]);
  const lejos = (s: Sucursal) => Math.abs(Number((s.cp.match(/\d{4}/) || ["0"])[0]) - num);
  const cerca = [...lista].sort((a, b) => lejos(a) - lejos(b))[0];
  return cerca ? { lat: cerca.lat, lng: cerca.lng } : null;
}

/** Texto que llega al pedido y al hub: "RECOLETA SOBRERUEDAS · Billinghurst 2277, CABA". */
export function textoSucursal(s: Pick<Sucursal, "nombre" | "direccion" | "localidad">) {
  return `${s.nombre} · ${s.direccion}, ${s.localidad}`;
}

/** Dirección del Correo ("CALLE BILLINGHURST N° 2277") a algo legible ("Billinghurst 2277"). */
export function direccionLinda(d: string) {
  return d
    .replace(/^(CALLE|AVENIDA)\s+/i, (m) => (/AVENIDA/i.test(m) ? "Av. " : ""))
    .replace(/\s*N°\s*/i, " ")
    .toLowerCase()
    .replace(/(^|[\s.(/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
    .replace(/\bAv\b\.?/i, "Av.")
    .replace(/\s+/g, " ")
    .trim();
}

export function nombreLindo(n: string) {
  return n.toLowerCase().replace(/(^|[\s.(/-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
}
