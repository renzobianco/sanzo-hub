import type { Metadata } from "next";
import { CabezaApartado } from "@/components/CabezaApartado";
import { TarjetaProducto } from "@/components/TarjetaProducto";
import { chapita, combos, ofertaChapita } from "@/data/products";
import { grabados } from "@/data/inicio";
import { formatearPrecio } from "@/lib/formato";
import Image from "next/image";

export const metadata: Metadata = { title: "Grabados — sanzo" };

const manada = combos.find((c) => c.id === "combo-manada");

export default function Grabados() {
  return (
    <>
      <CabezaApartado previa={grabados.previa} titulo={grabados.titulo} bajada={grabados.bajada} />
      <section className="mx-auto max-w-5xl px-4 pb-16 md:px-8 md:pb-24">
        <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-4 md:gap-x-6">
          <li className="group flex h-full flex-col">
            <TarjetaProducto producto={chapita} />
          </li>
          {manada && (
            <li>
              <a href="/promos?combo=combo-manada#combos" className="group flex h-full flex-col">
                <span className="relative block aspect-[4/5] overflow-hidden rounded-[0.9rem] bg-lino">
                  <Image src={manada.imagenes[0]} alt="" fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" />
                  {ofertaChapita.tresPorDos.activa && (
                    <span className="absolute left-2.5 top-2.5 rounded-full border border-marron/35 bg-crema/90 px-2.5 py-1 text-[9px] uppercase tracking-[0.16em] text-marron">
                      {ofertaChapita.tresPorDos.etiqueta}
                    </span>
                  )}
                </span>
                <span className="mt-4 block text-[15px] uppercase tracking-[0.16em]">{manada.nombre}</span>
                {manada.precio !== null && <span className="mt-1 block text-sm text-tinta/75">{formatearPrecio(manada.precio)}</span>}
                <span className="mt-1.5 block text-[13px] text-tinta/70">{manada.descripcion}</span>
                <span className="btn-borde mt-auto w-full px-4 py-3 text-[11px]">Ver combo</span>
              </a>
            </li>
          )}
        </ul>
        {grabados.pronto && <p className="mt-14 text-center text-[13px] uppercase tracking-marca text-tinta/60">{grabados.pronto}</p>}
      </section>
    </>
  );
}
