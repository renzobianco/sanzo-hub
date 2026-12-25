import nodemailer from "nodemailer";
import { puntoGuardado, retiro } from "@/data/envios";
import { mails, textosMail as t, type MarcaMail } from "@/data/mails";
import { sitio } from "@/data/products";
import { textosQr } from "@/data/qr";
import { opcionParaVer } from "./combos";
import { formatearPrecio } from "./formato";
import { esGrabado } from "./grabado";
import { urlSitio, type PedidoGuardado } from "./hub";
import { esc, piezasMail } from "./mailDiseno";
import { linkQr } from "./qr";
import { leerQr } from "./qrBase";

// Mail de confirmación al cliente cuando Mercado Pago aprueba el pago, cuando el Hub confirma una transferencia,
// o apenas hace el pedido si paga en efectivo al retirar (ahí todavía no pagó: "te estamos esperando"); y el del seguimiento.
// Los pedidos de Grabados salen de su cuenta (GRABADOS_GMAIL_USUARIO + GRABADOS_GMAIL_CLAVE_APP) y los demás de la de Pets
// (GMAIL_USUARIO + GMAIL_CLAVE_APP). La clave es una "contraseña de aplicación" de Google, no la clave normal.
// Sin ninguna no se manda nada. Si falla, solo queda en los logs: el pago ya está registrado.
// Los textos están en data/mails.ts y el diseño en lib/mailDiseno.ts.

/** De qué marca es el pedido. Con cosas de las dos es de Pets, igual que en el búnker: es un solo paquete y un solo mail. */
export function marcaDelPedido(p: PedidoGuardado): MarcaMail {
  const v = p.ventas ?? [];
  return v.length > 0 && v.every((x) => esGrabado(x.productId ?? "")) ? "grabados" : "pets";
}

/** La cuenta de esa marca. Mientras Grabados no tenga la suya cargada, sus mails salen de la de Pets. */
function cuentaDe(marca: MarcaMail) {
  const cuenta = (usuario?: string, clave?: string) => {
    const [user, pass] = [usuario?.trim(), clave?.replace(/\s+/g, "")];
    return user && pass ? { user, pass } : null;
  };
  const { GRABADOS_GMAIL_USUARIO, GRABADOS_GMAIL_CLAVE_APP, GMAIL_USUARIO, GMAIL_CLAVE_APP } = process.env;
  return (marca === "grabados" && cuenta(GRABADOS_GMAIL_USUARIO, GRABADOS_GMAIL_CLAVE_APP)) || cuenta(GMAIL_USUARIO, GMAIL_CLAVE_APP);
}

async function mandar(marca: MarcaMail, auth: { user: string; pass: string }, para: string, mail: Mail) {
  await nodemailer.createTransport({ service: "gmail", auth }).sendMail({ from: `${mails[marca].remitente} <${auth.user}>`, to: para, subject: mail.asunto, html: mail.html, text: mail.texto });
}

interface Mail {
  asunto: string;
  html: string;
  texto: string;
}

function textoEntrega(p: PedidoGuardado) {
  const c = p.cliente;
  if (c.entrega === "retiro") return `Lo retirás en ${puntoGuardado(c.puntoRetiro).direccion}. ${retiro.horarios} Escribinos por WhatsApp para coordinar el día.`;
  if (c.entrega === "sucursal")
    return c.sucursalNombre
      ? `Te lo mandamos a la sucursal ${c.sucursalNombre} de Correo Argentino (${c.sucursalDireccion}). Te avisamos cuando lo despachemos.`
      : `Te lo mandamos a una sucursal de Correo Argentino en ${c.localidad}, ${c.provincia}. Te avisamos cuando lo despachemos.`;
  const piso = c.pisoDepto ? `, ${c.pisoDepto}` : "";
  return `Te lo mandamos a ${c.calle} ${c.altura}${piso}, ${c.localidad}, ${c.provincia}. Te avisamos cuando lo despachemos.`;
}

