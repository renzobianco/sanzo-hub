import { claveSupabase } from "./claveSupabase";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getProducto } from "@/data/products";
import { avisarAlCelular } from "./aviso";
import { formatearPrecio } from "./formato";
import { baseSupabase, hubActivo, piezasHub, supabase, urlSitio } from "./hub";

// Ventas de Mercado Libre → Hub, solas.
// 1. Se conecta una vez la cuenta de ML de Sanzo en /api/ml/conectar (login de ML → vuelve con un código).
// 2. ML avisa cada venta a /api/ml/aviso (tema orders_v2). Con el número de orden se consulta la orden a ML
//    con nuestro token (no se confía en lo que llega) y se carga como pedido en "Pedidos web" del Hub con
//    canal "Mercado Libre": aplicar_pedido_web crea las ventas y descuenta el stock, igual que la web.
// 3. /api/ml/sincronizar trae las ventas pagadas de los últimos días (por si un aviso se perdió). Lo corre
//    Vercel una vez por día y el botón "Traer ventas de ML" del Hub.
// Lo que cobra ML (cargo por vender + envío si lo pagamos nosotros) queda en el pedido como comisionML,
// y el Hub lo resta en lugar de la comisión de Mercado Pago.
//
// Variables (Vercel, proyecto sanzo-web): ML_CLIENT_ID y ML_CLIENT_SECRET (de la app creada en
// developers.mercadolibre.com.ar). Los tokens se guardan en sanzo_state (fila "mercadolibre") cifrados con
// una clave que sale de ML_CLIENT_SECRET: aunque alguien lea la base, no los puede usar.

const API = "https://api.mercadolibre.com";
const FILA = "mercadolibre";

export const urlRetorno = () => `${urlSitio()}/api/ml/conectar`;
export const mlActivo = () => !!(process.env.ML_CLIENT_ID?.trim() && process.env.ML_CLIENT_SECRET?.trim() && hubActivo());
const clientId = () => process.env.ML_CLIENT_ID!.trim();
const clientSecret = () => process.env.ML_CLIENT_SECRET!.trim();

// ---------- Cifrado de los tokens ----------
const clave = () => createHash("sha256").update(`sanzo-ml|${clientSecret()}`).digest();
function cifrar(texto: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", clave(), iv);
  const datos = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), datos].map((b) => b.toString("base64url")).join(".");
}
function descifrar(s: string) {
  const [iv, tag, datos] = s.split(".").map((x) => Buffer.from(x, "base64url"));
  const d = createDecipheriv("aes-256-gcm", clave(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(datos), d.final()]).toString("utf8");
}

// "state" del login: firmado, para que la vuelta venga de un login que empezamos nosotros (vale 15 min).
export function estadoLogin() {
  const t = Date.now().toString(36);
  return `${t}.${createHmac("sha256", clave()).update(t).digest("base64url")}`;
}
export function estadoValido(s: string | null) {
  if (!s) return false;
  const [t, firma] = s.split(".");
  if (!t || !firma) return false;
  const bien = createHmac("sha256", clave()).update(t).digest("base64url");
  if (bien.length !== firma.length || !timingSafeEqual(Buffer.from(bien), Buffer.from(firma))) return false;
  return Date.now() - parseInt(t, 36) < 15 * 60 * 1000;
}

export function urlLogin() {
  const q = new URLSearchParams({ response_type: "code", client_id: clientId(), redirect_uri: urlRetorno(), state: estadoLogin() });
  return `https://auth.mercadolibre.com.ar/authorization?${q}`;
}

// ---------- Fila de la conexión en sanzo_state ----------
interface Conexion {
  conectado: boolean;
  userId: number;
  usuario: string;
  /** access_token, refresh_token y vencimiento, cifrados. */
  tokens: string;
  conectadoAt: string;
  actualizadoAt: string;
  ultimaSincronizacion?: string;
}
interface Tokens {
  access: string;
  refresh: string;
  vence: number;
}

