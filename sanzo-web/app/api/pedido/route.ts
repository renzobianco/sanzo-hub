import { puntoRetiro } from "@/data/envios";
import { NextResponse } from "next/server";
import { pausa, pedidosEnPausa } from "@/data/pausa";
import { calcularTotales, type LineaCarrito, type Totales } from "@/lib/carrito";
import { detalleEnvio, formatearPrecio, textoEnvio } from "@/lib/formato";
import { crearPreferencia, pagoOnlineActivo, sePuedeCobrar } from "@/lib/mercadopago";
import type { PedidoEntrada, PedidoRespuesta } from "@/lib/pedido";
import { avisarAlCelular } from "@/lib/aviso";
import { esImagenNuestra, guardarPedidoEnHub, hubActivo, leerPedidoEnHub, leerPedidosTransferencia, marcarCuponUsado, validarCupon } from "@/lib/hub";
import { montoLibre } from "@/lib/transferenciasMP";
import { mandarConfirmacionAlCliente } from "@/lib/mailCliente";
import { aplicarCupon } from "@/lib/cupon";
import { imagenesPersonalizacion, textoPersonalizacion, type DisenoPieza, type Personalizacion } from "@/lib/personalizacion";
import { textoOpcion } from "@/lib/combos";
import { validarCheckout, type DatosCheckout } from "@/lib/validacion";
import { metaDelPedido } from "@/lib/meta/capi";
import { descuentoTransferencia, totalTransferencia, transferenciaLista } from "@/lib/transferencia";
import { comoNosConociste, transferencia as datosTransferencia } from "@/data/products";
import type { Transferencia } from "@/lib/hub";

export const runtime = "nodejs";

