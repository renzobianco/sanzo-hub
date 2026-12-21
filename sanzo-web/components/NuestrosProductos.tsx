import Image from "next/image";
import { nuestrosProductos } from "@/data/inicio";
import { Palabras } from "./Palabras";
import { Reveal } from "./Reveal";

/** "Nuestros productos" del inicio: una tarjeta por sector, con foto, texto y "Ver más". */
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
        <ul className="mx-auto grid max-w-5xl grid-cols-3 gap-x-3 md:gap-x-8">
          {tarjetas.map((t, i) => (
            <li key={t.titulo}>
              <Reveal delay={i * 80} className="h-full">
                <a href={t.link} className="group flex h-full flex-col">
                  <span className="relative block aspect-[4/5] overflow-hidden rounded-[0.9rem] bg-lino">
                    <Image
                      src={t.foto}
                      alt=""
                      fill
                      sizes="33vw"
                      className="object-contain"
                    />
                  </span>
                  <span className="mt-3 block text-[13px] uppercase tracking-[0.14em] md:mt-4 md:text-[17px] md:tracking-[0.18em]">{t.titulo}</span>
                  <span className="mt-1.5 hidden text-[14px] leading-snug text-tinta/70 md:block">{t.texto}</span>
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
