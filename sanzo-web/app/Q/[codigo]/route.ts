import { CODIGO_EJEMPLO, textosQr } from "@/data/qr";
import { sitio } from "@/data/products";
import { CAMPOS_QR, celular, esCodigoQr, revisarQr, type CampoQr, type DatosQr } from "@/lib/qr";
import { cambiarQr, leerQr } from "@/lib/qrBase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lo que se abre al escanear una chapita. Va suelta, sin el menú, el carrito, los avisos ni el Pixel de la tienda:
// la abre alguien en la calle, con apuro y quizás con poca señal, y tiene que ver a quién llamar en el acto.
const t = textosQr.pagina;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const wa = (numero: string, texto: string) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
/** "1123456789" → "11 2345 6789"; los del interior quedan como los escribieron. */
const lindo = (x: string) => celular(x)?.replace(/^(11)(\d{4})(\d{4})$/, "$1 $2 $3").replace(/^\d{10}$/, x) ?? x;

function pagina(titulo: string, cuerpo: string, status = 200) {
  const html = `<!doctype html>
<html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#F4EDE3">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jost:wght@300;400;500&display=swap">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:flex;flex-direction:column;align-items:center;background:#F4EDE3;color:#251D16;font:400 17px/1.45 Jost,system-ui,sans-serif;padding:28px 20px 24px}
main{width:100%;max-width:420px;margin:auto 0}
p{margin:0}h1{margin:2px 0 0;font-weight:400;font-size:clamp(46px,17vw,76px);line-height:1;overflow-wrap:anywhere}
.hola{font-size:20px;color:#946037}.ayuda{margin-top:14px;font-size:19px;font-weight:300}
.caja{margin-top:26px;padding:20px;border-radius:22px;background:#EBE1D3}
.chico{font-size:14px;color:#6b5d50}.quien{font-size:24px;line-height:1.2}.num{margin-top:2px;font-size:19px}
.b{display:flex;align-items:center;justify-content:center;width:100%;min-height:56px;margin-top:10px;padding:10px 18px;border:1px solid #251D16;border-radius:99px;background:none;color:#251D16;font:500 17px Jost,system-ui,sans-serif;text-decoration:none;text-align:center;cursor:pointer}
.b.lleno{margin-top:18px;background:#251D16;color:#F4EDE3}
.dato{margin-top:20px;padding-top:18px;border-top:1px solid #251d1622;overflow-wrap:anywhere}
a{color:#946037;text-underline-offset:4px}.nota{margin-bottom:22px;padding:12px 16px;border-radius:14px;background:#EBE1D3;font-size:15px}
.pie{margin-top:34px;display:block}.pie img{display:block;height:24px;width:auto;opacity:.8}
h2{margin:0;font-weight:400;font-size:32px;line-height:1.1}label{display:block;margin-top:16px;font-size:15px}
input,textarea{display:block;width:100%;margin-top:6px;padding:13px 16px;border:1px solid #251d1640;border-radius:14px;background:none;font:400 17px Jost,system-ui,sans-serif;color:inherit}
input:focus,textarea:focus{outline:2px solid #251D16;outline-offset:-1px}.mal{color:#8A2F1C;font-size:14px;margin-top:4px}
</style></head><body><main>${cuerpo}</main><a class="pie" href="/mascotas" aria-label="Ir a la tienda de Sanzo"><img src="/logo-sanzo.png" alt="sanzo"></a></body></html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" },
  });
}

function ficha(d: DatosQr, muestra = false) {
  const tel = celular(d.telefono)!;
  const tel2 = d.telefono2 && celular(d.telefono2);
  const hola = t.mensaje.replace("{mascota}", d.mascota);
  // En la muestra los botones no llaman a nadie.
  const link = (href: string) => (muestra ? 'href="#" onclick="return false"' : `href="${esc(href)}"`);
  // El número y el mensaje van en el botón; con la ubicación se arma el link. Sin permiso, sale el mensaje solo.
  const ubicar = `<button class="b" type="button" id="u" data-n="549${tel}" data-m="${esc(hola)}">${t.ubicacion}</button>
<script>(function(){var b=document.getElementById("u"),x=b.textContent,ir=function(m){b.textContent=x;location.href="https://wa.me/"+b.dataset.n+"?text="+encodeURIComponent(m)};
b.onclick=function(){${muestra ? "return;" : ""}var m=b.dataset.m;if(!navigator.geolocation)return ir(m);b.textContent=${JSON.stringify(t.buscando)};
navigator.geolocation.getCurrentPosition(function(p){ir(m+${JSON.stringify(` ${t.mensajeUbicacion} `)}+"https://maps.google.com/?q="+p.coords.latitude.toFixed(6)+","+p.coords.longitude.toFixed(6))},function(){ir(m)},{enableHighAccuracy:true,timeout:12000})}})()</script>`;
  return pagina(
    `${d.mascota} | sanzo`,
    `${muestra ? `<p class="nota">${t.ejemplo}</p>` : ""}<p class="hola">${t.hola}</p><h1>${esc(d.mascota)}</h1><p class="ayuda">${t.ayuda}</p>
<div class="caja"><p class="chico">${t.familia}</p><p class="quien">${esc(d.dueno)}</p><p class="num">${esc(lindo(d.telefono))}</p>
<a class="b lleno" ${link(`tel:+549${tel}`)}>${t.llamar}</a><a class="b" ${link(wa(`549${tel}`, hola))}>${t.whatsapp}</a>${ubicar}
${tel2 ? `<div class="dato"><p class="chico">${t.otro}</p><p class="num">${esc(lindo(d.telefono2))}</p><a class="b" ${link(`tel:+549${tel2}`)}>${t.llamar}</a></div>` : ""}
${d.donde ? `<div class="dato"><p class="chico">${t.donde}</p><p>${esc(d.donde)}</p><a ${link(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.donde)}`)}>${t.mapa}</a></div>` : ""}
${d.nota ? `<div class="dato"><p class="chico">${t.nota}</p><p>${esc(d.nota)}</p></div>` : ""}</div>`,
  );
}

