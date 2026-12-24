import { cierre } from "@/data/inicio";
import { NoTeLoPierdas } from "./NoTeLoPierdas";
import { PlazaViva } from "./PlazaViva";
import { Reveal } from "./Reveal";

/**
 * Cierre de la página, antes del pie: una plaza dibujada que se mueve (Nano Banana y PlazaViva), la suscripción y después las redes.
 * La idea es de wildone.com; el "sanzo" gigante con las piezas alrededor no gustó (Santi, 2026-12-23).
 */
export function CierreIlustrado() {
  return (
    <>
      <section aria-labelledby="cierre" className="bg-crema pt-16 md:pt-24">
        <Reveal className="mx-auto max-w-6xl text-center">
          <h2 id="cierre" className="titulo-seccion px-4">
            {cierre.titulo}
          </h2>
        </Reveal>
        <div className="mx-auto max-w-6xl">
          <PlazaViva alt={cierre.alt} />
        </div>
      </section>
      <NoTeLoPierdas />
    </>
  );
}
