import type { Metadata } from "next";
import Image from "next/image";
import { grabados, sitio } from "@/data/marcas";
import { letras } from "../fuentes";
import { Personalizador } from "@/components/grabados/Personalizador";
import { textos as textosPersonalizador } from "@/data/grabados";

export const metadata: Metadata = { title: "sanzo grabados", description: grabados.bajada };

export default function Grabados() {
  const g = grabados;
  const linkWa = `https://wa.me/${sitio.whatsapp}?text=${encodeURIComponent(g.consulta.mensaje)}`;

  return (
    <>
      {/* Portada */}
      <section className="px-5 pb-12 pt-24 md:pt-32">
        <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
          <div>
            <h1 className="animate-entrada [animation-delay:100ms]">
              <span className="sr-only">sanzo grabados</span>
              <Image
                src="/logo-sanzo-grabados.png"
                alt=""
                width={1549}
                height={366}
                priority
                className="h-auto w-[62vw] max-w-[340px]"
              />
              <span aria-hidden className="mt-3 block text-[13px] font-light uppercase tracking-amplio text-marron">
                grabados
              </span>
            </h1>
            <p className="mt-5 max-w-sm animate-entrada text-[15px] leading-relaxed text-tinta/75 [animation-delay:200ms]">
              {g.bajada}
            </p>
            <a
              href="#armar"
              className="mt-8 inline-flex animate-entrada items-center gap-3 rounded-full bg-tinta px-6 py-4 text-[11px] uppercase tracking-marca text-crema [animation-delay:300ms]"
            >
              Armá tu grabado <span aria-hidden>↓</span>
            </a>
          </div>
          <div className="relative aspect-[31/33] overflow-hidden rounded-[1.6rem] shadow-[0_30px_60px_-30px_rgb(var(--tinta)/0.45)]">
            <Image src={g.foto} alt={g.alt} fill priority sizes="(min-width: 768px) 50vw, 100vw" className="animate-zoom-lento object-cover" />
          </div>
        </div>
      </section>

      {/* Cómo se pide */}
      <section className="border-y border-tinta/10 bg-lino/50 px-5 py-14">
        <ol className="mx-auto grid max-w-6xl gap-8 md:grid-cols-3">
          {g.pasos.map((p, i) => (
            <li key={p.titulo} className="flex gap-4">
              <span className="text-[2rem] font-light leading-none text-marron">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h2 className="text-[13px] uppercase tracking-marca">{p.titulo}</h2>
                <p className="mt-1 text-[14px] text-tinta/70">{p.texto}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Personalizador */}
      <section id="armar" className="scroll-mt-14 px-5 py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-[2rem] font-light leading-tight">{textosPersonalizador.titulo}</h2>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-tinta/70">{textosPersonalizador.bajada}</p>
          <div className="mt-8">
            <Personalizador />
          </div>
        </div>
      </section>

      {/* Letras */}
      <section className="px-5 py-16">
        <div className="mx-auto max-w-6xl">
          <p className="text-[11px] uppercase tracking-amplio text-topo">Elegí la letra</p>
          <h2 className="mt-2 text-[1.8rem] font-light leading-tight">Nueve letras para tu nombre</h2>
          <ul className="mt-8 grid grid-cols-3 gap-3 md:grid-cols-9">
            {g.letras.map((l) => (
              <li
                key={l.nombre}
                className="flex aspect-square flex-col items-center justify-center rounded-2xl border border-tinta/10 bg-lino/40"
              >
                <span className={`${letras[l.fuente]} text-[1.6rem] leading-none text-tinta`}>{g.ejemploLetra}</span>
                <span className="mt-3 text-[10px] uppercase tracking-marca text-tinta/55">{l.nombre}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* La cara de tu perro */}
      <section className="px-5 pb-16">
        <div className="mx-auto grid max-w-6xl items-center gap-8 rounded-[1.6rem] bg-lino px-6 py-10 md:grid-cols-[1fr_1.2fr] md:px-12">
          <div className="relative mx-auto aspect-square w-48 overflow-hidden rounded-full bg-tinta md:w-64">
            <Image src={g.cara.foto} alt={g.cara.alt} fill sizes="256px" className="object-contain p-6" />
          </div>
          <div>
            <h2 className="text-[1.8rem] font-light leading-tight">{g.cara.titulo}</h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-tinta/75">{g.cara.texto}</p>
          </div>
        </div>
      </section>

      {/* Piezas */}
      <section className="px-5 pb-16">
        <div className="mx-auto max-w-6xl">
          <p className="text-[11px] uppercase tracking-amplio text-topo">Piezas</p>
          <ul className="mt-6 divide-y divide-tinta/10 border-y border-tinta/10">
            {g.piezas.map((p) => (
              <li key={p.nombre} className="flex items-baseline justify-between py-4">
                <span className="text-[17px] font-light">{p.nombre}</span>
                <span className="text-[12px] uppercase tracking-marca text-tinta/55">{p.texto}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Comprar o consultar */}
      <section className="px-5 pb-20">
        <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-2">
          <a href={g.comprar.href} className="block rounded-[1.6rem] bg-tinta p-7 text-crema">
            <h2 className="text-[1.4rem] font-light">{g.comprar.titulo}</h2>
            <p className="mt-2 text-[14px] text-crema/75">{g.comprar.texto}</p>
            <span className="mt-6 inline-flex items-center gap-3 rounded-full bg-crema px-5 py-3 text-[11px] uppercase tracking-marca text-tinta">
              {g.comprar.boton} <span aria-hidden>→</span>
            </span>
          </a>
          <a href={linkWa} target="_blank" rel="noreferrer" className="block rounded-[1.6rem] border border-tinta/15 p-7">
            <h2 className="text-[1.4rem] font-light">{g.consulta.titulo}</h2>
            <p className="mt-2 text-[14px] text-tinta/70">{g.consulta.texto}</p>
            <span className="mt-6 inline-flex items-center gap-3 rounded-full bg-marron px-5 py-3 text-[11px] uppercase tracking-marca text-crema">
              {g.consulta.boton} <span aria-hidden>→</span>
            </span>
          </a>
        </div>
      </section>
    </>
  );
}
