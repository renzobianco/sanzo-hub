import { getProducto, personalizacion, type Producto } from "@/data/products";
import type { Totales } from "./carrito";
import { textoOpcion } from "./combos";
import { detalleEnvio, textoEnvio } from "./formato";
import { imagenesPersonalizacion, sinImagen, textoPersonalizacion, type Personalizacion } from "./personalizacion";
import type { DatosCheckout } from "./validacion";
import type { MetaPedido } from "./meta/datos";
import type { PedidoTransferencia, TransferenciaMP } from "./transferenciasMP";

// Sanzo Hub (la app interna) comparte una base Supabase. Cada pedido de la web se guarda en
// `sanzo_web_orders` con las ventas ya traducidas a los productos del Hub; cuando se confirma el
// pago, la función aplicar_pedido_web (sanzo-hub/supabase/migrations/005_web_orders.sql) crea las
// ventas y descuenta el stock. Sin SUPABASE_URL / SUPABASE_ANON_KEY en Vercel, no se hace nada.

/** Ids de la web que en el Hub se llaman distinto. El resto coincide (arnes, correa, collar…). */
const ID_HUB: Record<string, string> = { "kit-completo": "kit", "poo-bag": "portabolsa" };

export type EstadoPedidoWeb = "pendiente_pago" | "transferencia" | "a_coordinar" | "pagado" | "rechazado" | "revisar" | "cancelado";

/** Venta tal cual la guarda el Hub en `sanzo_sales` (fecha y createdAt los pone la base al aplicar). */
interface VentaHub {
  id: string;
  productId: string;
  qty: number;
  unitPrice: number;
  shipping: number;
  channel: "Tienda online";
  payment: string;
  status: "Pagado";
  clientName: string;
  clientHandle: string;
  notes: string;
}

/** Dirección pública de la web (para que el Hub muestre las fotos de las piezas). */
export function urlSitio() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "https://sanzo-web.vercel.app")
  ).replace(/\/+$/, "");
}

/** Link a /vista-pedido con la personalización (sin la vista de la imagen, que pesa). */
function urlVista(producto: string, p: Personalizacion) {
  const d = Buffer.from(JSON.stringify({ producto, personalizacion: sinImagen(p) })).toString("base64url");
  return `${urlSitio()}/vista-pedido?d=${d}`;
}

export function hubActivo() {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
}

const centavos = (n: number) => Math.round(n * 100) / 100;

/** Productos del Hub que salen de un producto de la web, con su peso para repartir el precio. */
export function piezasHub(p: Producto): { id: string; peso: number }[] {
  if (p.tipo !== "combo") return [{ id: ID_HUB[p.id] ?? p.id, peso: 1 }];
  // Combo: cada pieza por separado, el precio repartido según lo que vale suelta.
  return p.incluye
    .map(getProducto)
    .filter((x): x is Producto => !!x)
    .map((x) => ({ id: ID_HUB[x.id] ?? x.id, peso: x.precio ?? 1 }));
}

