import { llegada } from "@/data/envios";

// Fechas en UTC a propósito: solo importa el día, y así no se corre por el huso horario.
const dia = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);

const esHabil = (d: Date) => d.getUTCDay() !== 0 && d.getUTCDay() !== 6 && !llegada.feriados.includes(iso(d));

function sumarHabiles(desde: Date, cantidad: number) {
  const d = new Date(desde);
  for (let faltan = cantidad; faltan > 0; ) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (esHabil(d)) faltan--;
  }
  return d;
}

/** Entre qué días le llega si compra ahora (hora de Buenos Aires). */
export function cuandoLlega(ahora = new Date()) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(ahora);
  const { despachamosDesde, preparacion, correo } = llegada;
  // Si están de viaje, el primer día que despachan ya cuenta como el de la salida.
  const sale = despachamosDesde > hoy ? sumarHabiles(new Date(dia(despachamosDesde).getTime() - 86_400_000), 1) : sumarHabiles(dia(hoy), preparacion);
  return { desde: sumarHabiles(sale, correo.min), hasta: sumarHabiles(sale, correo.max), sale };
}

/** "lunes 18 de enero" */
export function textoDia(d: Date) {
  return new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(d).replace(",", "");
}