const cabeceras = () => {
  const key = claveSupabase();
  return { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
};

async function leerConexion(): Promise<Conexion | null> {
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_state?id=eq.${FILA}&select=payload`, { headers: cabeceras(), cache: "no-store" });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const filas = (await res.json()) as { payload: Conexion }[];
  return filas[0]?.payload ?? null;
}
async function guardarConexion(c: Conexion) {
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_state`, {
    method: "POST",
    headers: { ...cabeceras(), Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ id: FILA, payload: c, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
}

interface RespuestaToken {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user_id: number;
}
async function pedirToken(datos: Record<string, string>): Promise<RespuestaToken> {
  const res = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ client_id: clientId(), client_secret: clientSecret(), ...datos }),
  });
  if (!res.ok) throw new Error(`ML token ${res.status}: ${await res.text()}`);
  return res.json();
}
const empaquetar = (t: RespuestaToken) => cifrar(JSON.stringify({ access: t.access_token, refresh: t.refresh_token, vence: Date.now() + (t.expires_in - 300) * 1000 } satisfies Tokens));

/** Vuelta del login de ML: cambia el código por los tokens y los guarda. Solo acepta la cuenta que ya estaba conectada. */
export async function conectar(code: string) {
  const t = await pedirToken({ grant_type: "authorization_code", code, redirect_uri: urlRetorno() });
  const previa = await leerConexion();
  const fija = Number(process.env.ML_USER_ID) || (previa?.conectado ? previa.userId : 0);
  if (fija && fija !== t.user_id) throw new Error("Esa no es la cuenta de Mercado Libre de Sanzo.");
  const yo = await fetch(`${API}/users/me`, { headers: { Authorization: `Bearer ${t.access_token}` } }).then((r) => (r.ok ? r.json() : {}));
  const ahora = new Date().toISOString();
  await guardarConexion({
    conectado: true,
    userId: t.user_id,
    usuario: (yo as { nickname?: string }).nickname || String(t.user_id),
    tokens: empaquetar(t),
    conectadoAt: previa?.conectadoAt || ahora,
    actualizadoAt: ahora,
    ultimaSincronizacion: previa?.ultimaSincronizacion,
  });
  return { usuario: (yo as { nickname?: string }).nickname || String(t.user_id) };
}

/** Token vigente (lo renueva si venció: ML da un refresh_token nuevo cada vez y el viejo deja de servir). */
async function token(): Promise<{ access: string; userId: number }> {
  const c = await leerConexion();
  if (!c?.conectado) throw new Error("Mercado Libre no está conectado. Abrí /api/ml/conectar.");
  const t = JSON.parse(descifrar(c.tokens)) as Tokens;
  if (Date.now() < t.vence) return { access: t.access, userId: c.userId };
  const nuevo = await pedirToken({ grant_type: "refresh_token", refresh_token: t.refresh });
  await guardarConexion({ ...c, tokens: empaquetar(nuevo), actualizadoAt: new Date().toISOString() });
  return { access: nuevo.access_token, userId: c.userId };
}

export async function cuentaConectada() {
  if (!mlActivo()) return null;
  const c = await leerConexion();
  return c?.conectado ? { userId: c.userId, usuario: c.usuario, ultimaSincronizacion: c.ultimaSincronizacion } : null;
}

async function ml<T>(access: string, ruta: string, extra: Record<string, string> = {}): Promise<T> {
  const res = await fetch(`${API}${ruta}`, { headers: { Authorization: `Bearer ${access}`, ...extra }, cache: "no-store" });
  if (!res.ok) throw new Error(`ML ${ruta} ${res.status}: ${await res.text()}`);
  return res.json();
}

