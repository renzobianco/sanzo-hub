import { avisarAlCelular } from "./aviso";
import { formatearPrecio } from "./formato";
import { aplicarTransferenciaEnHub, hubActivo, leerPedidoEnHub, leerPedidosTransferencia, marcarConfirmacionEnviada } from "./hub";
import { mandarConfirmacionAlCliente } from "./mailCliente";
import { enviarCompraMeta } from "./meta/capi";
import { emparejar, type TransferenciaMP } from "./transferenciasMP";

const API = "https://api.mercadopago.com";
const DIAS = 12;

async function mp<T>(ruta: string): Promise<T> {
  const r = await fetch(`${API}${ruta}`, { headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` }, cache: "no-store" });
  if (!r.ok) throw new Error(`Mercado Pago ${r.status}`);
  return (await r.json()) as T;
}

interface PagoBuscado {
  id: number;
  operation_type?: string;
  external_reference?: string | null;
  transaction_amount: number;
  date_approved: string | null;
  date_created: string;
  collector_id?: number;
  collector?: { id?: number };
}

/** Transferencias que entraron a la cuenta (de otra cuenta de Mercado Pago o de un banco), ya acreditadas. */
async function transferenciasQueEntraron(): Promise<TransferenciaMP[]> {
  const yo = await mp<{ id: number }>("/users/me");
  const out: TransferenciaMP[] = [];
  for (let offset = 0; offset < 1000; offset += 100) {
    const q = new URLSearchParams({
      sort: "date_created", criteria: "desc", range: "date_created", status: "approved", limit: "100", offset: String(offset),
      begin_date: new Date(Date.now() - DIAS * 864e5).toISOString(), end_date: new Date().toISOString(),
    });
    const { results = [] } = await mp<{ results?: PagoBuscado[] }>(`/v1/payments/search?${q}`);
    for (const p of results) {
      const cobrador = p.collector_id ?? p.collector?.id;
      // Solo plata que entra (no lo que pagamos nosotros) y que no sea el cobro de un pedido con Mercado Pago.
      if (String(cobrador) !== String(yo.id) || p.external_reference || !["money_transfer", "account_fund"].includes(p.operation_type ?? "")) continue;
      out.push({ id: String(p.id), monto: Number(p.transaction_amount), fecha: p.date_approved ?? p.date_created });
    }
    if (results.length < 100) break;
  }
  return out;
}

/**
 * Busca la plata de los pedidos por transferencia y confirma los que no dejan dudas: los pasa a ventas (descuenta stock),
 * le manda el mail al cliente y avisa al celular, igual que un pago con Mercado Pago. Devuelve los números confirmados.
 */
export async function confirmarTransferencias(): Promise<{ confirmados: string[]; dudosos: string[] }> {
  if (!hubActivo() || !process.env.MP_ACCESS_TOKEN) return { confirmados: [], dudosos: [] };
  const pedidos = await leerPedidosTransferencia(DIAS);
  if (!pedidos.some((p) => !p.aplicado && p.estado === "transferencia")) return { confirmados: [], dudosos: [] };
  const { seguros, dudosos } = emparejar(pedidos, await transferenciasQueEntraron());
  const confirmados: string[] = [];
  for (const { numero, transferencia: t } of seguros) {
    const r = await aplicarTransferenciaEnHub(numero, t);
    if (r !== "ok") continue; // ya lo confirmó alguien mientras tanto
    confirmados.push(numero);
    await avisarAlCelular(`Transferencia confirmada ${numero}`, `Entraron ${formatearPrecio(t.monto)} a Mercado Pago y el pedido ya pasó a ventas en el Hub.`, "pago");
    const pedido = await leerPedidoEnHub(numero).catch(() => null);
    if (!pedido) continue;
    try {
      if (!pedido.mailConfirmacionAt && (await mandarConfirmacionAlCliente(pedido))) await marcarConfirmacionEnviada(numero);
    } catch (err) {
      console.error(`[transferencias] No salió el mail de ${numero}`, err);
    }
    await enviarCompraMeta(numero, { pedido, fecha: t.fecha, cobrado: t.monto });
  }
  return { confirmados, dudosos };
}
