import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CabezaApartado } from "@/components/CabezaApartado";
import { Estudio3D } from "@/components/tresd/Estudio3D";
import { marcas } from "@/data/inicio";
import { tresd } from "@/data/tresd";

export const metadata: Metadata = { title: "3D — sanzo", description: tresd.bajada };

/** Sanzo 3D: prototipo guardado para más adelante (Santi, 2026-12-22). Mientras `marcas` lo tenga como `cerrada`, solo se ve en localhost. */
export default function TresD() {
  if (process.env.NODE_ENV === "production" && marcas.find((m) => m.href === "/3d")?.cerrada) redirect("/");
  return (
    <>
      <CabezaApartado previa={tresd.previa} titulo={tresd.titulo} bajada={tresd.bajada} />
      <Estudio3D />
      <section aria-labelledby="como-3d" className="border-t border-tinta/10 bg-lino px-4 py-16 md:px-8 md:py-24">
        <h2 id="como-3d" className="titulo-seccion text-center">
          {tresd.como.titulo}
        </h2>
        <ol className="mx-auto mt-10 grid max-w-5xl gap-8 md:mt-14 md:grid-cols-3 md:gap-12">
          {tresd.como.pasos.map((p) => (
            <li key={p.titulo} className="border-t border-tinta/30 pt-4">
              <h3 className="text-xl">{p.titulo}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-tinta/75">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}