// ---------- Publicaciones de ML → productos ----------
// Publicaciones cargadas el 30/11 y 1/12 (ver memoria del proyecto). Si se publica algo nuevo, sumarlo acá;
// mientras tanto se adivina por el título.
const PUBLICACIONES: Record<string, { producto: string; personalizado?: boolean }> = {
  MLA2336457431: { producto: "kit-completo" },
  MLA4260006224: { producto: "kit-completo", personalizado: true },
  MLA2336494187: { producto: "combo-aventura" },
  MLA4258185026: { producto: "combo-paseo" },
  MLA2336554609: { producto: "combo-estilo" },
  MLA2336496897: { producto: "combo-sol" },
  MLA4258248864: { producto: "combo-identidad" },
  MLA4258190958: { producto: "combo-manada" },
  MLA4258189470: { producto: "chapita" },
  MLA4259073778: { producto: "arnes" },
  MLA4259123014: { producto: "arnes", personalizado: true },
  MLA2337185205: { producto: "correa" },
  MLA2337265367: { producto: "correa", personalizado: true },
  MLA4259098186: { producto: "collar" },
  MLA2337266095: { producto: "collar", personalizado: true },
  MLA4259065568: { producto: "mono" },
  MLA4259066328: { producto: "bandana" },
  MLA4259120510: { producto: "poo-bag" },
  MLA4259106110: { producto: "poo-bag", personalizado: true },
  MLA4259079094: { producto: "gorra" },
  MLA4259122092: { producto: "piluso" },
};
// Por título (en este orden: lo más específico primero).
const POR_TITULO: [RegExp, string][] = [
  [/kit/i, "kit-completo"],
  [/aventura/i, "combo-aventura"],
  [/combo\s*paseo/i, "combo-paseo"],
  [/estilo/i, "combo-estilo"],
  [/combo\s*sol/i, "combo-sol"],
  [/identidad/i, "combo-identidad"],
  [/manada|3\s*chapitas/i, "combo-manada"],
  [/chapit|placa identificatoria/i, "chapita"],
  [/arn[eé]s|pechera/i, "arnes"],
  [/correa/i, "correa"],
  [/porta\s*bols|poo/i, "poo-bag"],
  [/collar/i, "collar"],
  [/moño|mono|corbat/i, "mono"],
  [/bandana/i, "bandana"],
  [/piluso/i, "piluso"],
  [/gorra/i, "gorra"],
];
function productoDe(itemId: string, titulo: string) {
  const fijo = PUBLICACIONES[itemId.replace(/-/g, "").toUpperCase()];
  if (fijo) return { ...fijo, personalizado: fijo.personalizado || /personaliz/i.test(titulo) };
  const t = POR_TITULO.find(([re]) => re.test(titulo));
  return t ? { producto: t[1], personalizado: /personaliz/i.test(titulo) } : null;
}

// ---------- Órdenes ----------
interface OrdenML {
  id: number;
  status: string;
  date_created: string;
  date_closed: string | null;
  total_amount: number;
  pack_id: number | null;
  buyer: { id: number; nickname?: string; first_name?: string; last_name?: string };
  order_items: {
    item: { id: string; title: string; seller_sku?: string | null; variation_attributes?: { name: string; value_name: string }[] };
    quantity: number;
    unit_price: number;
    sale_fee?: number;
  }[];
  payments?: { id: number; status: string; marketplace_fee?: number; payment_method_id?: string; date_approved?: string | null }[];
  shipping?: { id: number | null } | null;
}

const centavos = (n: number) => Math.round(n * 100) / 100;
const diaAR = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Argentina/Buenos_Aires" });

/** Lo que cobra ML por vender una orden. marketplace_fee del pago es el total; si no viene, sale_fee (por unidad). */
function cargoPorVender(o: OrdenML) {
  const pagos = (o.payments || []).filter((p) => p.status === "approved").reduce((s, p) => s + (Number(p.marketplace_fee) || 0), 0);
  if (pagos > 0) return pagos;
  return o.order_items.reduce((s, it) => s + (Number(it.sale_fee) || 0) * it.quantity, 0);
}

/** Lo que pagamos nosotros del envío (envío gratis o bonificado). 0 si lo paga el comprador. */
async function costoEnvio(access: string, envioId: number | null | undefined) {
  if (!envioId) return 0;
  try {
    const c = await ml<{ senders?: { cost?: number }[] }>(access, `/shipments/${envioId}/costs`, { "x-format-new": "true" });
    return (c.senders || []).reduce((s, x) => s + (Number(x.cost) || 0), 0);
  } catch (err) {
    console.warn(`[ml] No se pudo leer el costo del envío ${envioId}`, err);
    return 0;
  }
}

