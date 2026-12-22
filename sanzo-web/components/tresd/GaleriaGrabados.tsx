"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { estudioGrabados as t, piezasGrabables, type PiezaGrabable } from "@/data/grabados";
import { grabados } from "@/data/inicio";
import { formatearPrecio } from "@/lib/formato";
import { CabezaApartado } from "../CabezaApartado";
import { EstudioGrabados, type Caras } from "./EstudioGrabados";

const VACIO: Caras = { adelante: [], atras: [] };
const piezaDeUrl = () => piezasGrabables.find((p) => p.id === new URLSearchParams(location.search).get("pieza")) ?? null;

/**
 * Grabados: primero una galería con cada pieza y, al tocar una, su personalizador (Santi, 2026-12-22: "que sea visual y no una lista con texto").
 * La pieza queda en la dirección (?pieza=termo): se puede compartir y el "atrás" del celu vuelve a la galería.
 */
export function GaleriaGrabados() {
  const [pieza, setPieza] = useState<PiezaGrabable | null>(null);
  // Cada pieza guarda lo suyo aunque se vuelva a la galería.
  const [disenos, setDisenos] = useState<Record<string, Caras>>({});
  const arriba = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const leer = () => setPieza(piezaDeUrl());
    leer();
    window.addEventListener("popstate", leer);
    return () => window.removeEventListener("popstate", leer);
  }, []);

  const ir = (p: PiezaGrabable | null) => {
    const url = new URL(location.href);
    if (p) url.searchParams.set("pieza", p.id);
    else url.searchParams.delete("pieza");
    history.pushState(null, "", url);
    setPieza(p);
    requestAnimationFrame(() => arriba.current?.scrollIntoView({ behavior: "instant", block: "start" }));
  };

  return (
    <div ref={arriba} id="personalizar" className="scroll-mt-28">
      {pieza ? (
        <EstudioGrabados key={pieza.id} pieza={pieza} caras={disenos[pieza.id] ?? VACIO} setCaras={(f) => setDisenos((d) => ({ ...d, [pieza.id]: f(d[pieza.id] ?? VACIO) }))} onVolver={() => ir(null)} />
      ) : (
        <>
          <CabezaApartado previa={grabados.previa} titulo={grabados.titulo} bajada={grabados.bajada} />
          <ul className="mx-auto grid max-w-7xl grid-cols-2 gap-x-3 gap-y-8 px-4 pb-16 md:grid-cols-4 md:gap-x-5 md:gap-y-12 md:px-8 md:pb-24">
            {piezasGrabables.map((p, i) => (
              <li key={p.id} className={i === 0 ? "col-span-2" : ""}>
                <button type="button" onClick={() => ir(p)} aria-label={`${t.galeria.boton}: ${p.nombre}`} className="group block w-full text-left">
                  <span className={`relative block w-full overflow-hidden rounded-[1.1rem] bg-lino ${i === 0 ? "aspect-[7/4] md:aspect-auto md:h-[calc((min(100vw,80rem)-4rem-3.75rem)/4)]" : "aspect-square"}`}>
                    <Image src={p.foto} alt="" fill priority={i < 3} sizes={i === 0 ? "(min-width: 768px) 600px, 100vw" : "(min-width: 768px) 300px, 50vw"} className="object-cover transition-transform duration-[1200ms] ease-suave md:group-hover:scale-[1.04]" />
                  </span>
                  <span className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-[19px] leading-tight md:text-[22px]">{p.nombre}</span>
                    {p.precio !== null && <span className="text-[15px] text-tinta/75">{formatearPrecio(p.precio)}</span>}
                  </span>
                  <span className="mt-0.5 block text-[14px] text-tinta/65">{p.detalle}</span>
                  <span className="mt-2 inline-block text-[14px] text-marron underline underline-offset-4">{t.galeria.boton}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
