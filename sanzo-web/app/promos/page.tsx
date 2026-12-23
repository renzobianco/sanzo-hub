import { CabezaApartado } from "@/components/CabezaApartado";
import { SeccionCombos } from "@/components/SeccionCombos";
import { ofertaChapita, promoKits, transferencia } from "@/data/products";
import { promos } from "@/data/inicio";
import { formatearPrecio } from "@/lib/formato";
import { metadatos } from "@/lib/metadatos";

export const metadata = metadatos("Promos de Sanzo Pets", promos.bajada, "/promos", "pets");

export default function Promos() {
  // Las promos que están activas en products.ts, con sus textos de siempre.
  const lista = [
    ofertaChapita.tresPorDos.activa && { titulo: ofertaChapita.tresPorDos.texto, texto: ofertaChapita.tresPorDos.aviso, link: "/grabados" },
    promoKits.activa && {
      titulo: promoKits.texto,
      texto: `Llevando ${promoKits.cantidad} Kits Completos, salen ${formatearPrecio(promoKits.precio)} pagando por transferencia.`,
      link: "/mascotas#kit",
    },
    transferencia.activo && { titulo: transferencia.titulo, texto: transferencia.cartel, link: "" },
  ].filter(Boolean) as { titulo: string; texto: string; link: string }[];

  return (
    <>
      <CabezaApartado previa={promos.previa} titulo={promos.titulo} bajada={promos.bajada} />
      {lista.length > 0 && (
        <ul className="mx-auto grid max-w-5xl gap-3 px-4 pb-6 md:grid-cols-3 md:px-8">
          {lista.map((p) => {
            const contenido = (
              <>
                <span className="block text-[13px] uppercase tracking-[0.16em]">{p.titulo}</span>
                <span className="mt-1.5 block text-[14px] text-tinta/75">{p.texto}</span>
              </>
            );
            return (
              <li key={p.titulo} className="rounded-[0.9rem] border border-marron/35 p-5">
                {p.link ? <a href={p.link} className="block">{contenido}</a> : contenido}
              </li>
            );
          })}
        </ul>
      )}
      <SeccionCombos />
    </>
  );
}