async function leerPedidoHub(id: string): Promise<Record<string, unknown> | null> {
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_web_orders?id=eq.${encodeURIComponent(id)}&select=payload`, { headers: cabeceras(), cache: "no-store" });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const filas = (await res.json()) as { payload: Record<string, unknown> }[];
  return filas[0]?.payload ?? null;
}

/** Las ventas quedan con la fecha de la compra en ML (aplicar_pedido_web pone la de hoy). */
async function corregirFecha(id: string, dia: string) {
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_sales?payload->>webOrderId=eq.${encodeURIComponent(id)}&select=id,payload`, { headers: cabeceras(), cache: "no-store" });
  if (!res.ok) return;
  const filas = (await res.json()) as { id: string; payload: Record<string, unknown> }[];
  for (const f of filas) {
    if (f.payload.date === dia) continue;
    await fetch(`${baseSupabase()}/rest/v1/sanzo_sales?id=eq.${encodeURIComponent(f.id)}`, {
      method: "PATCH",
      headers: { ...cabeceras(), Prefer: "return=minimal" },
      body: JSON.stringify({ payload: { ...f.payload, date: dia }, updated_at: new Date().toISOString() }),
    });
  }
}

export type ResultadoOrden = "ok" | "ya_aplicado" | "no_pagada" | "revisar" | "monto_distinto" | string;

/**
 * Carga una venta de ML en el Hub. Si es parte de un carrito (pack), carga el carrito entero como una sola
 * compra (un pedido = 1 venta, como en la web). Se puede llamar muchas veces: lo ya cargado no se repite.
 */
