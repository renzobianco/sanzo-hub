import Image from "next/image";
import { nuestrosProductos } from "@/data/inicio";
import { Palabras } from "./Palabras";
import { Reveal } from "./Reveal";

/** "Nuestros productos" del inicio: una tarjeta por cada cosa que vendemos, con foto, texto y "Ver más". */
export function NuestrosProductos() {
  const { titulo, bajada, boton, tarjetas } = nuestrosProductos;
  return (
    <section id="nuestros-productos" aria-labelledby="nuestros-titulo" className="bg-crema py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <Reveal className="mb-10 text-center md:mb-14">
          <h2 id="nuestros-titulo" className="titulo-seccion">
            <Palabras texto={titulo} />
          </h2>
          {bajada && <p className="mt-3 text-[15px] text-tinta/75">{bajada}</p>}
        </Reveal>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-9 md:grid-cols-4 md:gap-x-6 md:gap-y-12">
          {tarjetas.map((t, i) => (
            <li key={t.titulo}>
              <Reveal delay={(i % 4) * 80} className="h-full">
                <a href={t.link} className="group flex h-full flex-col">
                  <span className="relative block aspect-[4/5] overflow-hidden rounded-[0.9rem] bg-lino">
                    <Image
                      src={t.foto}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 25vw, 50vw"
                      className="object-cover transition-transform duration-700 ease-suave md:group-hover:scale-[1.04]"
                    />
                  </span>
                  <span className="mt-4 block text-[14px] uppercase tracking-[0.16em] md:text-[15px]">{t.titulo}</span>
                  <span className="mt-1.5 block text-[13px] leading-snug text-tinta/70 md:text-sm">{t.texto}</span>
                  <span className="mt-auto pt-3">
                    <span className="inline-block border-b border-tinta/60 pb-0.5 text-[11px] uppercase tracking-marca transition-colors group-hover:border-marron group-hover:text-marron">
                      {boton}
                    </span>
                  </span>
                </a>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
