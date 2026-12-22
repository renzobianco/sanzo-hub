// =============================================================================
// Zonas de envío. Precio en pesos o null → "A cotizar".
// =============================================================================

export const PROVINCIAS = [
  "Ciudad Autónoma de Buenos Aires",
  "Buenos Aires",
  "Catamarca",
  "Chaco",
  "Chubut",
  "Córdoba",
  "Corrientes",
  "Entre Ríos",
  "Formosa",
  "Jujuy",
  "La Pampa",
  "La Rioja",
  "Mendoza",
  "Misiones",
  "Neuquén",
  "Río Negro",
  "Salta",
  "San Juan",
  "San Luis",
  "Santa Cruz",
  "Santa Fe",
  "Santiago del Estero",
  "Tierra del Fuego",
  "Tucumán",
] as const;

export type Provincia = (typeof PROVINCIAS)[number];

export type TipoEntrega = "domicilio" | "sucursal";

/** Cómo lo recibe: por Correo (domicilio o sucursal) o lo retira gratis en persona. */
export type Entrega = TipoEntrega | "retiro";

export interface PuntoRetiro {
  id: string;
  direccion: string;
  /** false → no se ofrece en la web (los pedidos viejos que lo tienen se siguen leyendo bien). */
  activo?: boolean;
}

/** Todos los puntos, también los apagados: para leer pedidos viejos. Para prender o apagar uno, cambiar `activo`. */
const todosLosPuntos: PuntoRetiro[] = [
  { id: "scalabrini", direccion: "Av. Scalabrini Ortiz 2083, CABA" },
  // Apagado (Santino, 2026-12-14): ya no se retira en Moldes. Para volver a ofrecerlo, sacar `activo: false`.
  { id: "moldes", direccion: "Moldes 1375, CABA", activo: false },
];

/** Retiro gratis en persona, en lo de Renzo o lo de Santi (Renzo, 2026-11-05). El día se coordina por WhatsApp. */
export const retiro = {
  // Apagado el 2026-12-17: no se retira gratis en ningún punto. Para volver a ofrecerlo, poner `true`
  // (el checkout, el efectivo al retirar y los textos vuelven solos).
  activo: false as boolean,
  texto: "Retiro gratis en CABA",
  /** Bajada de la opción en el cotizador del carrito. */
  bajada: "En persona, coordinamos el día por WhatsApp",
  /** Solo los que se ofrecen hoy. */
  puntos: todosLosPuntos.filter((p) => p.activo !== false),
  horarios: "Miércoles, jueves y viernes de 11 a 16 h. Sábados de 12 a 15 h.",
  aviso: "Después de comprar coordinamos el día y la hora por WhatsApp.",
  /** Mensaje que se arma en /gracias ({numero} y {direccion}). */
  mensajeWhatsapp: "Hola sanzo! Hice el pedido {numero} y lo quiero retirar en {direccion}. ¿Qué día y horario puedo pasar?",
};

/** El punto de un pedido ya hecho, aunque hoy no se ofrezca (para los mails: no cambiarle la dirección). */
export function puntoGuardado(id?: string): PuntoRetiro {
  return todosLosPuntos.find((p) => p.id === id) ?? todosLosPuntos[0];
}

/** El punto elegido si se ofrece hoy; si no (vacío, desconocido o apagado), el primero que se ofrece. */
export function puntoRetiro(id?: string): PuntoRetiro {
  return retiro.puntos.find((p) => p.id === id) ?? retiro.puntos[0];
}

/** El id si es de un punto que se ofrece hoy; si no, undefined (p. ej. "moldes" guardado en el navegador). */
export function idRetiroVigente(id?: string): string | undefined {
  return retiro.activo && retiro.puntos.some((p) => p.id === id) ? id : undefined;
}

/**
 * De dónde salen las tarifas. Son valores de referencia cargados a mano: no hay cotización en vivo
 * (la integración con la API de Correo Argentino del Hub genera envíos, pero no cotiza).
 * Cuando cambien las tarifas de Fácil Uno, se actualizan los números de `zonas`.
 */
