import Image from "next/image";
import { nuestrosProductos } from "@/data/inicio";
import { Reveal } from "./Reveal";

/**
 * "Nuestros productos" del inicio: una tarjeta por sector, como miradaselementales.com (Renzo, 2026-12-22):
 * foto apaisada con esquinas redondeadas, título grande, una línea y el botón "Ver más" relleno.
 */
export function NuestrosProductos() {
  const { titulo, bajada, boton, tarjetas } = nuestrosProductos;
  return (
    <section id="nuestros-productos" aria-labelledby="nuestros-titulo" className="bg-crema py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <Reveal className="mb-10 text-center md:mb-14">
          <h2 id="nuestros-titulo" className="text-[1.9rem] font-normal uppercase tracking-[0.14em] md:text-5xl">
            {titulo}
          </h2>
          {bajada && <p className="mt-3 text-base text-tinta/75 md:text-lg">{bajada}</p>}
        </Reveal>
        <ul className="grid gap-y-12 md:grid-cols-3 md:gap-x-6">
          {tarjetas.map((t, i) => (
            <li key={t.titulo}>
              <Reveal delay={i * 80} className="h-full">
                <a href={t.link} className="group flex h-full flex-col items-center text-center">
                  <span className="relative block aspect-[2/1] w-full overflow-hidden rounded-2xl bg-lino">
                    {/* La foto entera (vertical) al medio y, de fondo, la misma foto estirada y desenfocada: así queda apaisada sin cortar nada. */}
                    <Image src={t.foto} alt="" fill aria-hidden sizes="(min-width: 768px) 20vw, 50vw" className="scale-110 object-cover opacity-80 blur-xl" />
                    <Image
                      src={t.foto}
                      alt=""
                      fill
                      sizes="(min-width: 768px) 16vw, 45vw"
                      className="object-contain transition-transform duration-700 ease-suave md:group-hover:scale-[1.03]"
                    />
                  </span>
                  <span className="mt-5 block text-2xl font-medium tracking-[0.04em] md:text-[1.7rem]">{t.titulo}</span>
                  <span className="mt-2 block max-w-xs text-[15px] leading-snug text-tinta/75">{t.texto}</span>
                  <span className="mt-auto pt-5">
                    <span className="inline-flex min-h-[48px] items-center rounded-full bg-marron px-9 text-base text-crema transition-[background-color,transform] duration-300 group-hover:bg-tinta group-active:scale-[0.97]">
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
