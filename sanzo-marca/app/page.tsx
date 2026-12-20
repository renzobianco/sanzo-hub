import Image from "next/image";
import { TarjetaMarca } from "@/components/TarjetaMarca";
import { Cinta } from "@/components/Cinta";
import { marcas, sitio } from "@/data/marcas";

export default function Inicio() {
  return (
    <>
      {/* Portada: logo grande y la pregunta. */}
      <section className="relative flex min-h-[80svh] flex-col items-center justify-center overflow-hidden px-6 pt-14 text-center">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(120%_70%_at_50%_0%,rgb(var(--lino))_0%,rgb(var(--crema))_60%)]"
        />
        <p className="animate-entrada text-[11px] uppercase tracking-amplio text-topo">{sitio.etiqueta}</p>
        <h1 className="mt-6 animate-entrada [animation-delay:120ms]">
          <span className="sr-only">sanzo</span>
          <Image
            src="/logo-sanzo-general.png"
            alt=""
            width={1549}
            height={361}
            priority
            className="mx-auto h-auto w-[68vw] max-w-[420px]"
          />
        </h1>
        <p className="mt-8 max-w-[18rem] animate-entrada text-[15px] leading-relaxed text-tinta/75 [animation-delay:240ms]">
          {sitio.bajada}
        </p>
        <a
          href="#marcas"
          className="mt-12 animate-entrada text-[11px] uppercase tracking-amplio text-marron [animation-delay:360ms]"
        >
          Elegí tu sanzo
          <span aria-hidden className="mx-auto mt-3 block h-10 w-px bg-marron/60" />
        </a>
      </section>

      <Cinta />

      {/* Las marcas. */}
      <section id="marcas" className="scroll-mt-14 px-4 py-14 md:px-8 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3 md:gap-6">
          {marcas.map((m, i) => (
            <TarjetaMarca key={m.id} marca={m} prioridad={i === 0} />
          ))}
        </div>
      </section>
    </>
  );
}