export const cotizacion = {
  /**
   * Franja de peso que se cobra hoy (kg). Todos los pedidos van a la tarifa de hasta 1 kg hasta que
   * se carguen los pesos reales de cada producto (Renzo, 2026-11-24). Ahí se usan los escalones de `porPeso`.
   */
  pesoKg: 1,
  /** Desde dónde despachamos. */
  cpOrigen: "1414",
  fuente: "Correo Argentino vía Fácil Uno, despachando desde CABA, tarifario de diciembre de 2026 (cargado el 17/12)",
  /** Lo que tarda el Correo (se muestra en el cotizador). */
  plazo: "2 a 5 días hábiles",
};

/**
 * "Te llega entre el … y el …" (Santi, 2026-12-22): la fecha a la vista desde el principio. La calcula lib/llegada.ts,
 * en días hábiles: preparación + lo que tarda el Correo (los mismos 2 a 5 días de `cotizacion.plazo`).
 */
export const llegada = {
  activa: true,
  /** Días hábiles hasta que lo despachamos. A CONFIRMAR con Renzo y Santi. */
  preparacion: 1,
  correo: { min: 2, max: 5 },
  /** Están de viaje: hasta este día no se despacha y la fecha se cuenta desde acá. "" → se cuenta desde hoy. */
  despachamosDesde: "2027-01-15",
  /** Feriados nacionales: no cuentan como hábiles. Sumar los de cada año. */
  feriados: ["2026-12-25", "2027-01-01", "2027-02-08", "2027-02-09", "2027-03-24", "2027-03-26", "2027-04-02", "2027-05-25", "2027-07-09"],
  texto: "Comprando hoy, te llega",
};

export interface ZonaEnvio {
  /** Las cuatro zonas de Correo Argentino en Fácil Uno. */
  id: 1 | 2 | 3 | 4;
  nombre: string;
  detalle: string;
  /** Provincias que caen en esta zona (Buenos Aires va aparte: GBA → 1, el resto → 2). */
  provincias: string[];
  /** Precio en pesos por tipo de entrega, paquete de hasta 1 kg (`cotizacion.pesoKg`); null → "A cotizar". */
  precio: Record<TipoEntrega, number | null>;
  /**
   * Escalones para pedidos más pesados (hasta 3 kg y hasta 5 kg). Todavía NO se usan: falta el peso de
   * cada producto. Son del mismo tarifario.
   */
  porPeso: { hastaKg: number; domicilio: number; sucursal: number | null }[];
}

/**
 * Tarifario de Correo Argentino de Fácil Uno, diciembre 2026, IVA incluido (cargado el 2026-12-17).
 * Se cobra la franja de hasta 1 kg. Fácil Uno usa 4 zonas, no 3: antes la web cobraba de menos al NOA, NEA, Cuyo y Patagonia.
 */
