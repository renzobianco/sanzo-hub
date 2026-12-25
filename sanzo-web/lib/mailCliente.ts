import { opcionParaVer } from "./combos";
import nodemailer from "nodemailer";
import { puntoGuardado, retiro } from "@/data/envios";
import { sitio } from "@/data/products";
import { textosQr } from "@/data/qr";
import { linkQr } from "./qr";
import { leerQr } from "./qrBase";
import { formatearPrecio } from "./formato";
import { urlSitio, type PedidoGuardado } from "./hub";

// Mail de confirmación al cliente cuando Mercado Pago aprueba el pago, cuando el Hub confirma una transferencia,
// o apenas hace el pedido si paga en efectivo al retirar (ahí todavía no pagó: "te estamos esperando"). Sale desde el Gmail de sanzo
// (GMAIL_USUARIO + GMAIL_CLAVE_APP, una "contraseña de aplicación" de Google, no la clave normal).
// Sin esas variables no se manda nada. Si falla, solo queda en los logs: el pago ya está registrado.

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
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

function armar(p: PedidoGuardado, qrs: { mascota: string; link: string }[]) {
  const nombre = p.cliente.nombre.trim().split(/\s+/)[0] || "";
  const entrega = textoEntrega(p);
  const efectivo = p.medioPago === "efectivo";
  const arriba = efectivo ? "Pedido recibido" : "Pago aprobado";
  const titulo = efectivo ? "Te estamos esperando" : "Ya casi sale a pasear";
  const mensaje = efectivo
    ? "recibimos tu pedido y ya lo estamos procesando. Lo pagás en efectivo cuando lo retirás."
    : "recibimos tu pago. Ya estamos preparando tu pedido con cuidado.";
  const total = efectivo ? "Total a pagar en efectivo" : "Total pagado";
  const whatsapp = sitio.whatsapp.numero ? `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(`Hola sanzo! Tengo una consulta por mi pedido ${p.numero}`)}` : "";
  const items = p.items.map((i) => ({
    titulo: `${i.cantidad} x ${i.nombre}`,
    detalle: [i.opcion && opcionParaVer(i.opcion), i.personalizacion && `Personalizado: ${i.personalizacion}`].filter(Boolean).join(" · "),
    precio: formatearPrecio(i.subtotal),
  }));

  const td = 'style="padding:10px 0;border-bottom:1px solid #E8DCCB;vertical-align:top"';
  const html = `
<div style="background:#F4EDE3;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#251D16">
  <div style="max-width:560px;margin:0 auto">
    <img src="${urlSitio()}/logo-sanzo.png" alt="sanzo" width="120" style="display:block;margin:0 auto 28px;width:120px;height:auto">
    <p style="margin:0;text-align:center;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#946037">${arriba}</p>
    <h1 style="margin:10px 0 0;text-align:center;font-weight:400;font-size:24px;letter-spacing:2px;text-transform:uppercase">${titulo}</h1>
    <p style="margin:24px 0 0;font-size:16px;line-height:1.6">Hola${nombre ? ` ${esc(nombre)}` : ""}, ${mensaje}</p>
    <p style="margin:20px 0 0;text-align:center"><span style="display:inline-block;border:1px solid #A39282;padding:8px 18px;font-size:13px;letter-spacing:2px;text-transform:uppercase">Pedido <span style="color:#946037">${esc(p.numero)}</span></span></p>
    <table style="border-collapse:collapse;width:100%;margin-top:24px;font-size:15px">
      ${items
        .map(
          (i) =>
            `<tr><td ${td}>${esc(i.titulo)}${i.detalle ? `<br><span style="font-size:13px;color:#6b5d50">${esc(i.detalle)}</span>` : ""}</td><td align="right" ${td}>${i.precio}</td></tr>`,
        )
        .join("")}
      ${p.ahorro > 0 ? `<tr><td ${td}>Promo</td><td align="right" ${td}>− ${formatearPrecio(p.ahorro)}</td></tr>` : ""}
      ${p.descuentoTransferencia ? `<tr><td ${td}>Descuento por transferencia</td><td align="right" ${td}>− ${formatearPrecio(p.descuentoTransferencia)}</td></tr>` : ""}
      <tr><td ${td}>Envío</td><td align="right" ${td}>${esc(p.envio)}</td></tr>
      <tr><td style="padding:12px 0"><b>${total}</b></td><td align="right" style="padding:12px 0"><b>${formatearPrecio(p.total)}</b></td></tr>
    </table>
    <p style="margin:24px 0 0;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#946037">Entrega</p>
    <p style="margin:8px 0 0;font-size:15px;line-height:1.6">${esc(entrega)}</p>
    ${qrs.length ? `<p style="margin:24px 0 0;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#946037">${textosQr.gracias.eyebrow}</p>
    <p style="margin:8px 0 0;font-size:15px;line-height:1.6">${textosQr.gracias.texto}</p>${qrs.map((q) => `<p style="margin:8px 0 0;font-size:15px"><a href="${q.link}" style="color:#946037">${textosQr.gracias.boton}: ${esc(q.mascota)}</a></p>`).join("")}` : ""}
    ${whatsapp ? `<p style="margin:28px 0 0;text-align:center"><a href="${whatsapp}" style="display:inline-block;background:#946037;color:#F4EDE3;text-decoration:none;padding:12px 24px;font-size:13px;letter-spacing:2px;text-transform:uppercase">Escribinos por WhatsApp</a></p>` : ""}
    <p style="margin:28px 0 0;font-size:15px;line-height:1.6">Gracias por elegir sanzo para sus paseos.</p>
    <p style="margin:24px 0 0;font-size:12px;color:#6b5d50;text-align:center">Si tenés alguna duda, respondé este mail o escribinos por Instagram @${esc(sitio.redes.instagram)}.</p>
  </div>
</div>`;

  const texto = [
    `Hola${nombre ? ` ${nombre}` : ""}, ${mensaje}`,
    "",
    `Pedido ${p.numero}`,
    ...items.map((i) => `${i.titulo}${i.detalle ? ` (${i.detalle})` : ""} — ${i.precio}`),
    ...(p.ahorro > 0 ? [`Promo: − ${formatearPrecio(p.ahorro)}`] : []),
    ...(p.descuentoTransferencia ? [`Descuento por transferencia: − ${formatearPrecio(p.descuentoTransferencia)}`] : []),
    `Envío: ${p.envio}`,
    `${total}: ${formatearPrecio(p.total)}`,
    "",
    `Entrega: ${entrega}`,
    ...(qrs.length ? ["", textosQr.gracias.texto, ...qrs.map((q) => `${q.mascota}: ${q.link}`)] : []),
    ...(whatsapp ? ["", `WhatsApp: ${whatsapp}`] : []),
    "",
    "Gracias por elegir sanzo para sus paseos.",
  ].join("\n");

  return { html, texto };
}