function formulario(codigo: string, clave: string, d: DatosQr, errores: Partial<Record<CampoQr, string>> = {}) {
  const campo = (c: CampoQr) => {
    const { etiqueta, tope } = textosQr.campos[c];
    const tipo = c.startsWith("telefono") ? ' type="tel" inputmode="tel"' : "";
    return `<label>${etiqueta}<input name="${c}" maxlength="${tope}" value="${esc(d[c])}" autocomplete="off"${tipo}></label>${errores[c] ? `<p class="mal" role="alert">${errores[c]}</p>` : ""}`;
  };
  return pagina(
    t.cambiar,
    `<h2>${t.cambiar}</h2><p class="ayuda">${t.cambiarTexto}</p>
<form method="post" action="/Q/${codigo}"><input type="hidden" name="clave" value="${esc(clave)}">${CAMPOS_QR.map(campo).join("")}<p class="chico" style="margin-top:16px">${textosQr.privacidad}</p><button class="b lleno">${t.guardar}</button></form>`,
  );
}

const noEsta = () =>
  pagina("sanzo", `<h2>${t.noEsta}</h2><p class="ayuda">${t.noEstaTexto}</p><a class="b lleno" href="${esc(wa(sitio.whatsapp.numero, "Hola! Encontré una mascota con una chapita de ustedes."))}">${t.whatsapp}</a>`, 404);
const vencido = () => pagina("sanzo", `<h2>${t.linkVencido}</h2><a class="b lleno" href="${esc(wa(sitio.whatsapp.numero, "Hola! Quiero cambiar los datos del QR de mi chapita."))}">${t.whatsapp}</a>`, 403);

type Ctx = { params: Promise<{ codigo: string }> };
/** Si la base no responde, quien escanea ve un "probá de nuevo" y no un error. */
const cuidado = (f: (req: Request, ctx: Ctx) => Promise<Response>) => async (req: Request, ctx: Ctx) => {
  try {
    return await f(req, ctx);
  } catch (err) {
    console.error("[qr] No se pudieron leer o cambiar los datos", err);
    return pagina("sanzo", `<h2>${t.falla}</h2><p class="ayuda">${t.fallaTexto}</p><a class="b lleno" href="${esc(new URL(req.url).pathname + new URL(req.url).search)}">${t.reintentar}</a>`, 503);
  }
};

export const GET = cuidado(async (req, { params }) => {
  const codigo = (await params).codigo.toUpperCase();
  if (codigo === CODIGO_EJEMPLO) return ficha(textosQr.ejemplo, true);
  const fila = esCodigoQr(codigo) ? await leerQr(codigo) : null;
  if (!fila) return noEsta();
  const clave = new URL(req.url).searchParams.get("editar");
  if (clave === null) return ficha(fila);
  return clave === fila.clave ? formulario(codigo, clave, fila) : vencido();
});

/** Guarda los datos nuevos. Solo con la clave del link que le llegó a quien la compró. */
export const POST = cuidado(async (req, { params }) => {
  const codigo = (await params).codigo.toUpperCase();
  const f = await req.formData().catch(() => null);
  const clave = String(f?.get("clave") ?? "");
  const fila = f && esCodigoQr(codigo) ? await leerQr(codigo) : null;
  if (!fila) return noEsta();
  if (clave !== fila.clave) return vencido();
  const { datos, errores } = revisarQr(Object.fromEntries(CAMPOS_QR.map((c) => [c, f!.get(c)])));
  if (Object.keys(errores).length) return formulario(codigo, clave, datos, errores);
  await cambiarQr(codigo, clave, datos);
  return pagina(t.cambiar, `<h2>${t.guardado}</h2><a class="b lleno" href="/Q/${codigo}">${textosQr.vista}</a>`);
});