export const zonas: ZonaEnvio[] = [
  {
    id: 1,
    nombre: "AMBA",
    detalle: "Ciudad de Buenos Aires y Gran Buenos Aires.",
    provincias: ["Ciudad Autónoma de Buenos Aires"],
    precio: { domicilio: 9330, sucursal: 5938 },
    porPeso: [
      { hastaKg: 3, domicilio: 12263, sucursal: 7622 },
      { hastaKg: 5, domicilio: 16206, sucursal: 10074 },
    ],
  },
  {
    id: 2,
    nombre: "Centro",
    detalle: "Interior de la provincia de Buenos Aires, Córdoba, Santa Fe, Entre Ríos y La Pampa.",
    provincias: ["Córdoba", "Santa Fe", "Entre Ríos", "La Pampa"],
    precio: { domicilio: 11188, sucursal: 7372 },
    porPeso: [
      { hastaKg: 3, domicilio: 14142, sucursal: 11153 },
      { hastaKg: 5, domicilio: 21515, sucursal: 17872 },
    ],
  },
  {
    id: 3,
    nombre: "Interior",
    detalle: "NEA, Cuyo, Tucumán, Santiago del Estero, Catamarca, La Rioja, Neuquén y Río Negro.",
    provincias: [
      "Catamarca", "Chaco", "Corrientes", "Formosa", "La Rioja", "Mendoza", "Misiones", "San Juan",
      "San Luis", "Santiago del Estero", "Tucumán", "Neuquén", "Río Negro",
    ],
    precio: { domicilio: 12186, sucursal: 8112 },
    porPeso: [
      { hastaKg: 3, domicilio: 15952, sucursal: 12652 },
      { hastaKg: 5, domicilio: 24108, sucursal: 21532 },
    ],
  },
  {
    id: 4,
    nombre: "Norte y sur",
    detalle: "Salta, Jujuy, Chubut, Santa Cruz y Tierra del Fuego.",
    provincias: ["Salta", "Jujuy", "Chubut", "Santa Cruz", "Tierra del Fuego"],
    precio: { domicilio: 12275, sucursal: 8473 },
    porPeso: [
      { hastaKg: 3, domicilio: 17018, sucursal: 14340 },
      { hastaKg: 5, domicilio: 26593, sucursal: 25265 },
    ],
  },
];

const [AMBA, CENTRO] = zonas;

export const envioInfo = {
  correo: "Correo Argentino",
  texto: `Enviamos a todo el país por Correo Argentino, a domicilio o a sucursal.${retiro.activo ? " En CABA también lo podés retirar gratis." : ""}`,
  /** Envío gratis para pedidos desde este monto (en pesos). null → solo el kit viaja gratis. */
  gratisDesde: null as number | null,
  /** Si eligen la provincia de Buenos Aires sin código postal (se cobra Interior hasta saber si es GBA). */
  avisoBuenosAires: "¿Estás en el Gran Buenos Aires? Poné tu código postal y te sale más barato.",
  /** Cotizador del carrito: título, opciones del Correo y qué se ve antes de poner el código postal. */
  tituloCotizador: "¿Cómo lo querés recibir?",
  opciones: {
    domicilio: { titulo: "Envío a domicilio", bajada: "Correo Argentino" },
    sucursal: { titulo: "Retiro en sucursal del Correo", bajada: "Elegís la sucursal en el mapa al finalizar" },
  },
  sinCP: "Poné tu CP para ver el precio",
};

/**
 * Gran Buenos Aires por código postal (los 4 números, o el CPA B1636ABC): 1600–1899 (Vicente López,
 * San Isidro, Tigre, Pilar, Moreno, Merlo, La Matanza, Lomas, Quilmes, Berazategui, Varela, Ezeiza…).
 * Es aproximado: La Plata (1900) y el resto de la provincia van como Centro.
 */
export function esGBA(cp: string) {
  const m = /^B?(\d{4})(?:[A-Z]{3})?$/.exec(cp.trim().toUpperCase());
  const n = m ? Number(m[1]) : NaN;
  return n >= 1600 && n < 1900;
}

/** Zona según la provincia. Provincia de Buenos Aires: AMBA si el código postal es del GBA; si no, Centro. */
export function zonaPorProvincia(provincia: string, cp = ""): ZonaEnvio | null {
  if (provincia === "Buenos Aires") return esGBA(cp) ? AMBA : CENTRO;
  return zonas.find((z) => z.provincias.includes(provincia)) ?? null;
}

/** Letra de provincia del CPA (C1425ABC). */
const PROVINCIA_POR_LETRA: Record<string, string> = {
  A: "Salta", C: "Ciudad Autónoma de Buenos Aires", D: "San Luis", E: "Entre Ríos", F: "La Rioja",
  G: "Santiago del Estero", H: "Chaco", J: "San Juan", K: "Catamarca", L: "La Pampa", M: "Mendoza",
  N: "Misiones", P: "Formosa", Q: "Neuquén", R: "Río Negro", S: "Santa Fe", T: "Tucumán", U: "Chubut",
  V: "Tierra del Fuego", W: "Corrientes", X: "Córdoba", Y: "Jujuy", Z: "Santa Cruz",
};