/** Devuelve true si el mail salió. */
export async function mandarConfirmacionAlCliente(p: PedidoGuardado): Promise<boolean> {
  const usuario = process.env.GMAIL_USUARIO?.trim();
  const clave = process.env.GMAIL_CLAVE_APP?.replace(/\s+/g, "");
  const para = p.cliente.email?.trim();
  if (!usuario || !clave || !para) return false;
  try {
    const transporte = nodemailer.createTransport({ service: "gmail", auth: { user: usuario, pass: clave } });
    const { html, texto } = armar(p, await linksQr(p));
    await transporte.sendMail({
      from: `sanzo <${usuario}>`,
      to: para,
      subject: p.medioPago === "efectivo" ? `Te estamos esperando · pedido ${p.numero}` : `Recibimos tu pago · pedido ${p.numero}`,
      html,
      text: texto,
    });
    return true;
  } catch (err) {
    console.error(`[mail-cliente] No se pudo mandar la confirmación del pedido ${p.numero} a ${para}`, err);
    return false;
  }
}

export const SEGUIMIENTO_CORREO = "https://www.correoargentino.com.ar/formularios/e-commerce";

function armarSeguimiento(p: PedidoGuardado, codigo: string, facil: string) {
  // Con el número de Fácil Uno el link abre directo el seguimiento; si no, la página del Correo (hay que pegar el código).
  const link = facil ? `https://www.facil.uno/seguimiento/${facil.toLowerCase()}` : SEGUIMIENTO_CORREO;
  const ayuda = facil
    ? ""
    : 'En la página del Correo elegí "Origen Nacional - Destino Nacional" y pegá el código.';
  const nombre = p.cliente.nombre.trim().split(/\s+/)[0] || "";
  const destino = p.cliente.entrega === "sucursal" ? " a la sucursal" : "";
  const html = `
<div style="background:#F4EDE3;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#251D16">
  <div style="max-width:560px;margin:0 auto">
    <img src="${urlSitio()}/logo-sanzo.png" alt="sanzo" width="120" style="display:block;margin:0 auto 28px;width:120px;height:auto">
    <p style="margin:0;text-align:center;font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#946037">Pedido ${esc(p.numero)}</p>
    <h1 style="margin:10px 0 0;text-align:center;font-weight:400;font-size:24px;letter-spacing:2px;text-transform:uppercase">Tu pedido ya salió</h1>
    <p style="margin:24px 0 0;font-size:16px;line-height:1.6">Hola${nombre ? ` ${esc(nombre)}` : ""}, ya dejamos tu pedido en Correo Argentino${destino}. Este es tu código de seguimiento:</p>
    <p style="margin:20px 0 0;text-align:center"><span style="display:inline-block;border:1px solid #A39282;padding:10px 20px;font-size:18px;letter-spacing:2px">${esc(codigo)}</span></p>
    <p style="margin:24px 0 0;text-align:center"><a href="${link}" style="display:inline-block;background:#946037;color:#F4EDE3;text-decoration:none;padding:12px 24px;font-size:13px;letter-spacing:2px;text-transform:uppercase">Seguir mi envío</a></p>
    ${ayuda ? `<p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#6b5d50;text-align:center">${esc(ayuda)}</p>` : ""}
    <p style="margin:28px 0 0;font-size:15px;line-height:1.6">Gracias por elegir sanzo para sus paseos. 🤎</p>
    <p style="margin:24px 0 0;font-size:12px;color:#6b5d50;text-align:center">Si tenés alguna duda, respondé este mail o escribinos por Instagram @${esc(sitio.redes.instagram)}.</p>
  </div>
</div>`;
  const texto = [
    `Hola${nombre ? ` ${nombre}` : ""}, ya dejamos tu pedido ${p.numero} en Correo Argentino${destino}.`,
    "",
    `Tu código de seguimiento es ${codigo}`,
    `Lo podés seguir acá: ${link}`,
    ...(ayuda ? [ayuda] : []),
    "",
    "Gracias por elegir sanzo para sus paseos. 🤎",
  ].join("\n");
  return { html, texto };
}

/** Mail al cliente con el código de seguimiento, cuando dejamos el paquete en el Correo. Tira error si no se pudo. */
export async function mandarSeguimientoAlCliente(p: PedidoGuardado, codigo: string, facil = "") {
  const usuario = process.env.GMAIL_USUARIO?.trim();
  const clave = process.env.GMAIL_CLAVE_APP?.replace(/\s+/g, "");
  const para = p.cliente.email?.trim();
  if (!usuario || !clave) throw new Error("Falta configurar el Gmail de sanzo en Vercel.");
  if (!para) throw new Error("El pedido no tiene mail.");
  const transporte = nodemailer.createTransport({ service: "gmail", auth: { user: usuario, pass: clave } });
  const { html, texto } = armarSeguimiento(p, codigo, facil);
  await transporte.sendMail({ from: `sanzo <${usuario}>`, to: para, subject: `Tu pedido ${p.numero} ya salió 🐾`, html, text: texto });
}
