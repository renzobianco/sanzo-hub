/**
 * Entrada con el logo que se abre y deja ver la sábana (como la carga de monolith.nyc; Santi, 2026-12-23).
 * Es solo CSS y dura 2 segundos: una vez por visita y únicamente entrando a la portada o a cada marca.
 * Con un link de anuncio (?utm…, ?fbclid…) o a un producto no aparece: esa persona va directo a lo que tocó.
 */
export const decidirCarga = `try{var d=document.documentElement,p=location.pathname;if((p==="/"||p==="/mascotas"||p==="/grabados")&&!location.search&&!location.hash&&!sessionStorage.getItem("sanzo-carga")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("sanzo-carga","1");d.classList.add("cargando")}}catch(e){}`;

export function Carga() {
  return (
    <div className="carga" aria-hidden="true">
      <div className="carga-foto" />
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
