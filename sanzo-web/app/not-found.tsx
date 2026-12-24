import type { Metadata } from "next";
import { noEncontrada, puertas } from "@/data/inicio";

export const metadata: Metadata = { title: "No encontramos esa página | Sanzo", robots: { index: false } };

export default function NoEncontrada() {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-20 text-center">
      <p className="eyebrow">{noEncontrada.previa}</p>
      <h1 className="titulo-seccion mt-3">{noEncontrada.titulo}</h1>
      <p className="mt-4 text-[15px] text-tinta/75 md:text-base">{noEncontrada.texto}</p>
      <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
        {puertas.marcas
          .filter((m) => !m.cartel)
          .map((m) => (
            <a key={m.link} href={m.link} className="btn-primario">
              Sanzo {m.apellido}
            </a>
          ))}
      </div>
      <a href="/" className="mt-6 inline-flex min-h-[44px] items-center text-[15px]">
        <span className="border-b border-tinta/40">Volver al inicio</span>
      </a>
    </section>
  );
}
