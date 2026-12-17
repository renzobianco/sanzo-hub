import { PROVINCIAS, retiro, type Entrega, type TipoEntrega } from "@/data/envios";

export type { Entrega, TipoEntrega };

export interface DatosCheckout {
  nombre: string;
  dni: string;
  email: string;
  celular: string;
  entrega: Entrega;
  /** Retiro en persona: id del punto (`retiro.puntos`). */
  puntoRetiro: string;
  calle: string;
  altura: string;
  pisoDepto: string;
  referencia: string;
  /** Envío a sucursal: la que eligió en el mapa (nombre como figura en el Correo / Fácil Uno, ej. "RECOLETA SOBRERUEDAS"). */
  sucursalNombre: string;
  /** Dirección legible de esa sucursal ("Billinghurst 2277, Ciudad Autonoma Buenos Aires"). */
  sucursalDireccion: string;
  provincia: string;
  localidad: string;
  codigoPostal: string;
  notas: string;
  /** "¿Cómo nos conociste?" (valor de `comoNosConociste.opciones`, o vacío). */
  comoNosConociste: string;
}

export const datosVacios: DatosCheckout = {
  nombre: "",
  dni: "",
  email: "",
  celular: "",
  entrega: "domicilio",
  puntoRetiro: "",
  calle: "",
  altura: "",
  pisoDepto: "",
  referencia: "",
  sucursalNombre: "",
  sucursalDireccion: "",
  provincia: "",
  localidad: "",
  codigoPostal: "",
  notas: "",
  comoNosConociste: "",
};

export type ErroresCheckout = Partial<Record<keyof DatosCheckout, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// CP viejo (4 dígitos) o CPA (letra + 4 dígitos + 3 letras), ej. C1425ABC.
const CP = /^(\d{4}|[A-Za-z]\d{4}[A-Za-z]{3})$/;

export function validarCheckout(d: DatosCheckout): ErroresCheckout {
  const e: ErroresCheckout = {};
  const nombre = d.nombre.trim();
  if (!nombre) e.nombre = "Contanos tu nombre y apellido.";
  else if (nombre.split(/\s+/).length < 2) e.nombre = "Poné nombre y apellido.";

  const dni = d.dni.replace(/\./g, "").trim();
  if (!dni) e.dni = "Ingresá tu DNI.";
  else if (!/^\d{7,8}$/.test(dni)) e.dni = "El DNI tiene que tener 7 u 8 números, sin puntos.";

  if (!d.email.trim()) e.email = "Ingresá tu email.";
  else if (!EMAIL.test(d.email.trim())) e.email = "Revisá el email, parece que falta algo.";

  const cel = d.celular.replace(/\D/g, "");
  if (!cel) e.celular = "Ingresá tu celular.";
  else if (cel.length < 8 || cel.length > 13) e.celular = "Revisá el celular (con código de área, ej. 11 2345 6789).";

  // Sucursal también: el Correo pide la dirección del destinatario para hacer el rótulo.
  if (d.entrega !== "retiro") {
    if (!d.calle.trim()) e.calle = "Ingresá la calle.";
    if (!d.altura.trim()) e.altura = "Ingresá la altura.";
    else if (!/^\d{1,6}$/.test(d.altura.trim())) e.altura = "La altura tiene que ser un número.";
  }

  // Si lo retira en persona no hace falta su dirección: solo dónde lo retira.
  if (d.entrega === "retiro") {
    if (!retiro.activo || !retiro.puntos.some((p) => p.id === d.puntoRetiro)) e.puntoRetiro = "Elegí dónde lo retirás.";
    return e;
  }

  if (!d.provincia) e.provincia = "Elegí tu provincia.";
  else if (!(PROVINCIAS as readonly string[]).includes(d.provincia)) e.provincia = "Elegí una provincia de la lista.";

  if (!d.localidad.trim()) e.localidad = "Ingresá tu localidad.";

  if (d.entrega === "sucursal" && !d.sucursalNombre.trim()) e.sucursalNombre = "Elegí en el mapa la sucursal donde lo retirás.";

  const cp = d.codigoPostal.trim();
  if (!cp) e.codigoPostal = "Ingresá el código postal.";
  else if (!CP.test(cp)) e.codigoPostal = "Usá 4 números (ej. 1425) o el formato CPA (ej. C1425ABC).";

  return e;
}
