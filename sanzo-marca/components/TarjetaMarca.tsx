import Image from "next/image";
import Link from "next/link";
import type { Marca } from "@/data/marcas";

export function TarjetaMarca({ marca, prioridad }: { marca: Marca; prioridad?: boolean }) {
  const contenido = (
    <article
      className={`group relative isolate aspect-[4/5] overflow-hidden rounded-[1.6rem] bg-lino shadow-[0_30px_60px_-30px_rgb(var(--tinta)/0.45)] ${
        marca.proximamente ? "opacity-70 grayscale-[0.6]" : ""
      }`}
    >
      <Image
        src={marca.foto}
        alt={marca.alt}
        fill
        priority={prioridad}
        sizes="(min-width: 768px) 33vw, 100vw"
        className="-z-10 object-cover transition-transform duration-[1200ms] ease-suave active:scale-[1.02]"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-tinta/90 via-tinta/45 to-transparent" />

      <div className="flex h-full flex-col justify-end p-6 text-crema">
        <p className="text-[11px] uppercase tracking-amplio text-crema/75">{marca.nombre}</p>
        <h2 className="mt-1 text-[2.6rem] font-light uppercase leading-none tracking-marca">{marca.apellido}</h2>
        <p className="mt-3 max-w-[17rem] text-[14px] leading-relaxed text-crema/85">{marca.bajada}</p>
        <span
          className={`mt-6 inline-flex w-fit items-center gap-3 rounded-full px-5 py-3 text-[11px] uppercase tracking-marca ${
            marca.proximamente ? "border border-crema/40 text-crema/70" : "bg-crema text-tinta"
          }`}
        >
          {marca.boton}
          {!marca.proximamente && <span aria-hidden>→</span>}
        </span>
      </div>
    </article>
  );

  if (marca.proximamente)
    return (
      <div aria-disabled className="flex aspect-[4/5] flex-col justify-end rounded-[1.6rem] border border-dashed border-tinta/25 p-6 md:aspect-auto md:h-full">
        <p className="text-[11px] uppercase tracking-amplio text-topo">{marca.nombre}</p>
        <h2 className="mt-1 text-[2.6rem] font-light uppercase leading-none tracking-marca text-tinta/40">{marca.apellido}</h2>
        <p className="mt-3 max-w-[17rem] text-[14px] leading-relaxed text-tinta/60">{marca.bajada}</p>
        <span className="mt-6 inline-flex w-fit rounded-full border border-tinta/20 px-5 py-3 text-[11px] uppercase tracking-marca text-tinta/50">
          {marca.boton}
        </span>
      </div>
    );
  if (marca.externo)
    return (
      <a href={marca.href} className="block">
        {contenido}
      </a>
    );
  return (
    <Link href={marca.href} className="block">
      {contenido}
    </Link>
  );
}