function numeroPedido() {
  // Corto y ordenable: SZ- + timestamp en base 36 (ej. SZ-MG8K2Q).
  return `SZ-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function str(v: unknown, max = 300) {
  return typeof v === "string" ? v.slice(0, max) : "";
}

/** Solo recorta y tipa; la validación real la hace resolverLineas (descarta la línea si no es válida). */
function limpiarPersonalizacion(p: unknown): Personalizacion | undefined {
  const base = limpiarDiseno(p);
  if (!base) return undefined;
  const o = p as Record<string, unknown>;
  // Un diseño por pieza (kits y combos): cada uno se limpia igual; null = esa pieza va sin personalizar.
  const piezas =
    o.piezas && typeof o.piezas === "object"
      ? Object.fromEntries(Object.entries(o.piezas as Record<string, unknown>).slice(0, 10).map(([pz, d]) => [str(pz, 30), d === null ? null : limpiarDiseno(d) ?? null]))
      : undefined;
  return {
    ...base,
    // Dónde va el parche en cada pieza (lo valida normalizarPersonalizacion).
    posiciones: o.posiciones && typeof o.posiciones === "object" ? (o.posiciones as Personalizacion["posiciones"]) : undefined,
    piezas,
  };
}

function limpiarDiseno(p: unknown): DisenoPieza | undefined {
  if (!p || typeof p !== "object") return undefined;
  const o = p as Record<string, unknown>;
  const imagenUrl = str(o.imagenUrl, 400);
  return {
    forma: str(o.forma, 30),
    formaOtra: typeof o.formaOtra === "string" ? str(o.formaOtra, 120) : undefined,
    material: str(o.material, 30),
    color: str(o.color, 30),
    ancho: Number(o.ancho),
    alto: Number(o.alto),
    modo: o.modo === "imagen" ? "imagen" : "nombre",
    nombre: str(o.nombre, 40),
    telefono: typeof o.telefono === "string" ? str(o.telefono, 30) : undefined,
    linea2: typeof o.linea2 === "string" ? str(o.linea2, 40) : undefined,
    fuente: str(o.fuente, 30),
    // Solo links de imágenes que subimos nosotros.
    imagenUrl: imagenUrl && esImagenNuestra(imagenUrl) ? imagenUrl : undefined,
  };
}

/** Link de una imagen subida por nosotros (Supabase Storage); cualquier otra cosa se descarta. */
function imagenNuestra(u: unknown) {
  const url = str(u, 400);
  return url && esImagenNuestra(url) ? url : undefined;
}

function limpiarCliente(c: Partial<DatosCheckout> | undefined): DatosCheckout {
  return {
    nombre: str(c?.nombre),
    dni: str(c?.dni, 20),
    email: str(c?.email),
    celular: str(c?.celular, 40),
    entrega: c?.entrega === "sucursal" || c?.entrega === "retiro" ? c.entrega : "domicilio",
    puntoRetiro: puntoRetiro(str(c?.puntoRetiro, 40)).id,
    calle: str(c?.calle),
    altura: str(c?.altura, 20),
    pisoDepto: str(c?.pisoDepto, 60),
    referencia: str(c?.referencia),
    sucursalNombre: c?.entrega === "sucursal" ? str(c?.sucursalNombre, 120) : "",
    sucursalDireccion: c?.entrega === "sucursal" ? str(c?.sucursalDireccion, 200) : "",
    provincia: str(c?.provincia, 80),
    localidad: str(c?.localidad, 120),
    codigoPostal: str(c?.codigoPostal, 12),
    notas: str(c?.notas, 1000),
    comoNosConociste: comoNosConociste.opciones.some((o) => o.valor === c?.comoNosConociste) ? str(c?.comoNosConociste, 20) : "",
  };
}

function armarMail(numero: string, c: DatosCheckout, t: Totales, pago: string, transf?: Transferencia) {
  const entrega =
    c.entrega === "retiro"
      ? `RETIRA EN PERSONA en ${puntoRetiro(c.puntoRetiro).direccion} (coordinar el día por WhatsApp)`
      : c.entrega === "domicilio"
        ? "Envío a domicilio"
        : `Retiro en sucursal de Correo Argentino${c.sucursalNombre ? `: ${c.sucursalNombre} (${c.sucursalDireccion})` : ""}`;
  const direccion =
    c.entrega === "domicilio"
      ? [`${c.calle} ${c.altura}`, c.pisoDepto && `Piso/depto: ${c.pisoDepto}`, c.referencia && `Referencia: ${c.referencia}`]
          .filter(Boolean)
          .join(" · ")
      : c.entrega === "sucursal" && c.calle
        ? [`${c.calle} ${c.altura} (su casa; va a sucursal)`, c.referencia && `Sucursal que prefiere: ${c.referencia}`].filter(Boolean).join(" · ")
        : "—";
  const zona = detalleEnvio(t.envio) ? ` (${detalleEnvio(t.envio)})` : "";
  const envio = `${textoEnvio(t.envio)}${zona}`;

  const filas: [string, string][] = [
    ["Nombre", c.nombre],
    ["DNI", c.dni],
    ["Email", c.email],
    ["Celular", c.celular],
    ["Entrega", entrega],
    ["Dirección", direccion],
    ["Provincia", c.provincia],
    ["Localidad", c.localidad],
    ["Código postal", c.codigoPostal.toUpperCase()],
    ["Notas", c.notas || "—"],
    ["Pago", pago],
  ];

  const items = t.lineas.map((l) => ({
    nombre:
      l.producto.nombre +
      (l.opcion ? ` (${textoOpcion(l.producto, l.opcion)})` : "") +
      (l.personalizacion ? ` — PERSONALIZADO: ${textoPersonalizacion(l.personalizacion)}` : ""),
    imagenes: l.personalizacion
      ? imagenesPersonalizacion(l.personalizacion).map((i) => ({ pieza: i.pieza, url: i.url ?? "FALTA LA IMAGEN: la manda por WhatsApp" }))
      : l.imagen || l.imagenAtras || l.guia
        ? [
            ...(l.imagen ? [{ pieza: l.imagenAtras ? "Chapita adelante" : "Chapita", url: l.imagen }] : []),
            ...(l.imagenAtras ? [{ pieza: "Chapita atrás", url: l.imagenAtras }] : []),
            ...(l.guia ? [{ pieza: "Así queda", url: l.guia }] : []),
          ]
        : [],
    cantidad: l.cantidad,
    unitario: formatearPrecio(l.unitario),
    subtotal: formatearPrecio(l.subtotal),
  }));

  const td = 'style="padding:6px 10px;border-bottom:1px solid #E8DCCB;vertical-align:top"';
  const html = `
  <div style="font-family:Arial,sans-serif;color:#251D16;max-width:640px">
    <h2 style="font-weight:400;letter-spacing:2px">Nuevo pedido ${esc(numero)}</h2>
    <table style="border-collapse:collapse;width:100%;margin-bottom:20px">
      ${filas.map(([k, v]) => `<tr><td ${td}><b>${esc(k)}</b></td><td ${td}>${esc(v)}</td></tr>`).join("")}
    </table>
    <table style="border-collapse:collapse;width:100%">
      <tr><th align="left" ${td}>Producto</th><th ${td}>Cant.</th><th align="right" ${td}>Unitario</th><th align="right" ${td}>Subtotal</th></tr>
      ${items
        .map(
          (i) =>
            `<tr><td ${td}>${esc(i.nombre)}${
              i.imagenes.map((m) => (m.url.startsWith("https://") ? `<br><a href="${esc(m.url)}">Ver imagen para grabar${m.pieza ? ` (${esc(m.pieza)})` : ""}</a>` : `<br><b>${esc(m.url)}${m.pieza ? ` (${esc(m.pieza)})` : ""}</b>`)).join("")
            }</td><td align="center" ${td}>${i.cantidad}</td><td align="right" ${td}>${i.unitario}</td><td align="right" ${td}>${i.subtotal}</td></tr>`,
        )
        .join("")}
      <tr><td colspan="3" align="right" ${td}>Subtotal</td><td align="right" ${td}>${formatearPrecio(t.subtotal)}</td></tr>
      ${t.descuentos.map((d) => `<tr><td colspan="3" align="right" ${td}>${d.directo ? "" : "Armó el "}${esc(d.texto)}</td><td align="right" ${td}>− ${formatearPrecio(d.monto)}</td></tr>`).join("")}
      <tr><td colspan="3" align="right" ${td}>Envío</td><td align="right" ${td}>${esc(envio)}</td></tr>
      ${transf ? `<tr><td colspan="3" align="right" ${td}>Descuento por transferencia</td><td align="right" ${td}>− ${formatearPrecio(transf.descuento)}</td></tr>` : ""}
      <tr><td colspan="3" align="right" ${td}><b>${transf ? "Total a transferir" : "Total"}</b></td><td align="right" ${td}><b>${formatearPrecio(transf ? transf.monto : t.total)}${
        t.envio.tipo === "cotizar" ? " + envío" : ""
      }</b></td></tr>
    </table>
  </div>`;

  const texto = [
    `Nuevo pedido ${numero}`,
    "",
    ...filas.map(([k, v]) => `${k}: ${v}`),
    "",
    ...items.map((i) => `${i.cantidad} x ${i.nombre} — ${i.subtotal}${i.imagenes.map((m) => `\n   Imagen para grabar${m.pieza ? ` (${m.pieza})` : ""}: ${m.url}`).join("")}`),
    `Subtotal: ${formatearPrecio(t.subtotal)}`,
    ...t.descuentos.map((d) => `${d.directo ? "" : "Armó el "}${d.texto}:− ${formatearPrecio(d.monto)}`),
    `Envío: ${envio}`,
    ...(transf ? [`Descuento por transferencia: − ${formatearPrecio(transf.descuento)}`] : []),
    `${transf ? "Total a transferir" : "Total"}: ${formatearPrecio(transf ? transf.monto : t.total)}${t.envio.tipo === "cotizar" ? " + envío" : ""}`,
  ].join("\n");

  return { html, texto };
}

export async function POST(req: Request) {
  if (pedidosEnPausa) return NextResponse.json<PedidoRespuesta>({ ok: false, error: pausa.errorPedido }, { status: 503 });

  let body: PedidoEntrada;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json<PedidoRespuesta>({ ok: false, error: "Pedido inválido." }, { status: 400 });
  }

  // Honeypot: los bots completan todo. Respondemos ok sin hacer nada.
  if (body.empresa) return NextResponse.json<PedidoRespuesta>({ ok: true, numero: numeroPedido() });

  const cliente = limpiarCliente(body.cliente);
  const errores = validarCheckout(cliente);
  if (Object.keys(errores).length > 0) {
    return NextResponse.json<PedidoRespuesta>({ ok: false, error: "Revisá los datos del formulario." }, { status: 400 });
  }

  const lineas: LineaCarrito[] = (Array.isArray(body.lineas) ? body.lineas : []).slice(0, 30).map((l) => ({
    key: "",
    productoId: str(l?.productoId, 60),
    // Chapita grabada de los dos lados: la opción puede pasar los 100 caracteres (antes se cortaba en 80 y el pedido no pasaba).
    opcion: str(l?.opcion, 300) || undefined,
    personalizacion: limpiarPersonalizacion(l?.personalizacion),
    imagen: imagenNuestra(l?.imagen),
    imagenAtras: imagenNuestra(l?.imagenAtras),
    guia: imagenNuestra(l?.guia),
    cantidad: Number(l?.cantidad) || 1,
  }));

  let totales = calcularTotales(lineas, {
    provincia: cliente.provincia,
    cp: cliente.codigoPostal,
    entrega: cliente.entrega,
    puntoRetiro: cliente.puntoRetiro,
  });
  if (totales.lineas.length === 0) {
    return NextResponse.json<PedidoRespuesta>({ ok: false, error: "El carrito está vacío." }, { status: 400 });
  }

  // Código de descuento por foto/reseña: se valida acá (no se confía en lo que manda el navegador).
  let cupon: { codigo: string; origen: string } | null = null;
  if (body.cupon) {
    try {
      const v = await validarCupon(str(body.cupon, 30));
      if (v.ok) {
        cupon = { codigo: v.codigo, origen: v.origen };
        totales = aplicarCupon(totales, v.codigo);
      }
    } catch (err) {
      console.error("[pedido] No se pudo validar el código", err);
    }
  }

  const numero = numeroPedido();

  // Transferencia: sin Mercado Pago, con descuento sobre el total. Solo con el envío ya calculado.
  const transf: Transferencia | undefined =
    body.medioPago === "transferencia" && transferenciaLista() && sePuedeCobrar(totales)
      ? { monto: totalTransferencia(totales), descuento: descuentoTransferencia(totales), clave: crypto.randomUUID() }
      : undefined;
  // Que no haya dos pedidos esperando la misma cifra: los pesos que se bajan cuentan como más descuento.
  if (transf && hubActivo()) {
    try {
      const monto = montoLibre(transf.monto, await leerPedidosTransferencia(3));
      transf.descuento += transf.monto - monto;
      transf.monto = monto;
    } catch (err) {
      console.error("[pedido] No se pudo ver si otro pedido espera el mismo monto", err);
    }
  }

  // Efectivo: solo retirando en persona (no hay forma de cobrarlo si se manda por Correo). Sin Mercado Pago.
  const efectivo = !transf && body.medioPago === "efectivo" && cliente.entrega === "retiro";

  // Pago online con Mercado Pago (Checkout Pro): tarjeta de crédito/débito o cuenta de MP.
  // Si no hay credenciales, el envío está "a cotizar" o MP falla, el pedido igual se registra y le escribimos.
  let linkPago: string | undefined;
  if (!transf && !efectivo && pagoOnlineActivo() && sePuedeCobrar(totales)) {
    try {
      linkPago = await crearPreferencia(numero, cliente, totales, new URL(req.url).origin);
    } catch (err) {
      console.error("[pedido] No se pudo crear el pago en Mercado Pago", err);
    }
  }
  const pago = transf
    ? `Transferencia bancaria (${Math.round(datosTransferencia.descuento * 100)}% de descuento): tiene que transferir ${formatearPrecio(transf.monto)}. Confirmalo cuando llegue la plata.`
    : efectivo
    ? `Efectivo al retirarlo en ${puntoRetiro(cliente.puntoRetiro).direccion}. Cobralo al entregarlo.`
    : linkPago
    ? "Online con Mercado Pago. Confirmá el cobro en tu cuenta de MP (referencia: número de pedido)."
    : "A coordinar: escribile con el link de pago.";
  const { html, texto } = armarMail(numero, cliente, totales, pago, transf);

  const apiKey = process.env.RESEND_API_KEY;
  const destino = process.env.PEDIDOS_EMAIL;
  if (!apiKey || !destino) {
    console.log(`\n[pedido] RESEND_API_KEY o PEDIDOS_EMAIL sin configurar. Pedido recibido:\n${texto}\n`);
  } else {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.PEDIDOS_FROM || "sanzo <onboarding@resend.dev>",
          to: destino.split(",").map((s) => s.trim()).filter(Boolean),
          reply_to: cliente.email,
          subject: `Nuevo pedido ${numero} — ${cliente.nombre}${transf ? " (transferencia)" : ""}`,
          html,
          text: texto,
        }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    } catch (err) {
      // Queda en los logs de Vercel para no perder el pedido.
      console.error("[pedido] Falló el envío del mail", err, `\n${texto}`);
      return NextResponse.json<PedidoRespuesta>(
        { ok: false, error: "No pudimos registrar el pedido. Probá de nuevo en un rato o escribinos por Instagram." },
        { status: 502 },
      );
    }
  }

  // Copia en "Pedidos web" del Hub (se pasa a ventas cuando se confirma el pago).
  // Con el bloque meta (cookies de Meta, IP, UTM, event_id) para mandar la compra cuando se apruebe el pago.
  const meta = metaDelPedido(req, numero, totales);
  await guardarPedidoEnHub(numero, cliente, totales, linkPago, meta, transf, efectivo);
  // Efectivo: no hay pago que avise, así que el mail al cliente sale ahora. Si falla, el pedido sigue igual.
  if (efectivo) {
    const guardado = await leerPedidoEnHub(numero).catch((err) => (console.error(`[pedido] No se pudo leer el pedido ${numero}`, err), null));
    if (guardado) await mandarConfirmacionAlCliente(guardado);
  }
  if (cupon?.origen) await marcarCuponUsado(cupon.origen, numero).catch((err) => console.error("[pedido] No se pudo marcar el código como usado", err));

  // Notificación al celular (app ntfy).
  await avisarAlCelular(
    `Nuevo pedido ${numero} · ${formatearPrecio(transf ? transf.monto : totales.total)}${transf ? " · transferencia" : efectivo ? " · efectivo" : ""}`,
    [
      `${cliente.nombre} (${cliente.entrega === "retiro" ? `retira en ${puntoRetiro(cliente.puntoRetiro).direccion}` : cliente.provincia})`,
      ...totales.lineas.map((l) => `${l.cantidad} x ${l.producto.nombre}${l.opcion ? ` (${textoOpcion(l.producto, l.opcion)})` : ""}`),
      transf
        ? `Paga por transferencia: el comprobante de ${formatearPrecio(transf.monto)} lo sube en la web y aparece en Pedidos web.`
        : efectivo
          ? "Paga en efectivo al retirarlo: cóbraselo al entregarlo."
          : linkPago
            ? "Pago online: falta que lo apruebe Mercado Pago."
            : "Pago a coordinar: escribile con el link de pago.",
    ].join("\n"),
  );

  // Sin credenciales de MP: link fijo del producto, solo si es un único producto (1 unidad), al precio
  // del link y sin envío a cobrar (el link de MP tiene precio fijo y no incluye el envío).
  const unica = totales.lineas.length === 1 && totales.lineas[0].cantidad === 1 ? totales.lineas[0] : null;
  const precioFijo = unica !== null && unica.unitario === unica.producto.precio;
  const sinEnvio = totales.envio.tipo === "gratis" || totales.envio.tipo === "retiro";
  const linkFijo = unica && precioFijo && sinEnvio ? unica.producto.linkPago || undefined : undefined;
  const redirigirA = transf || efectivo ? undefined : linkPago ?? linkFijo;

  return NextResponse.json<PedidoRespuesta>({
    ok: true,
    numero,
    redirigirA,
    pagoOnline: !!linkPago,
    total: transf ? transf.monto : totales.total,
    ...(transf ? { transferencia: transf } : {}),
    meta: { eventId: meta.eventId, value: meta.valor, contents: meta.contents, num_items: meta.numItems, personalizado: meta.personalizado },
  });
}
