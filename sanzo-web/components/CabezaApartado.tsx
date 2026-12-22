import { Palabras } from "./Palabras";

/** Título de los apartados nuevos (Grabados, Promos, Nosotros): migas, previa, título y bajada. */
export function CabezaApartado({ previa, titulo, bajada }: { previa: string; titulo: string; bajada?: string }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-10 text-center md:px-8 md:pb-14 md:pt-16">
      <p className="text-[12px] text-tinta/60">
        <a href="/" className="border-b border-tinta/30">Inicio</a> / {titulo}
      </p>
      <p className="eyebrow mt-6">{previa}</p>
      <h1 className="titulo-seccion mt-3">
        <Palabras texto={titulo} alCargar />
      </h1>
      {bajada && <p className="mx-auto mt-4 max-w-xl text-[15px] text-tinta/75 md:text-base">{bajada}</p>}
    </div>
  );
}
