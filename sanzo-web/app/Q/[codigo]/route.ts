import { CAMPOS_QR, CODIGO_QR, paraWhatsapp, type FichaQr } from "@/lib/fichaQr";
import { leerFichaQr } from "@/lib/fichaQrServidor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lo que se abre al escanear el QR de una chapita. Va suelta, sin el menú de la tienda ni las métricas de Meta: la abre alguien que encontró
// un perro en la calle, tiene que cargar al toque con poca señal, y son datos de una persona. Con #clave en el link, el dueño los cambia.

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const tel = (t: string) => t.replace(/[^\d+]/g, "");
const wa = (n: string, texto: string) => `https://wa.me/${n}?text=${encodeURIComponent(texto)}`;

function pagina(titulo: string, cuerpo: string, status = 200) {
  const html = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta name="theme-color" content="#F4EDE3"><title>${esc(titulo)}</title><link rel="icon" href="/icon.png"><style>
*{box-sizing:border-box;margin:0}body{min-height:100svh;display:flex;flex-direction:column;background:#F4EDE3;color:#251D16;font:17px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
main{flex:1;width:100%;max-width:27rem;margin:0 auto;padding:36px 20px 28px}h1{font-size:clamp(2.6rem,14vw,3.6rem);font-weight:300;line-height:1.02;letter-spacing:-.01em;overflow-wrap:anywhere}
.previa{color:#946037;font-size:16px;margin-bottom:6px}.guia{margin-top:12px;font-size:18px}.botones{display:grid;gap:10px;margin-top:26px}
.b{display:flex;align-items:center;justify-content:center;width:100%;min-height:58px;padding:14px 18px;border:1px solid #251D16;border-radius:999px;background:none;color:inherit;font:inherit;font-size:18px;text-align:center;text-decoration:none;cursor:pointer}.b.lleno{background:#251D16;color:#F4EDE3}.b:disabled{opacity:.55}
dl{margin-top:26px;border-top:1px solid #d3c5b2}dl div{padding:14px 0;border-bottom:1px solid #d3c5b2}dt{font-size:14px;color:#6b5b4b}dd{margin-top:2px;font-size:18px;overflow-wrap:anywhere}dd a{color:#946037}
label{display:block;margin-top:16px;font-size:15px}input{width:100%;margin-top:5px;padding:13px 14px;border:1px solid #a39282;border-radius:12px;background:none;color:inherit;font:inherit;font-size:17px}
.aviso{margin-top:14px;font-size:15px}.mal{color:#946037}footer{padding:18px 20px 26px;text-align:center}footer img{height:22px;opacity:.75}:focus-visible{outline:2px solid #946037;outline-offset:3px}[hidden]{display:none!important}
</style></head><body><main>${cuerpo}</main><footer><a href="/"><img src="/logo-sanzo-general.png" alt="Sanzo"></a></footer></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
  });
}

function ficha(codigo: string, f: FichaQr) {
  const numero = paraWhatsapp(f.telefono);
  const hola = `¡Hola! Encontré a ${f.nombre} y escaneé su chapita.`;
  const dato = (t: string, d: string) => (d ? `<div><dt>${t}</dt><dd>${d}</dd></div>` : "");
  const datos = [
    dato("Preguntá por", esc(f.dueno)),
    dato("Otro teléfono", f.telefono2 && `<a href="tel:${esc(tel(f.telefono2))}">${esc(f.telefono2)}</a>`),
    dato("Dónde llevarla", f.lugar && `<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.lugar)}" rel="noreferrer">${esc(f.lugar)}</a>`),
    dato("Importante", esc(f.nota)),
  ].join("");
  // Los datos van en un atributo escapado, no adentro del script.
  return pagina(
    `${f.nombre} se perdió`,
    `<div id="ver"><p class="previa">Hola, soy</p><h1>${esc(f.nombre)}</h1><p class="guia">Si me encontraste, avisale a mi familia, por favor.</p>
<div class="botones"><a class="b lleno" href="tel:${esc(tel(f.telefono))}">Llamar al ${esc(f.telefono)}</a>${
      numero ? `<a class="b" href="${esc(wa(numero, hola))}">Escribir por WhatsApp</a><button class="b" id="aca" type="button" data-wa="${esc(wa(numero, `${hola} Está acá: `))}">Mandar dónde está</button>` : ""
    }</div><p class="aviso mal" id="ubi" role="status" hidden></p>${datos ? `<dl>${datos}</dl>` : ""}</div>
<form id="editar" hidden data-codigo="${codigo}"><p class="previa">Los datos de tu chapita</p><h1 style="font-size:2.2rem">Cambiar los datos</h1><p class="aviso">Los ve cualquiera que escanee el QR.</p>${CAMPOS_QR.map(
      (c) => `<label>${c.etiqueta}<input name="${c.id}" maxlength="${c.tope}" value="${esc(f[c.id])}"${c.tel ? ' inputmode="tel"' : ""} autocomplete="off"></label>`,
    ).join("")}<p class="aviso mal" id="res" role="status"></p><div class="botones"><button class="b lleno">Guardar</button><button class="b" type="button" id="como">Ver cómo queda</button></div></form>
<script>(function(){var d=document,a=d.getElementById("aca"),u=d.getElementById("ubi"),e=d.getElementById("editar"),r=d.getElementById("res"),k=location.hash.slice(1);
if(a)a.onclick=function(){function no(){u.hidden=false;u.textContent="No pudimos ver tu ubicación. Escribile por WhatsApp y contale dónde está."}
if(!navigator.geolocation)return no();a.disabled=true;a.textContent="Buscando dónde estás…";function listo(){a.disabled=false;a.textContent="Mandar dónde está"}
navigator.geolocation.getCurrentPosition(function(p){listo();location.href=a.dataset.wa+encodeURIComponent("https://maps.google.com/?q="+p.coords.latitude.toFixed(5)+","+p.coords.longitude.toFixed(5))},function(){listo();no()},{enableHighAccuracy:true,timeout:15000})};
if(/^[a-f0-9]{32}$/.test(k)){e.hidden=false;d.getElementById("ver").hidden=true;d.getElementById("como").onclick=function(){location.href=location.pathname};
e.onsubmit=function(ev){ev.preventDefault();var b=e.querySelector("button"),x={codigo:e.dataset.codigo,clave:k};e.querySelectorAll("input").forEach(function(i){x[i.name]=i.value});b.disabled=true;r.textContent="Guardando…";
fetch("/api/qr",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(x)}).then(function(z){return z.json()}).then(function(z){r.textContent=z.ok?"Listo, ya se ven los datos nuevos.":z.error}).catch(function(){r.textContent="No hay señal. Probá de nuevo."}).then(function(){b.disabled=false})}}})()</script>`,
  );
}

const sinDatos = () => pagina("Chapita Sanzo", `<p class="previa">Chapita Sanzo</p><h1 style="font-size:2.4rem">No encontramos esta chapita</h1><p class="guia">Probá escanearla de nuevo, con buena luz y sin que le dé el reflejo.</p>`, 404);

export async function GET(_: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const codigo = (await params).codigo.toUpperCase();
  if (!CODIGO_QR.test(codigo)) return sinDatos();
  try {
    const f = await leerFichaQr(codigo);
    return f ? ficha(codigo, f) : sinDatos();
  } catch (err) {
    console.error("[qr] No se pudo leer", err);
    return pagina("Chapita Sanzo", `<h1 style="font-size:2.4rem">No pudimos abrir los datos</h1><p class="guia">Esperá un momento y volvé a escanear la chapita.</p>`, 503);
  }
}
