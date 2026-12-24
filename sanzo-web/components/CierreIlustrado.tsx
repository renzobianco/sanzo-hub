import Image from "next/image";
import { cierre } from "@/data/inicio";
import { NoTeLoPierdas } from "./NoTeLoPierdas";
import { Reveal } from "./Reveal";

/**
 * Cierre de la página, antes del pie: una plaza dibujada (Nano Banana), la suscripción y después las redes.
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
          <Image src="/inicio/plaza-celu.webp" alt={cierre.alt} width={1400} height={607} sizes="100vw" className="mt-4 h-auto w-full md:hidden" />
          <Image src="/inicio/plaza.webp" alt={cierre.alt} width={2400} height={655} sizes="72rem" className="mt-2 hidden h-auto w-full md:block" />
        </Reveal>
      </section>
      <NoTeLoPierdas />
    </>
  );
}