/** Las chapitas con QR del pedido, con el link para cambiar los datos. Si la base no responde, el mail sale igual, sin eso. */
async function linksQr(p: PedidoGuardado) {
  const codigos = [...new Set(p.items.flatMap((i) => [...(i.opcion ?? "").matchAll(/Atrás: QR ([A-Z2-9]{7})/g)].map((m) => m[1])))];
  const filas = await Promise.all(codigos.map((c) => leerQr(c).catch(() => null)));
  return filas.flatMap((f) => (f ? [{ mascota: f.mascota, link: `${urlSitio()}${linkQr(f.codigo, f.clave)}` }] : []));
}

const saludo = (p: PedidoGuardado) => {
  const nombre = p.cliente.nombre.trim().split(/\s+/)[0] || "";
  return `Hola${nombre ? ` ${nombre}` : ""}, `;
};
const itemsDe = (p: PedidoGuardado) =>
  p.items.map((i) => ({
    nombre: i.nombre,
    opcion: i.opcion ?? "",
    titulo: `${i.cantidad > 1 ? `${i.cantidad} x ` : ""}${i.nombre}`,
    detalle: [i.opcion && opcionParaVer(i.opcion), i.personalizacion && `Personalizado: ${i.personalizacion}`].filter(Boolean).join(" · "),
    precio: formatearPrecio(i.subtotal),
  }));

export function armarConfirmacion(p: PedidoGuardado, qrs: { mascota: string; link: string }[] = []): Mail {
  const marca = marcaDelPedido(p);
  const d = piezasMail(marca);
  const efectivo = p.medioPago === "efectivo";
  const { arriba, titulo, mensaje, foto, alt } = d.m.tipos[efectivo ? "retiro" : "pago"];
  const seRetira = p.cliente.entrega === "retiro";
  const entrega = textoEntrega(p);
  const items = itemsDe(p);
  const cuentas: [string, string][] = [
    ...(p.ahorro > 0 ? [["Promo", `− ${formatearPrecio(p.ahorro)}`] as [string, string]] : []),
    ...(p.descuentoTransferencia ? [["Descuento por transferencia", `− ${formatearPrecio(p.descuentoTransferencia)}`] as [string, string]] : []),
    ["Envío", p.envio],
  ];
  const total: [string, string] = [efectivo ? "Pagás en efectivo" : "Total pagado", formatearPrecio(p.total)];

  const html = d.armar({
    previa: `${titulo}. Pedido ${p.numero}.`,
    foto,
    alt,
    arriba,
    titulo,
    mensaje: esc(saludo(p) + mensaje),
    numero: p.numero,
    partes: [
      d.fila(d.pasos(seRetira ? t.pasos.retiro : t.pasos.envio, 2), 0, 34),
      d.fila(`${d.rotulo(t.lleva)}<div style="height:8px;line-height:8px;font-size:1px">&nbsp;</div>${d.items(items)}${d.totales(cuentas, total)}`),
      d.fila(d.caja(d.rotulo(seRetira ? t.retiro : t.entrega) + d.parrafo(esc(entrega)))),
      ...(qrs.length
        ? [d.fila(d.caja(d.rotulo(textosQr.gracias.eyebrow) + d.parrafo(esc(textosQr.gracias.texto)) + qrs.map((q) => d.parrafo(`<a href="${esc(q.link)}" style="color:${d.c.acento}">${textosQr.gracias.boton}: ${esc(q.mascota)}</a>`, 8)).join("")))]
        : []),
    ],
  });

  const texto = [
    saludo(p) + mensaje,
    "",
    `Pedido ${p.numero}`,
    ...items.map((i) => `${i.titulo}${i.detalle ? ` (${i.detalle})` : ""}: ${i.precio}`),
    ...cuentas.map(([a, b]) => `${a}: ${b}`),
    `${total[0]}: ${total[1]}`,
    "",
    `Entrega: ${entrega}`,
    ...(qrs.length ? ["", textosQr.gracias.texto, ...qrs.map((q) => `${q.mascota}: ${q.link}`)] : []),
    ...(sitio.whatsapp.numero ? ["", `WhatsApp: https://wa.me/${sitio.whatsapp.numero}`] : []),
    "",
    d.m.despedida,
  ].join("\n");
  return { asunto: `${efectivo ? "Te estamos esperando" : "Recibimos tu pago"} · pedido ${p.numero}`, html, texto };
}

