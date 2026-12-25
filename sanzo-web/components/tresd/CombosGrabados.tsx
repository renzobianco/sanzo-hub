"use client";

import Image from "next/image";
import { combosGrabados, estudioGrabados, precioCombo, type ComboGrabado } from "@/data/grabados";
import { sitio } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";

const t = estudioGrabados.combos;

/** Los combos de Grabados, con lo que sale por separado y lo que se paga, como los de Sanzo Pets (Santi, 2026-12-24). */
export function CombosGrabados({ combos = combosGrabados, onArmar }: { combos?: ComboGrabado[]; onArmar: (c: ComboGrabado) => void }) {
  return (
    <section id="combos" aria-labelledby="combos-grabados-titulo" className="mx-auto max-w-7xl scroll-mt-28 px-4 pt-14 md:px-8 md:pt-20">
      <div className="mb-8 text-center md:mb-12">
        <p className="eyebrow">{t.previa}</p>
        <h2 id="combos-grabados-titulo" className="titulo-seccion mt-3">
          {t.titulo}
        </h2>
        <p className="mt-3 text-[16px] text-tinta/75">{t.texto}</p>
      </div>
      <ul className={`grid gap-4 md:grid-cols-2 md:gap-5 ${combos.length === 1 ? "mx-auto max-w-md md:grid-cols-1" : combos.length > 2 ? "xl:grid-cols-4" : ""}`}>
        {combos.map((c) => {
          const precio = precioCombo(c);
          return (
            <li key={c.id} className="flex flex-col overflow-hidden rounded-[1.1rem] bg-lino">
              <div className="grid aspect-[4/3] gap-0.5 md:aspect-[5/4]" style={{ gridTemplateColumns: `repeat(${c.fotos.length}, minmax(0, 1fr))` }}>
                {c.fotos.map((f) => (
                  <span key={f} className="relative block overflow-hidden">
                    <Image src={f} alt="" fill sizes={c.fotos.length > 1 ? "(min-width: 1280px) 160px, (min-width: 768px) 25vw, 50vw" : "(min-width: 1280px) 320px, (min-width: 768px) 50vw, 100vw"} className="object-cover" />
                  </span>
                ))}
              </div>
              <div className="flex flex-1 flex-col p-4 pb-5">
                <h3 className="text-[21px] leading-tight">{c.nombre}</h3>
                <p className="mt-1 text-[14px] leading-snug text-tinta/75">{c.detalle}</p>
                <div className="mt-auto pt-4">
                  {precio && (
                    <>
                      <p className="text-[13px] text-tinta/70">
                        {t.separado} <s>{formatearPrecio(precio.separado)}</s>
                      </p>
                      <div className="mb-4 mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                        <p className="text-[21px] leading-none">
                          <span className="mr-1.5 text-[13px] text-tinta/70">{precio.desde ? t.desde : t.pagas}</span>
                          {formatearPrecio(precio.paga)}
                        </p>
                        <span className="whitespace-nowrap rounded-full bg-marron px-2.5 py-1 text-[12px] text-crema">
                          {sitio.kit.ahorro} {formatearPrecio(precio.separado - precio.paga)}
                        </span>
                      </div>
                    </>
                  )}
                  <button type="button" disabled={!precio} onClick={() => onArmar(c)} aria-label={precio ? `${t.armar}: ${c.nombre}` : undefined} className={`${precio ? "btn-primario" : "btn-borde opacity-60"} min-h-[48px] w-full px-3 text-[13px]`}>
                    {precio ? t.armar : estudioGrabados.sinPrecio}
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Arriba del personalizador, mientras se arma un combo de varias piezas: por cuál va y cuál sigue. */
export function PasosCombo({ combo, van, nombres, onSalir }: { combo: ComboGrabado; van: number; nombres: string[]; onSalir: () => void }) {
  return (
    <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-[1.1rem] bg-lino px-4 py-3 md:mx-auto md:max-w-6xl" role="status">
      <p className="text-[15px]">
        {combo.nombre} <span className="text-tinta/65">· {t.paso} {van + 1} de {nombres.length}</span>
      </p>
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px]">
        {nombres.map((n, i) => (
          <li key={n} aria-current={i === van ? "step" : undefined} className={i === van ? "text-tinta underline decoration-marron underline-offset-4" : "text-tinta/65"}>
            {i < van ? `${n} ✓` : n}
          </li>
        ))}
        <li>
          <button type="button" onClick={onSalir} className="min-h-[44px] text-[14px] text-marron underline underline-offset-4">
            {t.salir}
          </button>
        </li>
      </ol>
    </div>
  );
}
