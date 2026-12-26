import Link from "next/link";
import { Palabras } from "./Palabras";

/** En el celu van sin migas: arriba ya está la barra con "Inicio".
 * Título de los apartados nuevos (Grabados, Promos, Nosotros): migas, previa, título y bajada.
 * Los títulos cortos van siempre en un renglón: si no, pasaban de dos a uno al cargar la letra y la página saltaba. */
export function CabezaApartado({ previa, titulo, bajada, marca }: { previa: string; titulo: string; bajada?: string; /** `previa` bien grande, como título, y `titulo` debajo (Grabados; Renzo, 2026-12-26). */ marca?: boolean }) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-10 pt-10 text-center md:px-8 md:pb-14 md:pt-16">
      <p className="hidden text-[12px] text-tinta/70 md:block">
        <Link href="/" className="border-b border-tinta/30">Inicio</Link> / {titulo}
      </p>
      <p className={marca ? "text-[clamp(3.4rem,18vw,4.75rem)] font-light uppercase leading-none tracking-marca md:mt-6 md:text-8xl" : "eyebrow md:mt-6"}>{marca ? <Palabras texto={previa} alCargar /> : previa}</p>
      <h1 className={`titulo-seccion mt-3 ${titulo.length <= 20 ? "max-md:whitespace-nowrap max-md:text-[clamp(1.1rem,5.7vw,1.5rem)]" : ""}`}>
        <Palabras texto={titulo} alCargar />
      </h1>
      {bajada && <p className="mx-auto mt-4 max-w-xl text-[15px] text-tinta/75 md:text-base">{bajada}</p>}
    </div>
  );
}
