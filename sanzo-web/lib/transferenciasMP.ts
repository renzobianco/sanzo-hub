// Confirmar solas las transferencias (Renzo, 2026-12-15). En vez de mirar si la foto del comprobante parece verdadera (se
// puede falsificar), se mira la plata: el alias es de la cuenta de Mercado Pago, así que cada transferencia que entra
// figura en la API con su monto exacto. Acá está solo la cuenta de qué transferencia es de qué pedido, sin red.

export interface TransferenciaMP {
  id: string;
  monto: number;
  fecha: string;
}

/** Lo que hace falta de un pedido por transferencia. */
export interface PedidoTransferencia {
  numero: string;
  total: number;
  createdAt: string;
  estado: string;
  aplicado: boolean;
  /** Id de la transferencia con la que se confirmó (si fue automático). */
  pagoId?: string;
  /** Cuándo se confirmó a mano. */
  confirmadoAt?: string;
}

/** Hasta cuánto después de hecho el pedido se confirma solo. Más viejo que esto, lo ven ellos. */
const HORAS_VALIDO = 72;
/** Los relojes de Mercado Pago y los nuestros pueden diferir un poco. */
const MARGEN_MS = 60_000;
const ms = (iso?: string) => Date.parse(iso ?? "") || 0;
const mismoMonto = (a: number, b: number) => Math.abs(a - b) < 1;

/** Cuánto se le baja a un pedido para que no pida lo mismo que otro que todavía espera la plata. */
const PASO = 3;

/**
 * El monto a transferir de un pedido nuevo: si otro pendiente (de los que todavía se confirman solos) ya espera esa
 * cifra, baja de a $3 hasta encontrar una libre. Así el monto alcanza para saber de quién es la transferencia.
 */
export function montoLibre(monto: number, pedidos: PedidoTransferencia[], ahora = Date.now()): number {
  const ocupados = pedidos.filter((p) => !p.aplicado && p.estado === "transferencia" && ahora - ms(p.createdAt) < HORAS_VALIDO * 3600e3).map((p) => p.total);
  let libre = monto;
  while (libre > PASO && ocupados.some((o) => mismoMonto(o, libre))) libre -= PASO;
  return libre;
}

export interface Resultado {
  /** Una sola transferencia sin usar y un solo pedido posible: se confirma. */
  seguros: { numero: string; transferencia: TransferenciaMP }[];
  /** Entró plata por ese monto, pero puede ser de más de un pedido. */
  dudosos: string[];
}

/** Empareja las transferencias que entraron con los pedidos que las esperan. Ante cualquier duda, no confirma. */
export function emparejar(pedidos: PedidoTransferencia[], transferencias: TransferenciaMP[], ahora = Date.now()): Resultado {
  const usadas = new Set(pedidos.map((p) => p.pagoId).filter(Boolean) as string[]);

  // Las confirmadas a mano también gastaron una transferencia, aunque no haya quedado anotada cuál: la del mismo monto que
  // entró entre que se hizo el pedido y que lo confirmaron (la última antes de confirmar).
  const aMano = pedidos.filter((p) => p.aplicado && !p.pagoId && p.confirmadoAt).sort((a, b) => ms(a.confirmadoAt) - ms(b.confirmadoAt));
  for (const p of aMano) {
    const suya = transferencias
      .filter((t) => !usadas.has(t.id) && mismoMonto(t.monto, p.total) && ms(t.fecha) >= ms(p.createdAt) - MARGEN_MS && ms(t.fecha) <= ms(p.confirmadoAt) + MARGEN_MS)
      .sort((a, b) => ms(b.fecha) - ms(a.fecha))[0];
    if (suya) usadas.add(suya.id);
  }

  const libres = transferencias.filter((t) => !usadas.has(t.id));
  const esperan = pedidos.filter((p) => !p.aplicado && p.estado === "transferencia" && p.total > 0);
  const sirve = (p: PedidoTransferencia, t: TransferenciaMP) =>
    mismoMonto(t.monto, p.total) && ms(t.fecha) >= ms(p.createdAt) - MARGEN_MS && ms(t.fecha) <= ms(p.createdAt) + HORAS_VALIDO * 3600e3 && ms(t.fecha) <= ahora + MARGEN_MS;

  const seguros: Resultado["seguros"] = [];
  const dudosos: string[] = [];
  for (const p of esperan) {
    const posibles = libres.filter((t) => sirve(p, t));
    if (!posibles.length) continue;
    const otros = esperan.some((q) => q !== p && posibles.some((t) => sirve(q, t)));
    if (posibles.length === 1 && !otros) seguros.push({ numero: p.numero, transferencia: posibles[0] });
    else dudosos.push(p.numero);
  }
  return { seguros, dudosos };
}
