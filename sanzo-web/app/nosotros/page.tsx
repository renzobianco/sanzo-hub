import Image from "next/image";
import { CabezaApartado } from "@/components/CabezaApartado";
import { nosotros } from "@/data/inicio";
import { metadatos } from "@/lib/metadatos";

export const metadata = metadatos("Quiénes somos | Sanzo", nosotros.parrafos[0], "/nosotros");

export default function Nosotros() {
  return (
    <>
      <CabezaApartado previa={nosotros.previa} titulo={nosotros.titulo} />
      <section className="mx-auto max-w-5xl px-4 pb-16 md:grid md:grid-cols-2 md:items-center md:gap-14 md:px-8 md:pb-24">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] bg-lino">
          <Image src="/productos/combo-estilo/banco.jpg" alt="Perro con collar y moño Sanzo en una plaza" fill sizes="(min-width: 768px) 32rem, 100vw" className="object-cover" />
        </div>
        <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-tinta/85 md:mt-0 md:text-base">
          {nosotros.parrafos.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>
    </>
  );
}
