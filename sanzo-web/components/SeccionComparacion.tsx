import Image from "next/image";
import Link from "next/link";
import { Palabras } from "./Palabras";
import { Reveal } from "./Reveal";
import { comparacion, tamanoChapita } from "@/data/products";

/** Tilde, cruz o raya, dibujados (sin emojis) con la paleta de la marca. */
function Marca({ valor, destacada }: { valor: "si" | "no" | "masomenos"; destacada?: boolean }) {
  if (valor === "si")
    return (
      <span className={`inline-grid h-7 w-7 place-items-center rounded-full ${destacada ? "bg-marron text-crema" : "bg-marron/15 text-marron"}`}>
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4.5 10.5l3.5 3.5 7.5-8" />
        </svg>
        <span className="sr-only">Sí</span>
      </span>
    );
  if (valor === "no")
    return (
      <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-tinta/[0.06] text-tinta/45">
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
        </svg>
        <span className="sr-only">No</span>
      </span>
    );
  return (
    <span className="inline-grid h-7 w-7 place-items-center text-tinta/45">
      <span className="h-[2px] w-3.5 rounded-full bg-current" aria-hidden="true" />
      <span className="sr-only">Depende</span>
    </span>
  );
}

/**
 * "¿Cómo lo identificás?": tabla de tildes y cruces contra otras formas de identificar al perro
 * (la nuestra no gana en todo, para que sea creíble) + "Así de grande es" con una foto real en la mano.
 */
export function SeccionComparacion() {
  const { columnas, filas } = comparacion;
  return (
    <section id="comparacion" aria-labelledby="comparacion-titulo" className="bg-crema py-16 md:py-24">
      <div className="mx-auto max-w-3xl px-4">
        <Reveal className="mb-8 text-center">
          <p className="eyebrow">{comparacion.eyebrow}</p>
          <h2 id="comparacion-titulo" className="titulo-seccion mt-3">
            <Palabras texto={comparacion.titulo} />
          </h2>
          <p className="mx-auto mt-3 max-w-sm text-sm text-tinta/70">{comparacion.bajada}</p>
        </Reveal>

        <Reveal>
          <div className="overflow-hidden rounded-[1.25rem] bg-lino shadow-[0_18px_40px_-24px_rgb(var(--tinta)/0.35)]">
            <table className="w-full table-fixed border-collapse text-left">
              <caption className="sr-only">Comparación de formas de identificar a tu perro</caption>
              <colgroup>
                <col className="w-[34%]" />
                {columnas.map((c) => (
                  <col key={c} />
                ))}
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className="p-3" />
                  {columnas.map((c, i) => (
                    <th
                      key={c}
                      scope="col"
                      className={`px-1 pb-3 pt-4 text-center align-bottom text-[10px] font-normal uppercase leading-tight tracking-[0.08em] md:text-[11px] md:tracking-[0.12em] ${
                        i === 0 ? "rounded-t-2xl bg-marron text-crema" : "text-tinta/60"
                      }`}
                    >
                      {i === 0 ? <span className="block font-medium">{c}</span> : c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((f, r) => (
                  <tr key={f.texto} className="border-t border-tinta/[0.07]">
                    <th scope="row" className="py-3 pl-3 pr-1 text-[12.5px] font-normal leading-snug text-tinta md:pl-5 md:text-sm">
                      {f.texto}
                    </th>
                    {f.valores.map((v, i) => (
                      <td key={i} className={`py-3 text-center ${i === 0 ? `bg-marron/[0.08] ${r === filas.length - 1 ? "rounded-b-2xl" : ""}` : ""}`}>
                        <Marca valor={v} destacada={i === 0} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-center text-[11px] text-tinta/50">{comparacion.nota}</p>
        </Reveal>

        {/* Así de grande es: foto real en la mano. */}
        <Reveal className="mt-14 grid items-center gap-6 md:grid-cols-2 md:gap-10">
          <figure className="relative mx-auto aspect-[4/5] w-full max-w-xs overflow-hidden rounded-[1.25rem] bg-lino shadow-[0_18px_40px_-18px_rgb(var(--tinta)/0.45)]">
            <Image src={tamanoChapita.foto} alt="Chapita Sanzo grabada, en la palma de una mano" fill sizes="(min-width: 768px) 320px, 80vw" className="object-cover" />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-tinta/70 to-transparent px-4 pb-3 pt-10 text-[11px] uppercase tracking-marca text-crema">
              {tamanoChapita.pie}
            </figcaption>
          </figure>
          <div className="text-center md:text-left">
            <h3 className="text-lg font-light uppercase tracking-marca">{tamanoChapita.titulo}</h3>
            <p className="mt-3 text-sm leading-relaxed text-tinta/75">{tamanoChapita.texto}</p>
            {tamanoChapita.medidas.length > 0 && (
              <ul className="mt-4 space-y-1.5 text-sm">
                {tamanoChapita.medidas.map((m) => (
                  <li key={m.forma} className="flex justify-between gap-4 border-b border-tinta/10 pb-1.5 md:max-w-xs">
                    <span className="text-tinta/70">{m.forma}</span>
                    <span>{m.medida}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href={comparacion.boton.href} className="btn btn-primario mt-6">
              {comparacion.boton.texto}
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