export async function cargarOrden(ordenId: string | number, cache?: { access: string; userId: number }): Promise<{ id: string; resultado: ResultadoOrden }> {
  const { access, userId } = cache ?? (await token());
  const primera = await ml<OrdenML>(access, `/orders/${ordenId}`);
  let ordenes = [primera];
  if (primera.pack_id) {
    try {
      const pack = await ml<{ orders?: { id: number }[] }>(access, `/packs/${primera.pack_id}`);
      const ids = (pack.orders || []).map((o) => o.id).filter((x) => x !== primera.id);
      ordenes = [primera, ...(await Promise.all(ids.map((x) => ml<OrdenML>(access, `/orders/${x}`))))];
    } catch (err) {
      console.warn(`[ml] No se pudo leer el carrito ${primera.pack_id}; va solo la orden ${primera.id}`, err);
    }
  }
  const id = primera.pack_id ? `ML-C${primera.pack_id}` : `ML-${primera.id}`;
  const pagadas = ordenes.filter((o) => o.status === "paid");
  if (!pagadas.length) return { id, resultado: "no_pagada" };

  const previo = await leerPedidoHub(id);
  if (previo?.aplicado) return { id, resultado: "ya_aplicado" };

  const b = primera.buyer || ({} as OrdenML["buyer"]);
  const nombre = [b.first_name, b.last_name].filter(Boolean).join(" ").trim() || b.nickname || `Comprador ${b.id}`;
  const fecha = primera.date_closed || primera.date_created;

  const ventas: Record<string, unknown>[] = [];
  const items: Record<string, unknown>[] = [];
  let sinProducto = false;
  let cargo = 0;
  let envio = 0;
  for (const o of pagadas) {
    cargo += cargoPorVender(o);
    envio += await costoEnvio(access, o.shipping?.id);
    for (const it of o.order_items) {
      const opcion = (it.item.variation_attributes || []).map((a) => `${a.name}: ${a.value_name}`).join(" · ");
      const p = productoDe(it.item.id, it.item.title);
      const producto = p ? getProducto(p.producto) : undefined;
      items.push({
        nombre: producto?.nombre ?? it.item.title,
        opcion,
        personalizacion: p?.personalizado ? "Personalizado (el texto se coordina por mensaje en ML)" : "",
        publicacion: it.item.title,
        cantidad: it.quantity,
        subtotal: it.unit_price * it.quantity,
      });
      if (!producto) {
        sinProducto = true;
        continue;
      }
      const piezas = piezasHub(producto);
      const pesoTotal = piezas.reduce((s, x) => s + x.peso, 0);
      const detalle = [it.item.title, opcion, p?.personalizado ? "Personalizado" : ""].filter(Boolean).join(" · ");
      for (const x of piezas) {
        ventas.push({
          id: `${id}-${ventas.length + 1}`,
          productId: x.id,
          qty: it.quantity,
          unitPrice: centavos(it.unit_price * (x.peso / pesoTotal)),
          shipping: 0,
          channel: "Mercado Libre",
          payment: "Mercado Libre",
          status: "Pagado",
          clientName: nombre,
          clientHandle: "",
          origen: "mercadolibre",
          notes: `Mercado Libre ${o.id} · ${detalle}`,
        });
      }
    }
  }
  const total = pagadas.reduce((s, o) => s + Number(o.total_amount || 0), 0);
  const payload = {
    ...(previo ?? {}),
    numero: id,
    canal: "mercadolibre",
    createdAt: primera.date_created,
    estado: sinProducto ? "revisar" : "a_coordinar",
    medioPago: "mercadolibre",
    aplicado: false,
    pagoOnline: true,
    cliente: { nombre, entrega: "mercadolibre", usuarioML: b.nickname || "" },
    items,
    subtotal: total,
    ahorro: 0,
    envio: envio > 0 ? "Envío por Mercado Libre (lo pagamos nosotros)" : "Envío por Mercado Libre",
    total,
    // Lo que se queda ML: cargo por vender + envío a nuestro cargo. El Hub lo resta como comisión.
    comisionML: centavos(cargo + envio),
    ml: {
      ordenes: pagadas.map((o) => o.id),
      packId: primera.pack_id,
      comprador: b.nickname || "",
      compradorId: b.id,
      cargoPorVender: centavos(cargo),
      costoEnvio: centavos(envio),
      envioId: primera.shipping?.id ?? null,
      link: `https://www.mercadolibre.com.ar/ventas/${primera.pack_id ?? primera.id}/detalle`,
      vendedor: userId,
    },
    ventas,
  };
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_web_orders`, {
    method: "POST",
    headers: { ...cabeceras(), Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ id, payload, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);

  if (sinProducto) {
    if (!previo) await avisarAlCelular(`Venta en Mercado Libre ${formatearPrecio(total)}`, `No reconocí el producto (${items.map((i) => i.publicacion).join(", ")}). Revisala en Pedidos web del Hub.`, "pago");
    return { id, resultado: "revisar" };
  }
  const pago = {
    id: pagadas.map((o) => o.id).join(","),
    estado: "approved",
    detalle: "mercadolibre",
    monto: total,
    medio: "mercadolibre",
    fecha,
  };
  const r = (await supabase("rpc/aplicar_pedido_web", { p_id: id, p_pago: pago })) as string;
  if (r === "ok") {
    await corregirFecha(id, diaAR(fecha));
    const queda = total - cargo - envio;
    await avisarAlCelular(
      `Venta en Mercado Libre ${formatearPrecio(total)}`,
      `${items.map((i) => `${Number(i.cantidad) > 1 ? `${i.cantidad}x ` : ""}${i.nombre}`).join(" + ")} · ${nombre}. ML se queda ${formatearPrecio(cargo + envio)}, quedan ${formatearPrecio(queda)}. Ya está en ventas del Hub.`,
      "pago",
    );
  }
  return { id, resultado: r };
}

/** Trae las ventas pagadas de los últimos `dias` días y carga las que falten. */
export async function sincronizar(dias = 30) {
  const t = await token();
  const desde = new Date(Date.now() - dias * 864e5).toISOString().replace(/\.\d{3}Z$/, ".000-00:00");
  const q = new URLSearchParams({ seller: String(t.userId), "order.status": "paid", "order.date_created.from": desde, sort: "date_desc", limit: "50" });
  const r = await ml<{ results: OrdenML[] }>(t.access, `/orders/search?${q}`);
  const vistos = new Set<string>();
  const resultados: { id: string; resultado: string }[] = [];
  for (const o of r.results || []) {
    const clavePack = o.pack_id ? `C${o.pack_id}` : String(o.id);
    if (vistos.has(clavePack)) continue;
    vistos.add(clavePack);
    try {
      resultados.push(await cargarOrden(o.id, t));
    } catch (err) {
      console.error(`[ml] No se pudo cargar la orden ${o.id}`, err);
      resultados.push({ id: `ML-${o.id}`, resultado: "error" });
    }
  }
  const c = await leerConexion();
  if (c) await guardarConexion({ ...c, ultimaSincronizacion: new Date().toISOString() });
  return { revisadas: resultados.length, nuevas: resultados.filter((x) => x.resultado === "ok").length, resultados };
}

/** ¿El aviso es de nuestra app y nuestra cuenta? */
export async function avisoEsNuestro(userId: unknown, appId: unknown) {
  if (appId != null && String(appId) !== clientId()) return false;
  const c = await leerConexion();
  return !!c?.conectado && String(c.userId) === String(userId);
}

// ---------- Preguntas ----------
// ML avisa cada pregunta nueva (tema questions): llega un aviso al celular con la pregunta. En el Hub
// (pestaña Mercado Libre) se ven las que faltan responder y se contestan desde ahí.
interface PreguntaML {
  id: number;
  text: string;
  status: string;
  date_created: string;
  item_id: string;
  from?: { id: number };
  answer?: { text: string; date_created: string } | null;
}

const titulos = new Map<string, string>();
async function tituloPublicacion(access: string, itemId: string) {
  if (titulos.has(itemId)) return titulos.get(itemId)!;
  try {
    const it = await ml<{ title: string; permalink?: string; thumbnail?: string }>(access, `/items/${itemId}?attributes=title`);
    titulos.set(itemId, it.title);
    return it.title;
  } catch {
    return itemId;
  }
}

export async function avisarPregunta(preguntaId: string | number) {
  const { access } = await token();
  const p = await ml<PreguntaML>(access, `/questions/${preguntaId}?api_version=4`);
  if (p.status !== "UNANSWERED") return "ya_respondida";
  const titulo = await tituloPublicacion(access, p.item_id);
  await avisarAlCelular(`Pregunta en Mercado Libre`, `"${p.text}" · ${titulo}. Respondela desde el Hub (Mercado Libre) o desde ML.`, "pedido");
  return "ok";
}

/** Preguntas sin responder (y las últimas respondidas), con el título de la publicación. */
export async function preguntas() {
  const t = await token();
  const buscar = (estado: string, limite: number) =>
    ml<{ questions: PreguntaML[] }>(t.access, `/questions/search?seller_id=${t.userId}&api_version=4&status=${estado}&sort_fields=date_created&sort_types=DESC&limit=${limite}`).then(
      (r) => r.questions || [],
    );
  const [abiertas, respondidas] = await Promise.all([buscar("UNANSWERED", 50), buscar("ANSWERED", 10)]);
  const todas = [...abiertas, ...respondidas];
  await Promise.all([...new Set(todas.map((q) => q.item_id))].map((id) => tituloPublicacion(t.access, id)));
  return todas.map((q) => ({
    id: q.id,
    texto: q.text,
    fecha: q.date_created,
    estado: q.status,
    publicacion: titulos.get(q.item_id) || q.item_id,
    itemId: q.item_id,
    respuesta: q.answer?.text || "",
    respondidaAt: q.answer?.date_created || "",
  }));
}

/** Respuesta escrita en el Hub: se guarda en sanzo_state ("ml_respuestas") y recién ahí se manda a ML. */
export async function responderPregunta(preguntaId: number) {
  const res = await fetch(`${baseSupabase()}/rest/v1/sanzo_state?id=eq.ml_respuestas&select=payload`, { headers: cabeceras(), cache: "no-store" });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  const filas = (await res.json()) as { payload: Record<string, { texto: string }> }[];
  const texto = filas[0]?.payload?.[String(preguntaId)]?.texto?.trim();
  if (!texto) throw new Error("No encontré la respuesta guardada.");
  if (texto.length > 2000) throw new Error("La respuesta es muy larga (máximo 2000 letras).");
  const { access } = await token();
  const r = await fetch(`${API}/answers`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({ question_id: preguntaId, text: texto }),
  });
  if (!r.ok) throw new Error(`ML ${r.status}: ${await r.text()}`);
}
