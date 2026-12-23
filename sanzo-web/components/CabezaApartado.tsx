import { Palabras } from "./Palabras";

/** Título de los apartados nuevos (Grabados, Promos, Nosotros): migas, previa, título y bajada.
 * Los títulos cortos van siempre en un renglón: si no, pasaban de dos a uno al cargar la letra y la página saltaba. */
export function CabezaApartado({ previa, titulo, bajada }: { previa: string; titulo: string; bajada?: string }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-10 text-center md:px-8 md:pb-14 md:pt-16">
      <p className="text-[12px] text-tinta/70">
        <a href="/" className="border-b border-tinta/30">Inicio</a> / {titulo}
      </p>
      <p className="eyebrow mt-6">{previa}</p>
      <h1 className={`titulo-seccion mt-3 ${titulo.length <= 20 ? "max-md:whitespace-nowrap max-md:text-[clamp(1.1rem,5.7vw,1.5rem)]" : ""}`}>
        <Palabras texto={titulo} alCargar />
      </h1>
      {bajada && <p className="mx-auto mt-4 max-w-xl text-[15px] text-tinta/75 md:text-base">{bajada}</p>}
    </div>
  );
}