function ventasDelPedido(numero: string, c: DatosCheckout, t: Totales, pagoOnline: boolean, transf?: Transferencia, efectivo?: boolean): VentaHub[] {
  // Descuento por transferencia: va sobre todo el pedido (piezas y envío), en proporción.
  const factorTransf = transf && t.total > 0 ? transf.monto / t.total : 1;
  // Las promos (combos armados con sueltas) se reparten en proporción entre todo lo vendido.
  const factor = (t.subtotal > 0 ? (t.subtotal - t.ahorro) / t.subtotal : 1) * factorTransf;
  const ventas: VentaHub[] = [];
  for (const l of t.lineas) {
    const piezas = piezasHub(l.producto);
    const pesoTotal = piezas.reduce((s, x) => s + x.peso, 0);
    const detalle = [
      l.producto.nombre,
      l.opcion ? textoOpcion(l.producto, l.opcion) : "",
      l.personalizacion ? `Personalizado: ${textoPersonalizacion(l.personalizacion)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    for (const x of piezas) {
      ventas.push({
        id: `${numero}-${ventas.length + 1}`,
        productId: x.id,
        qty: l.cantidad,
        unitPrice: centavos(l.unitario * factor * (x.peso / pesoTotal)),
        shipping: 0,
        channel: "Tienda online",
        payment: transf ? "Transferencia" : efectivo ? "Efectivo" : pagoOnline ? "Mercado Pago" : "Otro",
        status: "Pagado",
        clientName: c.nombre.trim(),
        clientHandle: "",
        notes: `Pedido web ${numero} · ${detalle}`,
      });
    }
  }
  if (ventas[0] && t.envio.tipo === "precio") ventas[0].shipping = centavos(t.envio.monto * factorTransf);
  return ventas;
}

/** Acepta la URL del proyecto como venga pegada: con o sin "/" final o "/rest/v1". */
export function baseSupabase() {
  return process.env.SUPABASE_URL!.trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
}

export async function supabase(path: string, body: unknown) {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const res = await fetch(`${baseSupabase()}/rest/v1/${path}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const texto = await res.text();
  return texto ? JSON.parse(texto) : null;
}

/** Bucket público donde quedan las imágenes que suben para grabar (sanzo-hub/supabase/migrations/006_imagenes_pedidos.sql). */
export const BUCKET_IMAGENES = "sanzo-pedidos";

/** Sube la imagen original para grabar y devuelve su link público (el que se ve en el Hub). */
export async function subirImagenPedido(archivo: Blob, extension: string): Promise<string> {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const mes = new Date().toISOString().slice(0, 7);
  const ruta = `${mes}/${crypto.randomUUID()}.${extension}`;
  const res = await fetch(`${baseSupabase()}/storage/v1/object/${BUCKET_IMAGENES}/${ruta}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": archivo.type, "x-upsert": "false" },
    body: archivo,
  });
  if (!res.ok) throw new Error(`Supabase Storage ${res.status}: ${await res.text()}`);
  return `${baseSupabase()}/storage/v1/object/public/${BUCKET_IMAGENES}/${ruta}`;
}

/** ¿Este link es de una imagen subida por nosotros? (que no nos cuelen cualquier link en el pedido) */
export function esImagenNuestra(url: string) {
  return hubActivo() && url.startsWith(`${baseSupabase()}/storage/v1/object/public/${BUCKET_IMAGENES}/`);
}

/** Pago por transferencia: lo que tiene que transferir (con el descuento) y el descuento. */
export interface Transferencia {
  monto: number;
  descuento: number;
  /** Clave al azar del pedido: solo quien hizo el pedido (la tiene en su navegador) puede subir el comprobante. */
  clave?: string;
}

// ---- Comprobantes de transferencia ----
// Se guardan en el bucket que ya existe para el Calendario del Hub (sanzo-content-media, público,
// ver sanzo-hub/supabase/migrations/003_content_media_storage.sql), carpeta comprobantes/, así no hace
// falta SQL nuevo. El nombre lleva una parte al azar larga: el link no se puede adivinar.
export const BUCKET_COMPROBANTES = "sanzo-content-media";
/** Hasta cuántos comprobantes se pueden subir por pedido (por si manda uno equivocado o paga en dos partes). */
export const MAX_COMPROBANTES = 5;

export interface Comprobante {
  url: string;
  /** "imagen" o "pdf": el Hub muestra la miniatura o el botón para abrir el PDF. */
  tipo: "imagen" | "pdf";
  nombre: string;
  subidoAt: string;
}

export async function subirArchivoComprobante(archivo: Blob, numero: string, extension: string): Promise<string> {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const mes = new Date().toISOString().slice(0, 7);
  const ruta = `comprobantes/${mes}/${numero}_${crypto.randomUUID()}.${extension}`;
  const res = await fetch(`${baseSupabase()}/storage/v1/object/${BUCKET_COMPROBANTES}/${ruta}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": archivo.type, "x-upsert": "false" },
    body: archivo,
  });
  if (!res.ok) throw new Error(`Supabase Storage ${res.status}: ${await res.text()}`);
  return `${baseSupabase()}/storage/v1/object/public/${BUCKET_COMPROBANTES}/${ruta}`;
}

/** Pedido crudo (con la clave del comprobante y lo que fue sumando el Hub). */
async function leerPayload(numero: string): Promise<Record<string, unknown> | null> {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_web_orders?id=eq.${encodeURIComponent(numero)}&select=payload`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const filas = (await res.json()) as { payload: Record<string, unknown> }[];
  return filas[0]?.payload ?? null;
}

/** ¿Este pedido existe, es por transferencia y la clave coincide? Devuelve el pedido o un motivo. */
export async function pedidoParaComprobante(numero: string, clave: string) {
  const p = await leerPayload(numero);
  if (!p || p.medioPago !== "transferencia" || typeof p.claveComprobante !== "string" || p.claveComprobante !== clave) return { error: "no-existe" as const };
  const previos = Array.isArray(p.comprobantes) ? (p.comprobantes as Comprobante[]) : [];
  if (previos.length >= MAX_COMPROBANTES) return { error: "lleno" as const };
  return { pedido: p };
}

/** Suma el comprobante al pedido (se vuelve a leer justo antes, así no pisa lo que haya cambiado el Hub). */
export async function sumarComprobante(numero: string, c: Comprobante) {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const p = await leerPayload(numero);
  if (!p) throw new Error("El pedido no existe");
  const previos = Array.isArray(p.comprobantes) ? (p.comprobantes as Comprobante[]) : [];
  const payload = { ...p, comprobantes: [...previos, c] };
  const ahora = new Date().toISOString();
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_web_orders?id=eq.${encodeURIComponent(numero)}`, {
    method: "PATCH",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ payload, updated_at: ahora }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
}

/** Anota que ya le mandamos el mail de confirmación (transferencias), para no mandarlo dos veces. */
export async function marcarConfirmacionEnviada(numero: string) {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const p = await leerPayload(numero);
  if (!p) throw new Error("El pedido no existe");
  const ahora = new Date().toISOString();
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_web_orders?id=eq.${encodeURIComponent(numero)}`, {
    method: "PATCH",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ payload: { ...p, mailConfirmacionAt: ahora }, updated_at: ahora }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
}

/**
 * Anota en el pedido que un aviso automático ya salió. false si ya estaba anotado (o lo está anotando otro
 * en este momento): así dos pantallas del Hub abiertas no mandan el mismo mail dos veces. `valor` "" lo libera.
 */
export async function anotarAviso(numero: string, campo: "mailSeguimiento", valor: string): Promise<boolean> {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const auth = { apikey: key, Authorization: `Bearer ${key}` };
  const url = `${baseSupabase()}/rest/v1/sanzo_web_orders?id=eq.${encodeURIComponent(numero)}`;
  const res = await fetch(`${url}&select=payload,updated_at`, { headers: auth, cache: "no-store" });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const [fila] = (await res.json()) as { payload: Record<string, unknown>; updated_at: string }[];
  if (!fila) throw new Error("El pedido no existe");
  if (valor && fila.payload[campo] === valor) return false;
  // Solo escribe si nadie tocó el pedido desde que se leyó.
  const cambio = await fetch(`${url}&updated_at=eq.${encodeURIComponent(fila.updated_at)}`, {
    method: "PATCH",
    headers: { ...auth, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ payload: { ...fila.payload, [campo]: valor }, updated_at: new Date().toISOString() }),
  });
  if (!cambio.ok) throw new Error(`Supabase ${cambio.status}: ${await cambio.text()}`);
  return ((await cambio.json()) as unknown[]).length === 1;
}

/** Guarda el pedido en "Pedidos web" del Hub. Si falla, solo queda en los logs: el pedido ya salió por mail. */
export async function guardarPedidoEnHub(numero: string, c: DatosCheckout, t: Totales, linkPago?: string, meta?: MetaPedido, transf?: Transferencia, efectivo?: boolean) {
  if (!hubActivo()) return;
  const zona = detalleEnvio(t.envio) ? ` (${detalleEnvio(t.envio)})` : "";
  const payload = {
    numero,
    createdAt: new Date().toISOString(),
    // Efectivo: "a_coordinar" como cualquier pedido sin pago online (el Hub lo confirma a mano al entregarlo).
    estado: (transf ? "transferencia" : linkPago ? "pendiente_pago" : "a_coordinar") satisfies EstadoPedidoWeb,
    // "transferencia" → el Hub muestra "Esperando transferencia" y el descuento; se confirma a mano al ver la plata.
    medioPago: transf ? "transferencia" : efectivo ? "efectivo" : "mp",
    aplicado: false,
    pagoOnline: !!linkPago,
    // Link de Mercado Pago de este pedido: el Hub lo manda por WhatsApp si se quedó antes de pagar.
    linkPago: linkPago ?? "",
    cliente: c,
    items: t.lineas.map((l) => ({
      nombre: l.producto.nombre,
      opcion: l.opcion ? textoOpcion(l.producto, l.opcion) : "",
      personalizacion: l.personalizacion ? textoPersonalizacion(l.personalizacion) : "",
      // Imagen original para grabar (link público). Vacío si no se pudo subir: la manda por WhatsApp.
      imagen: l.personalizacion ? imagenesPersonalizacion(l.personalizacion).find((i) => i.url)?.url ?? "" : l.imagen ?? "",
      // Todas las imágenes a grabar (en kits con un diseño por pieza puede haber varias).
      imagenes: l.personalizacion
        ? imagenesPersonalizacion(l.personalizacion)
        : [
            ...(l.imagen ? [{ pieza: l.imagenAtras ? "Chapita adelante" : "Chapita", url: l.imagen }] : []),
            ...(l.imagenAtras ? [{ pieza: "Chapita atrás", url: l.imagenAtras }] : []),
          ],
      // Dónde va el parche en cada pieza: foto de la pieza + punto (x, y en % de la foto).
      ubicacion: Object.entries(l.personalizacion?.posiciones ?? {}).filter(([pieza]) => l.personalizacion?.piezas?.[pieza] !== null).map(([pieza, [x, y]]) => ({
        pieza: getProducto(pieza)?.nombre ?? pieza,
        foto: urlSitio() + (personalizacion.piezas[pieza]?.imagen ?? ""),
        x: Math.round(x * 1000) / 10,
        y: Math.round(y * 1000) / 10,
      })),
      // Vista previa de cómo queda (la misma del personalizador, fija): el Hub la muestra adentro del pedido.
      vista: l.personalizacion ? urlVista(l.producto.id, l.personalizacion) : "",
      cantidad: l.cantidad,
      subtotal: l.subtotal,
    })),
    subtotal: t.subtotal,
    ahorro: t.ahorro,
    envio: `${textoEnvio(t.envio)}${zona}`,
    envioACotizar: t.envio.tipo === "cotizar",
    // Con transferencia, el total es lo que tiene que transferir (ya con el descuento).
    total: transf ? transf.monto : t.total,
    ...(transf ? { descuentoTransferencia: transf.descuento, totalSinDescuento: t.total } : {}),
    // Clave para que el cliente suba el comprobante desde /gracias (el Hub no la muestra).
    ...(transf?.clave ? { claveComprobante: transf.clave } : {}),
    ventas: ventasDelPedido(numero, c, t, !!linkPago, transf, efectivo),
    // Datos para mandar la compra a Meta (lib/meta/capi.ts) cuando se aprueba el pago.
    ...(meta ? { meta } : {}),
  };
  try {
    await supabase("sanzo_web_orders", { id: numero, payload });
  } catch (err) {
    console.error(`[hub] No se pudo guardar el pedido ${numero} en el Hub`, err);
  }
}

/** Datos del pago de Mercado Pago que quedan guardados en el pedido. */
export interface PagoMP {
  id: string;
  estado: string;
  detalle: string;
  monto: number;
  medio: string;
  fecha: string;
  /** Comisión REAL que cobró Mercado Pago (monto - net_received_amount), según la propia API de MP.
   *  Si está, el Hub la usa en vez de estimarla con el % de settings.comisionesMP. */
  comisionReal?: number;
}

/** Pago aprobado: pasa el pedido a ventas del Hub (descuenta stock). Devuelve lo que respondió la base. */
export async function aplicarPedidoEnHub(numero: string, pago: PagoMP): Promise<string> {
  return supabase("rpc/aplicar_pedido_web", { p_id: numero, p_pago: pago });
}

/** Entró la transferencia: lo mismo que confirmarlo a mano, anotando con qué movimiento de Mercado Pago. Sin `medio` ni
 *  comisión: el Hub los usa para los cobros con Mercado Pago y una transferencia no tiene. */
export async function aplicarTransferenciaEnHub(numero: string, t: TransferenciaMP): Promise<string> {
  return supabase("rpc/aplicar_pedido_web", { p_id: numero, p_pago: { id: t.id, monto: t.monto, fecha: t.fecha, auto: true } });
}

/** Los pedidos por transferencia de los últimos `dias` (confirmados o no), con lo justo para emparejarlos. */
export async function leerPedidosTransferencia(dias: number): Promise<PedidoTransferencia[]> {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const desde = new Date(Date.now() - dias * 864e5).toISOString();
  const campos = "id,total:payload->total,createdAt:payload->>createdAt,estado:payload->>estado,aplicado:payload->aplicado,pago:payload->pago";
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_web_orders?payload->>medioPago=eq.transferencia&created_at=gte.${desde}&select=${campos}&limit=1000`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const filas = (await res.json()) as { id: string; total: number; createdAt: string; estado: string; aplicado: boolean; pago: { id?: string; auto?: boolean; manual?: boolean; fecha?: string } | null }[];
  return filas.map((f) => ({
    numero: f.id,
    total: Number(f.total) || 0,
    createdAt: f.createdAt,
    estado: f.estado,
    aplicado: f.aplicado === true,
    pagoId: f.pago?.auto ? f.pago.id : undefined,
    confirmadoAt: f.pago?.manual ? f.pago.fecha : undefined,
  }));
}

export async function estadoPedidoEnHub(numero: string, estado: EstadoPedidoWeb, pago: PagoMP): Promise<string> {
  return supabase("rpc/estado_pedido_web", { p_id: numero, p_estado: estado, p_pago: pago });
}

/**
 * Código GRACIAS-… (foto o reseña): vale si el Hub lo activó en el pedido de origen (cuponActivo) y no se usó.
 * Si quedó reservado por un pedido que nunca se pagó y tiene más de un día, se puede volver a usar.
 */
export async function validarCupon(codigo: string): Promise<{ ok: true; codigo: string; origen: string } | { ok: false; error: string }> {
  const { normalizarCupon, pedidoDelCupon, codigoFijo } = await import("./cupon");
  const c = normalizarCupon(codigo);
  // Código fijo (SANZO20…): vale para todos, sin origen ni "usado".
  if (c && codigoFijo(c)) return { ok: true, codigo: c, origen: "" };
  if (!c || !hubActivo()) return { ok: false, error: "Ese código no existe." };
  const origen = pedidoDelCupon(c);
  const p = await leerPayload(origen);
  if (!p || p.cuponActivo !== true) return { ok: false, error: "Ese código no existe o todavía no está activo." };
  if (typeof p.cuponUsadoEn === "string" && p.cuponUsadoEn) {
    const otro = await leerPayload(p.cuponUsadoEn);
    const viejo = otro && typeof otro.createdAt === "string" && Date.now() - Date.parse(otro.createdAt) > 864e5;
    if (otro && (otro.aplicado || !viejo)) return { ok: false, error: "Ese código ya se usó." };
  }
  return { ok: true, codigo: c, origen };
}

/** Marca el código como usado por el pedido nuevo (se vuelve a leer antes, así no pisa lo que cambió el Hub). */
export async function marcarCuponUsado(origen: string, numeroNuevo: string) {
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const p = await leerPayload(origen);
  if (!p) return;
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_web_orders?id=eq.${encodeURIComponent(origen)}`, {
    method: "PATCH",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
    body: JSON.stringify({ payload: { ...p, cuponUsadoEn: numeroNuevo }, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
}

/** Pedido tal cual quedó guardado en "Pedidos web" (lo que arma guardarPedidoEnHub). null si no está. */
export async function leerPedidoEnHub(numero: string): Promise<PedidoGuardado | null> {
  if (!hubActivo()) return null;
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_web_orders?id=eq.${encodeURIComponent(numero)}&select=payload`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const filas = (await res.json()) as { payload: PedidoGuardado }[];
  return filas[0]?.payload ?? null;
}

/** Códigos de seguimiento que el Hub cargó en las ventas de un pedido web (los pone al subir el rótulo). */
export async function seguimientosDelPedido(numero: string): Promise<{ seguimiento: string; facil: string }[]> {
  if (!hubActivo()) return [];
  const key = process.env.SUPABASE_ANON_KEY!.trim();
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_sales?payload->>webOrderId=eq.${encodeURIComponent(numero)}&select=seguimiento:payload->>seguimiento,facil:payload->>seguimientoFacil`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const filas = (await res.json()) as { seguimiento: string | null; facil: string | null }[];
  return filas.filter((f) => f.seguimiento).map((f) => ({ seguimiento: f.seguimiento!, facil: f.facil || "" }));
}

export interface PedidoGuardado {
  numero: string;
  cliente: DatosCheckout;
  items: { nombre: string; opcion: string; personalizacion: string; cantidad: number; subtotal: number }[];
  subtotal: number;
  ahorro: number;
  envio: string;
  envioACotizar?: boolean;
  total: number;
  medioPago?: "mp" | "transferencia" | "efectivo";
  descuentoTransferencia?: number;
  mailConfirmacionAt?: string;
  /** Lo va cambiando el Hub y el webhook (pendiente_pago, pagado…). */
  estado?: EstadoPedidoWeb;
  /** Lo pone el Hub (rpc aplicar_pedido_web) cuando el pedido pasa a ventas. */
  aplicado?: boolean;
  aplicadoAt?: string;
  /** Último aviso de Mercado Pago (o quién lo confirmó a mano en el Hub). */
  pago?: Partial<PagoMP> | null;
  /** Datos para Meta (pedidos hechos desde que está el Pixel; los anteriores no lo tienen). */
  meta?: MetaPedido;
}
