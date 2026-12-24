/**
 * Entrada: aparece "sanzo" en el medio, sube hasta su lugar en el menú levantando el telón (abajo queda la tienda) y, al llegar,
 * la o se transforma en la de esa marca: perro y gato en Pets, buril en Grabados (Santi, 2026-12-23).
 * Una vez por visita y únicamente entrando a la portada o a cada marca. Con un link de anuncio (?utm…, ?fbclid…) o a un producto
 * no aparece: esa persona va directo a lo que tocó.
 * Sube cuando ya bajaron las fotos que se ven primero (como mucho espera 1,8 s), así nunca asoma una foto vacía.
 */
export const decidirCarga = `try{var d=document.documentElement,p=location.pathname;if((p==="/"||p==="/mascotas"||p==="/grabados")&&!location.search&&!location.hash&&!sessionStorage.getItem("sanzo-carga")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("sanzo-carga","1");d.classList.add("cargando");var hecho=false,abrir=function(){if(hecho)return;hecho=true;var l=document.querySelector("header [data-logo]"),c=document.querySelector(".carga-logo");if(l&&c){var a=l.getBoundingClientRect(),b=c.getBoundingClientRect(),h=l.closest("header").getBoundingClientRect(),v=function(n,x){d.style.setProperty(n,x)};v("--carga-x",a.left+a.width/2-b.left-b.width/2+"px");v("--carga-y",a.top+a.height/2-b.top-b.height/2+"px");v("--carga-s",a.width/b.width);v("--carga-piso",innerHeight-h.bottom+1+"px")}d.classList.add("carga-lista");setTimeout(function(){d.classList.remove("cargando","carga-lista")},2800)},espera=function(ms){return new Promise(function(r){setTimeout(r,ms)})};setTimeout(abrir,3000);document.addEventListener("DOMContentLoaded",function(){var fotos=[].filter.call(document.querySelectorAll("main img"),function(i){var r=i.getBoundingClientRect();return r.width&&r.top<innerHeight&&r.bottom>0}).map(function(i){return i.complete?0:new Promise(function(r){i.addEventListener("load",r);i.addEventListener("error",r)})});Promise.all([espera(1050),Promise.race([Promise.all(fotos),espera(1800)])]).then(abrir)})}}catch(e){}`;

export function Carga() {
  return (
    <div className="carga" aria-hidden="true">
      <div className="carga-telon" />
      <div className="carga-logo">
        <span className="carga-sanz" />
        <span className="carga-o" />
      </div>
    </div>
  );
}
