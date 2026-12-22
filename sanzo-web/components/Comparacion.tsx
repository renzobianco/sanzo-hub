import type { DatosComparacion } from "@/data/comparaciones";
import { Reveal } from "./Reveal";

/** Cuadro de dos columnas: lo nuestro (destacado) y la forma tradicional. Textos en data/comparaciones.ts. */
export function Comparacion({ datos }: { datos: DatosComparacion }) {
  const { id, previa, titulo, nuestro, otro, filas, nota } = datos;
  return (
    <section aria-labelledby={`comparacion-${id}`} className="bg-lino px-4 py-16 md:px-8 md:py-24">
      <Reveal className="mx-auto max-w-4xl">
        <p className="eyebrow text-center">{previa}</p>
        <h2 id={`comparacion-${id}`} className="titulo-seccion mt-3 text-center">
          {titulo}
        </h2>
        <table className="mt-8 w-full table-fixed border-separate border-spacing-0 text-left md:mt-12">
          <thead>
            <tr>
              <td className="hidden md:table-cell" />
              <th scope="col" className="rounded-t-2xl bg-tinta px-4 py-4 text-[14px] font-normal text-crema md:px-6 md:text-lg">
                {nuestro}
              </th>
              <th scope="col" className="px-4 py-4 text-[14px] font-normal text-tinta/60 md:px-6 md:text-lg">
                {otro}
              </th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={f.que} className="align-top">
                <th scope="row" className="hidden border-t border-tinta/15 py-5 pr-4 text-[15px] font-normal text-tinta/70 md:table-cell">
                  {f.que}
                </th>
                <td className={`border-t border-crema/15 bg-tinta px-4 py-4 text-[15px] leading-snug text-crema md:px-6 md:py-5 md:text-base ${i === filas.length - 1 ? "rounded-b-2xl" : ""}`}>
                  <span aria-hidden="true" className="mb-1 block text-[12px] text-crema/60 md:hidden">
                    {f.que}
                  </span>
                  {f.nuestro}
                </td>
                <td className="border-t border-tinta/15 px-4 py-4 text-[15px] leading-snug text-tinta/70 md:px-6 md:py-5 md:text-base">
                  <span aria-hidden="true" className="mb-1 block text-[12px] text-tinta/50 md:hidden">
                    {f.que}
                  </span>
                  {f.otro}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {nota && <p className="mt-6 text-center text-[15px] text-tinta/75">{nota}</p>}
      </Reveal>
    </section>
  );
}
