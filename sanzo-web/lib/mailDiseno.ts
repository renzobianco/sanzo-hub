import { mails, textosMail as t, type MarcaMail } from "@/data/mails";
import { piezasGrabables } from "@/data/grabados";
import { sitio, todosLosProductos } from "@/data/products";
import { fotoDeLinea } from "./chapita";
import { urlSitio } from "./hub";

// Las partes de los mails. Va todo en tablas y con el estilo en cada etiqueta: Gmail y Outlook no entienden otra cosa.

export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
const letra = "font-family:Jost,'Century Gothic','Avenir Next',Helvetica,Arial,sans-serif";
/** Achicada por la web: la foto entera pesa de más para un mail. */
const chica = (ruta: string, ancho: 256 | 1200) => `${urlSitio()}/_next/image?url=${encodeURIComponent(ruta)}&w=${ancho}&q=75`;

/** La foto de lo que pidió, por el nombre que quedó en el pedido. */
function fotoDe(nombre: string, opcion: string) {
  // Del más largo al más corto: "Mate y bombilla" antes que "Mate".
  const pieza = / con grabado$/.test(nombre) && [...piezasGrabables].sort((a, b) => b.nombre.length - a.nombre.length).find((p) => nombre.startsWith(p.nombre));
  // La pieza lisa: en la otra foto hay un nombre de ejemplo y parecería que grabamos otra cosa.
  if (pieza) return pieza.demo?.lisa ?? pieza.foto;
  const p = todosLosProductos.find((x) => x.nombre === nombre);
  // El pedido guarda "Color Beige · Talle M" y la foto se busca por "Beige · M".
  return p && fotoDeLinea(p, p.opcion ? opcion.replace(new RegExp(`^${p.opcion.nombre} `), "") : opcion);
}

export function piezasMail(marca: MarcaMail) {
  const m = mails[marca];
  const c = m.colores;
  const rotulo = (x: string) => `<p style="margin:0 0 6px;${letra};font-size:13px;line-height:1.4;color:${c.acento}">${esc(x)}</p>`;
  const parrafo = (x: string, arriba = 0) => `<p style="margin:${arriba}px 0 0;${letra};font-size:16px;line-height:1.55;color:${c.tinta}">${x}</p>`;
  const boton = (href: string, texto: string, lleno = true) =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr><td align="center" style="border-radius:99px;${lleno ? `background:${c.boton}` : `border:1px solid ${c.tinta}`}"><a href="${esc(href)}" style="display:inline-block;padding:15px 34px;${letra};font-size:16px;line-height:1.2;color:${lleno ? c.enBoton : c.tinta};text-decoration:none">${esc(texto)}</a></td></tr></table>`;
  /** Una parte del mail, con sus márgenes. */
  const fila = (html: string, arriba = 0, abajo = 28) => `<tr><td class="lados" style="padding:${arriba}px 36px ${abajo}px">${html}</td></tr>`;
  const caja = (html: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.caja};border-radius:18px"><tr><td style="padding:20px 22px">${html}</td></tr></table>`;

  /** En qué anda el pedido: los pasos hechos van llenos. */
  const pasos = (nombres: string[], hechos: number) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>${nombres
      .map((_, i) => `<td width="33%" style="padding:0 3px"><div style="height:4px;line-height:4px;font-size:1px;border-radius:4px;background:${i < hechos ? c.tinta : c.linea}">&nbsp;</div></td>`)
      .join("")}</tr><tr>${nombres
      .map((n, i) => `<td align="center" style="padding:9px 3px 0;${letra};font-size:14px;line-height:1.3;color:${i < hechos ? c.tinta : c.suave}">${i === hechos - 1 ? `<b style="font-weight:500">${esc(n)}</b>` : esc(n)}</td>`)
      .join("")}</tr></table>`;

  const items = (lista: { nombre: string; opcion: string; titulo: string; detalle: string; precio?: string }[]) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${lista
      .map((i) => {
        const foto = fotoDe(i.nombre, i.opcion);
        return `<tr><td width="72" valign="top" style="padding:0 0 16px">${foto ? `<img src="${esc(chica(foto, 256))}" width="72" height="72" alt="" style="display:block;width:72px;height:72px;object-fit:cover;border-radius:14px;background:${c.caja}">` : ""}</td><td valign="top" style="padding:4px 12px 16px 16px;${letra};font-size:16px;line-height:1.35;color:${c.tinta}">${esc(i.titulo)}${i.detalle ? `<br><span style="font-size:14px;color:${c.suave}">${esc(i.detalle)}</span>` : ""}</td>${i.precio ? `<td valign="top" align="right" style="padding:4px 0 16px;${letra};font-size:16px;line-height:1.35;color:${c.tinta};white-space:nowrap">${i.precio}</td>` : ""}</tr>`;
      })
      .join("")}</table>`;

  const totales = (lista: [string, string][], total: [string, string]) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid ${c.linea}">${lista
      .map(([a, b], i) => `<tr><td valign="top" style="padding:${i ? 4 : 14}px 0 0;${letra};font-size:15px;color:${c.suave}">${esc(a)}</td><td align="right" style="padding:${i ? 4 : 14}px 0 0 16px;${letra};font-size:15px;color:${c.suave}">${esc(b)}</td></tr>`)
      .join("")}<tr><td style="padding:10px 0 0;${letra};font-size:19px;color:${c.tinta}">${esc(total[0])}</td><td align="right" style="padding:10px 0 0;${letra};font-size:19px;color:${c.tinta};white-space:nowrap">${esc(total[1])}</td></tr></table>`;

  /** El mail entero. `previa` es lo que se lee en la bandeja de entrada, al lado del asunto. */
  const armar = (d: { previa: string; foto: string; alt: string; arriba: string; titulo: string; mensaje: string; numero: string; partes: string[] }) => {
    const wa = sitio.whatsapp.numero ? `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(`Hola sanzo! Tengo una consulta por mi pedido ${d.numero}`)}` : "";
    const link = (href: string, texto: string) => `<a href="${esc(href)}" style="color:${c.suave};text-decoration:underline">${esc(texto)}</a>`;
    return `<!doctype html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${esc(d.titulo)}</title>
