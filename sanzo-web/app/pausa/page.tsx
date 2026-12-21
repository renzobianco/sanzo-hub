import Image from "next/image";
import { pausa } from "@/data/pausa";
import { sitio } from "@/data/products";

// La muestra middleware.ts en lugar de la tienda mientras `pausa.activa` esté en true (data/pausa.ts).
export default function Pausa() {
  return (
    <section className="bg-crema px-4 pb-6 pt-8 md:py-20">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-9 text-center md:flex-row md:gap-16 md:text-left">
        <div className="relative aspect-[4/5] w-full max-w-[17rem] shrink-0 overflow-hidden rounded-2xl bg-lino md:max-w-sm">
          <Image src={pausa.foto} alt="" fill priority sizes="(min-width: 768px) 384px, 272px" className="object-cover" />
        </div>
        <div className="flex flex-col items-center md:items-start">
          <h1 className="titulo-seccion text-balance">{pausa.titulo}</h1>
          <p className="mt-5 max-w-md text-[17px] font-light leading-relaxed text-tinta/85">{pausa.texto}</p>
          <a href={`https://www.instagram.com/${sitio.redes.instagram}`} target="_blank" rel="noopener noreferrer" className="btn-primario mt-8">
            {pausa.boton}
          </a>
          <p className="mt-3 text-[14px] font-light text-tinta/70">{pausa.bajadaBoton}</p>
        </div>
      </div>
    </section>
  );
}
