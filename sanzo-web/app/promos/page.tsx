import Image from "next/image";
import { CabezaApartado } from "@/components/CabezaApartado";
import { SeccionCombos } from "@/components/SeccionCombos";
import { chapita, combos, kit, ofertaChapita, promoKits, transferencia } from "@/data/products";
import { promos } from "@/data/inicio";
import { formatearPrecio } from "@/lib/formato";
import { metadatos } from "@/lib/metadatos";

export const metadata = metadatos("Promos de Sanzo Pets", promos.bajada, "/promos", "pets");

export default function Promos() {
  // Las promos que están activas en products.ts, con sus fotos y precios.
  const manada = combos.find((c) => c.chapitas);
  const lista = [
    ofertaChapita.tresPorDos.activa && manada?.precio && chapita.precio && {
      ...promos.chapitas,
      foto: manada.imagenes[0],
      precio: manada.precio,
      antes: chapita.precio * (manada.chapitas ?? 0),
      link: "/grabados?pieza=chapita&cuantas=3",
    },
    promoKits.activa && kit.precio && {
      ...promos.kits,
      foto: kit.imagenes[0],
      precio: promoKits.precio,
      antes: kit.precio * promoKits.cantidad,
      link: "/mascotas#kit",
    },
  ].filter((p) => !!p);

  return (
    <>
      <CabezaApartado previa={promos.previa} titulo={promos.titulo} bajada={promos.bajada} />
      <div className="mx-auto max-w-5xl px-4 pb-10 md:px-8 md:pb-14">
        <ul className="grid gap-3 md:grid-cols-2 md:gap-5">
          {lista.map((p) => (
            <li key={p.titulo}>
              <a href={p.link} className="grid h-full grid-cols-[42%_1fr] overflow-hidden rounded-[1.1rem] bg-lino md:grid-cols-2">
                <span className="relative block min-h-[200px] md:min-h-[300px]">
                  <Image src={p.foto} alt="" fill priority sizes="(min-width: 768px) 250px, 42vw" className="object-cover" />
                </span>
                <span className="flex flex-col justify-center p-4 md:p-6">
                  <span className="text-[18px] leading-tight md:text-[22px]">{p.titulo}</span>
                  <span className="mt-2 text-[14px] leading-snug text-tinta/75">{p.texto}</span>
                  <span className="mt-3 text-[1.35rem] font-light leading-none md:text-[1.6rem]">{formatearPrecio(p.precio)}</span>
                  <s className="mt-1.5 text-[13px] text-tinta/70">{formatearPrecio(p.antes)}</s>
                  <span className="mt-4 w-fit border-b border-marron/50 pb-0.5 text-[14px] text-marron">{p.boton}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
        {transferencia.activo && <p className="mt-4 rounded-[1.1rem] border border-marron/35 px-4 py-3 text-center text-[14px] text-tinta/80">{transferencia.cartel}</p>}
      </div>
      <SeccionCombos />
    </>
  );
}