<style>@import url('https://fonts.googleapis.com/css2?family=Jost:wght@400;500&display=swap');@media (max-width:480px){.lados{padding-left:22px!important;padding-right:22px!important}.titulo{font-size:31px!important}.borde{padding:0!important}.hoja{border-radius:0!important}}</style></head>
<body style="margin:0;padding:0;background:${c.fondo}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(d.previa)}${"&#847;&zwnj;&nbsp;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${c.fondo}"><tr><td align="center" class="borde" style="padding:28px 12px">
<table role="presentation" class="hoja" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:580px;background:${c.hoja};border-radius:24px;overflow:hidden">
<tr><td align="center" style="padding:26px 24px 24px"><a href="${urlSitio()}${m.tienda}"><img src="${urlSitio()}${m.logo}" width="132" alt="${esc(m.remitente)}" style="display:block;width:132px;height:auto;border:0;${letra};font-size:24px;color:${c.tinta}"></a></td></tr>
<tr><td><img src="${urlSitio()}${d.foto}" width="580" alt="${esc(d.alt)}" style="display:block;width:100%;height:auto;border:0"></td></tr>
${fila(`<p style="margin:0;${letra};font-size:15px;color:${c.acento}">${esc(d.arriba)}</p><h1 class="titulo" style="margin:4px 0 0;${letra};font-weight:400;font-size:38px;line-height:1.1;color:${c.tinta}">${esc(d.titulo)}</h1>${parrafo(d.mensaje, 14)}<p style="margin:10px 0 0;${letra};font-size:15px;color:${c.suave}">${esc(t.pedido)} <span style="color:${c.tinta}">${esc(d.numero)}</span></p>`, 30)}
${d.partes.join("\n")}
${fila(`<div style="border-top:1px solid ${c.linea};padding-top:28px;text-align:center"><p style="margin:0;${letra};font-size:21px;color:${c.tinta}">${esc(t.dudas)}</p><p style="margin:6px 0 18px;${letra};font-size:15px;line-height:1.5;color:${c.suave}">${esc(t.dudasTexto)}</p>${wa ? boton(wa, t.whatsapp, false) : ""}</div>`, 4)}
<tr><td align="center" class="lados" style="padding:24px 36px 30px;background:${c.caja};${letra};font-size:14px;line-height:1.7;color:${c.suave}">${esc(m.despedida)}<br>${link(`https://www.instagram.com/${m.instagram}`, `@${m.instagram}`)}&nbsp;&nbsp;·&nbsp;&nbsp;${link(`${urlSitio()}${m.tienda}`, "Ver la tienda")}</td></tr>
</table></td></tr></table></body></html>`;
  };
  return { m, c, letra, rotulo, parrafo, boton, fila, caja, pasos, items, totales, armar };
}