/** Devuelve true si el mail salió. */
export async function mandarConfirmacionAlCliente(p: PedidoGuardado): Promise<boolean> {
  const marca = marcaDelPedido(p);
  const cuenta = cuentaDe(marca);
  const para = p.cliente.email?.trim();
  if (!cuenta || !para) return false;
  try {
    await mandar(marca, cuenta, para, armarConfirmacion(p, await linksQr(p)));
    return true;
  } catch (err) {
    console.error(`[mail-cliente] No se pudo mandar la confirmación del pedido ${p.numero} a ${para}`, err);
    return false;
  }
}

export const SEGUIMIENTO_CORREO = "https://www.correoargentino.com.ar/formularios/e-commerce";

export function armarSeguimiento(p: PedidoGuardado, codigo: string, facil: string): Mail {
  const marca = marcaDelPedido(p);
  const d = piezasMail(marca);
  const { arriba, titulo, foto, alt } = d.m.tipos.envio;
  const mensaje = d.m.tipos.envio.mensaje.replace("{destino}", p.cliente.entrega === "sucursal" ? " a la sucursal" : "");
  // Con el número de Fácil Uno el link abre directo el seguimiento; si no, la página del Correo (hay que pegar el código).
  const link = facil ? `https://www.facil.uno/seguimiento/${facil.toLowerCase()}` : SEGUIMIENTO_CORREO;
  const ayuda = facil ? "" : t.ayudaCorreo;
  const html = d.armar({
    previa: `Seguilo con el código ${codigo}.`,
    foto,
    alt,
    arriba,
    titulo,
    mensaje: esc(saludo(p) + mensaje),
    numero: p.numero,
    partes: [
      d.fila(d.pasos(t.pasos.envio, 3), 0, 30),
      d.fila(
        `<div style="text-align:center">${d.caja(
          `<div style="text-align:center">${d.rotulo(t.codigo)}<p style="margin:0 0 18px;${d.letra};font-size:24px;letter-spacing:1px;color:${d.c.tinta};word-break:break-all">${esc(codigo)}</p>${d.boton(link, t.seguir)}${ayuda ? `<p style="margin:16px 0 0;${d.letra};font-size:14px;line-height:1.5;color:${d.c.suave}">${esc(ayuda)}</p>` : ""}</div>`,
        )}</div>`,
      ),
      d.fila(`${d.rotulo(t.lleva)}<div style="height:8px;line-height:8px;font-size:1px">&nbsp;</div>${d.items(itemsDe(p).map((i) => ({ ...i, precio: undefined })))}`, 0, 12),
    ],
  });
  const texto = [
    `${saludo(p)}${mensaje}`,
    "",
    `Pedido ${p.numero}`,
    `Tu código de seguimiento es ${codigo}`,
    `Lo podés seguir acá: ${link}`,
    ...(ayuda ? [ayuda] : []),
    "",
    d.m.despedida,
  ].join("\n");
  return { asunto: `${titulo} · pedido ${p.numero}`, html, texto };
}

/** Mail al cliente con el código de seguimiento, cuando dejamos el paquete en el Correo. Tira error si no se pudo. */
export async function mandarSeguimientoAlCliente(p: PedidoGuardado, codigo: string, facil = "") {
  const marca = marcaDelPedido(p);
  const cuenta = cuentaDe(marca);
  const para = p.cliente.email?.trim();
  if (!cuenta) throw new Error("Falta configurar el Gmail de sanzo en Vercel.");
  if (!para) throw new Error("El pedido no tiene mail.");
  await mandar(marca, cuenta, para, armarSeguimiento(p, codigo, facil));
}