/** Provincia aproximada por los 4 números del código postal (para cuando no eligieron provincia). */
const RANGOS_CP: [desde: number, hasta: number, provincia: string][] = [
  [1000, 1499, "Ciudad Autónoma de Buenos Aires"],
  [3000, 3099, "Santa Fe"], [3100, 3299, "Entre Ríos"], [3300, 3399, "Misiones"], [3400, 3499, "Corrientes"],
  [3500, 3599, "Chaco"], [3600, 3699, "Formosa"], [3700, 3799, "Chaco"],
  [4000, 4199, "Tucumán"], [4200, 4399, "Santiago del Estero"], [4400, 4599, "Salta"], [4600, 4699, "Jujuy"],
  [4700, 4799, "Catamarca"],
  [5000, 5299, "Córdoba"], [5300, 5399, "La Rioja"], [5400, 5499, "San Juan"], [5500, 5699, "Mendoza"],
  [5700, 5799, "San Luis"], [5800, 5999, "Córdoba"],
  [6300, 6399, "La Pampa"], [8300, 8399, "Neuquén"], [8400, 8599, "Río Negro"],
  [9000, 9299, "Chubut"], [9300, 9409, "Santa Cruz"], [9410, 9499, "Tierra del Fuego"],
];

/**
 * Zona según el código postal. Con el CPA (C1425ABC) es exacta por la letra (y los números para
 * Buenos Aires). Con los 4 números es aproximada, por rangos; lo que no cae en ninguno es provincia de
 * Buenos Aires (o Santa Fe), que es Centro salvo el GBA.
 */
export function zonaPorCP(cp: string): ZonaEnvio | null {
  const t = cp.trim().toUpperCase();
  const cpa = /^([A-HJ-NP-Z])\d{4}[A-Z]{3}$/.exec(t);
  if (cpa) {
    if (cpa[1] === "B") return esGBA(t) ? AMBA : CENTRO;
    const prov = PROVINCIA_POR_LETRA[cpa[1]];
    return prov ? zonaPorProvincia(prov) : null;
  }
  if (!/^\d{4}$/.test(t)) return null;
  const n = Number(t);
  if (n < 1000) return null;
  if (esGBA(t)) return AMBA;
  const rango = RANGOS_CP.find(([d, h]) => n >= d && n <= h);
  return rango ? zonaPorProvincia(rango[2]) : CENTRO;
}

/**
 * Provincia aproximada a partir del código postal, para completar el campo "Provincia" cuando en el
 * cotizador del carrito solo puso el CP (ahí `ubicacion.provincia` queda "" a propósito: alcanza para
 * cotizar con `zonaPorCP`). Sin esto, el selector de sucursal del checkout no puede cargar la lista
 * (pide provincia) aunque ya sepamos la zona y el precio. CP inválido → null.
 */
export function provinciaPorCP(cp: string): string | null {
  const t = cp.trim().toUpperCase();
  const cpa = /^([A-HJ-NP-Z])\d{4}[A-Z]{3}$/.exec(t);
  if (cpa) return cpa[1] === "B" ? "Buenos Aires" : (PROVINCIA_POR_LETRA[cpa[1]] ?? null);
  if (!/^\d{4}$/.test(t)) return null;
  const n = Number(t);
  if (n < 1000) return null;
  if (esGBA(t)) return "Buenos Aires";
  const rango = RANGOS_CP.find(([d, h]) => n >= d && n <= h);
  // Lo que no cae en ningún rango es Buenos Aires (interior) o Santa Fe, igual que en zonaPorCP.
  return rango ? rango[2] : "Buenos Aires";
}
