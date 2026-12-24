/**
 * Entrada: el logo se abre y por la abertura ya se ve la tienda, que crece hasta ocupar la pantalla (como la carga de monolith.nyc; Santi, 2026-12-23).
 * Antes mostraba la sábana y no tenía conexión con lo que venía después.
 * Una vez por visita y únicamente entrando a la portada o a cada marca. Con un link de anuncio (?utm…, ?fbclid…) o a un producto
 * no aparece: esa persona va directo a lo que tocó.
 * Se abre cuando ya bajaron las fotos que se ven primero (como mucho espera 1,8 s), así nunca asoma una foto vacía.
 */
export const decidirCarga = `try{var d=document.documentElement,p=location.pathname;if((p==="/"||p==="/mascotas"||p==="/grabados")&&!location.search&&!location.hash&&!sessionStorage.getItem("sanzo-carga")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("sanzo-carga","1");d.classList.add("cargando");var abrir=function(){d.classList.add("carga-lista")},espera=function(ms){return new Promise(function(r){setTimeout(r,ms)})};setTimeout(abrir,2600);document.addEventListener("DOMContentLoaded",function(){var fotos=[].filter.call(document.querySelectorAll("main img"),function(i){var r=i.getBoundingClientRect();return r.width&&r.top<innerHeight&&r.bottom>0}).map(function(i){return i.complete?0:new Promise(function(r){i.addEventListener("load",r);i.addEventListener("error",r)})});Promise.all([espera(650),Promise.race([Promise.all(fotos),espera(1800)])]).then(abrir)})}}catch(e){}`;

export function Carga() {
  return (
    <div className="carga" aria-hidden="true">
      <div className="carga-telon" />
      <div className="carga-logo">
        <span className="carga-izq" />
        <span className="carga-der" />
      </div>
      <p className="carga-pie">
        <span>Cargando</span>
        <span className="carga-numero" />
      </p>
    </div>
  );
}
