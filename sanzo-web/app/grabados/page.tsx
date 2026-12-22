import type { Metadata } from "next";
import { CabezaApartado } from "@/components/CabezaApartado";
import { Comparacion } from "@/components/Comparacion";
import { ResenasProducto } from "@/components/Valoraciones";
import { comparaciones } from "@/data/comparaciones";
import { TarjetaProducto } from "@/components/TarjetaProducto";
import { chapita, combos, ofertaChapita } from "@/data/products";
import { grabados } from "@/data/inicio";
import { EstudioGrabados } from "@/components/tresd/EstudioGrabados";
import { formatearPrecio } from "@/lib/formato";
import Image from "next/image";

export const metadata: Metadata = { title: "Grabados — sanzo" };

const manada = combos.find((c) => c.id === "combo-manada");

export default function Grabados() {
  return (
    <>
      <CabezaApartado previa={grabados.previa} titulo={grabados.titulo} bajada={grabados.bajada} />
      <EstudioGrabados />
      <section aria-labelledby="como-grabados" className="border-t border-tinta/10 bg-lino px-4 py-16 md:px-8 md:py-24">
        <h2 id="como-grabados" className="titulo-seccion text-center">
          {grabados.como.titulo}
        </h2>
        <ol className="mx-auto mt-10 grid max-w-5xl gap-8 md:mt-14 md:grid-cols-3 md:gap-12">
          {grabados.como.pasos.map((p) => (
            <li key={p.titulo} className="border-t border-tinta/30 pt-4">
              <h3 className="text-xl">{p.titulo}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-tinta/75">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="chapitas-titulo" className="mx-auto max-w-2xl px-4 py-16 md:px-8 md:py-24">
        <h2 id="chapitas-titulo" className="titulo-seccion text-center">
          {grabados.chapitas}
        </h2>
        <p className="mb-8 mt-3 text-center text-[15px] text-tinta/75 md:mb-10 md:text-base">{grabados.chapitasBajada}</p>
        <ul className="grid grid-cols-2 gap-x-3 md:gap-x-6">
          <li className="group flex h-full flex-col">
            <TarjetaProducto producto={chapita} />
          </li>
          {manada && (
            <li>
              <a href="/promos?combo=combo-manada#combos" className="group flex h-full flex-col">
                <span className="relative block aspect-[4/5] overflow-hidden rounded-[0.9rem] bg-lino">
                  <Image src={manada.imagenes[0]} alt="" fill sizes="(min-width: 768px) 320px, 50vw" className="object-cover" />
                  {ofertaChapita.tresPorDos.activa && (
                    <span className="absolute left-2.5 top-2.5 rounded-full border border-marron/35 bg-crema/90 px-2.5 py-1 text-[9px] uppercase tracking-[0.16em] text-marron">
                      {ofertaChapita.tresPorDos.etiqueta}
                    </span>
                  )}
                </span>
                <span className="mt-4 block text-[15px] uppercase tracking-[0.16em]">{manada.nombre}</span>
                {manada.precio !== null && <span className="mt-1 block text-sm text-tinta/75">{formatearPrecio(manada.precio)}</span>}
                <span className="mt-1.5 block text-[13px] text-tinta/70">{manada.descripcion}</span>
                <span className="mt-auto pt-4">
                  <span className="btn-borde w-full px-4 py-3 text-[11px]">Ver combo</span>
                </span>
              </a>
            </li>
          )}
        </ul>
      </section>
      <Comparacion datos={comparaciones.chapita} />
      <section className="mx-auto max-w-5xl px-4 py-16 md:px-8 md:py-24">
        <ResenasProducto id={chapita.id} titulo={grabados.resenas} grilla />
      </section>
    </>
  );
}
