import type { DatosComparacion } from "@/data/comparaciones";

/** Lo que nos diferencia en tres frases, sin cuadro: solo al elegir la chapita (Santi, 2026-12-23: "algo más sencillo"). */
export function ComparacionSimple({ titulo, puntos }: { titulo: string; puntos: readonly { nuestro: string; otro: string }[] }) {
  return (
    <section aria-labelledby="comparacion-simple" className="mx-auto max-w-5xl px-4 pt-14 md:px-8 md:pt-20">
      <h2 id="comparacion-simple" className="text-center text-xl font-light uppercase tracking-marca md:text-2xl">
        {titulo}
      </h2>
      <ul className="mt-6 grid divide-y divide-tinta/15 text-center md:mt-9 md:grid-cols-3 md:divide-x md:divide-y-0">
        {puntos.map((p) => (
          <li key={p.nuestro} className="px-4 py-5 md:py-2">
            <p className="text-[1.35rem] leading-tight md:text-2xl">{p.nuestro}</p>
            <p className="mt-1.5 text-[15px] text-tinta/65">{p.otro}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Lo nuestro y la forma tradicional adentro de un producto: un renglón que se abre. */
export function ComparacionCorta({ datos, abierta = false, className = "" }: { datos: DatosComparacion; abierta?: boolean; className?: string }) {
  const { previa, titulo, nuestro, otro, filas } = datos;
  return (
    <details open={abierta} className={`group/comp border-y border-tinta/15 ${className}`}>
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-[15px] [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-[12px] text-tinta/70">{previa}</span>
          {titulo}
        </span>
        <span aria-hidden="true" className="text-xl font-light leading-none transition-transform duration-300 group-open/comp:rotate-45">+</span>
      </summary>
      <table className="mb-4 w-full table-fixed text-left text-[14px] leading-snug">
        <thead>
          <tr className="align-bottom">
            <th scope="col" className="pb-2 pr-3 font-normal text-marron">{nuestro}</th>
            <th scope="col" className="pb-2 pl-3 font-normal text-tinta/70">{otro}</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.que} className="border-t border-tinta/10 align-top">
              <td className="py-3 pr-3">
                <span className="mb-0.5 block text-[12px] text-tinta/70">{f.que}</span>
                {f.nuestro}
              </td>
              <td className="py-3 pl-3 text-tinta/65">
                <span className="mb-0.5 block text-[12px] text-tinta/70">{f.que}</span>
                {f.otro}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
