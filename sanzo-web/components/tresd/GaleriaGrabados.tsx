"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { comparaciones } from "@/data/comparaciones";
import { estudioGrabados as t, piezasGrabables, type PiezaGrabable } from "@/data/grabados";
import { grabados } from "@/data/inicio";
import { chapita, ofertaChapita } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";
import { CabezaApartado } from "../CabezaApartado";
import { Comparacion } from "../Comparacion";
import { CuandoLlega } from "../CuandoLlega";
import { ResenasProducto, ValoracionProducto } from "../Valoraciones";
import { EstudioGrabados, disenoVacio, type Diseno } from "./EstudioGrabados";

const vistaDe = (pieza?: string | null, cuantas?: string | null) => ({ pieza: piezasGrabables.find((p) => p.id === pieza) ?? null, cuantas: (cuantas === "3" ? 3 : 1) as 1 | 3 });
const deUrl = () => {
  const q = new URLSearchParams(location.search);
  return vistaDe(q.get("pieza"), q.get("cuantas"));
};
const tresVacios = (p: PiezaGrabable) => [0, 1, 2].map((n) => disenoVacio(p, n));

/**
 * Grabados: primero la chapita (la que más se vende, con el combo de tres), después las demás piezas y, al tocar una, su personalizador (Santi, 2026-12-22).
 * La pieza queda en la dirección (?pieza=termo): se puede compartir y el "atrás" del celu vuelve a la galería.
 */
export function GaleriaGrabados({ inicial }: { inicial?: { pieza?: string; cuantas?: string } }) {
  // La pieza del link llega del servidor: así se abre directo en ella, sin mostrar antes la galería.
  const [{ pieza, cuantas }, setVista] = useState(() => vistaDe(inicial?.pieza, inicial?.cuantas));
  // Cada pieza guarda lo suyo aunque se vuelva a la galería.
  const [disenos, setDisenos] = useState<Record<string, Diseno[]>>({});
  const arriba = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const leer = () => setVista(deUrl());
    leer();
    window.addEventListener("popstate", leer);
    return () => window.removeEventListener("popstate", leer);
  }, []);

  const direccion = (p: PiezaGrabable | null, n: 1 | 3) => {
    const url = new URL(location.href);
    url.hash = "";
    if (p) url.searchParams.set("pieza", p.id);
    else url.searchParams.delete("pieza");
    if (p && n === 3) url.searchParams.set("cuantas", "3");
    else url.searchParams.delete("cuantas");
    return url;
  };
  const ir = (p: PiezaGrabable | null, n: 1 | 3 = 1) => {
    history.pushState(null, "", direccion(p, n));
    setVista({ pieza: p, cuantas: n });
    requestAnimationFrame(() => arriba.current?.scrollIntoView({ behavior: "instant", block: "start" }));
  };

  const primera = piezasGrabables.find((p) => p.carrito);
  const resto = piezasGrabables.filter((p) => p !== primera);

  return (
    <div ref={arriba} id="personalizar" className="scroll-mt-28">
      {pieza ? (
        <EstudioGrabados
          key={pieza.id}
          pieza={pieza}
          disenos={(disenos[pieza.id] ?? tresVacios(pieza)).slice(0, cuantas)}
          cuantas={cuantas}
          onCuantas={(n) => {
            history.replaceState(null, "", direccion(pieza, n));
            setVista({ pieza, cuantas: n });
          }}
          onDiseno={(cual, f) => setDisenos((d) => ({ ...d, [pieza.id]: (d[pieza.id] ?? tresVacios(pieza)).map((x, i) => (i === cual ? f(x) : x)) }))}
          onListo={() => setDisenos((d) => ({ ...d, [pieza.id]: tresVacios(pieza) }))}
          onVolver={() => ir(null)}
        />
      ) : (
        <>
          <CabezaApartado previa={grabados.previa} titulo={grabados.titulo} bajada={grabados.bajada} />
          {primera && (
            <section aria-labelledby="chapita-titulo" className="mx-auto max-w-7xl px-4 md:px-8">
              <div className="overflow-hidden rounded-[1.4rem] bg-lino md:grid md:grid-cols-2 xl:grid-cols-[5fr_7fr]">
                <button type="button" onClick={() => ir(primera)} aria-hidden="true" tabIndex={-1} className="group relative block aspect-[5/6] w-full overflow-hidden md:m-5 md:w-auto md:self-center md:rounded-[1.1rem] xl:m-0 xl:aspect-auto xl:min-h-[620px] xl:self-stretch xl:rounded-none">
                  <Image src={primera.foto} alt="" fill priority sizes="(min-width: 768px) 540px, 100vw" className="object-cover object-[50%_55%]" />
                </button>
                <div className="flex flex-col justify-center p-5 pb-6 xl:p-12">
                  <p className="text-[14px] text-marron">{t.galeria.destacada}</p>
                  <h2 id="chapita-titulo" className="mt-1 text-[2rem] leading-none md:text-5xl">
                    {primera.nombre}
                  </h2>
                  <a href="#opiniones" className="mt-3 w-fit">
                    <ValoracionProducto id={chapita.id} className="!text-[14px]" />
                  </a>
                  <p className="mt-4 text-[16px] leading-relaxed text-tinta/80 md:text-[17px]">{t.galeria.texto}</p>
                  <ul aria-label="Formas" className="mt-4 flex gap-3 md:gap-4">
                    {primera.formas?.map((f) => (
                      <li key={f.id} className="flex flex-1 flex-col items-center gap-2 text-center text-[12px] leading-tight text-tinta/75 md:text-[13px]">
                        <span className="relative block h-16 w-full md:h-20">
                          <Image src={f.foto} alt="" fill sizes="80px" className="object-contain object-bottom" style={{ transform: `scale(${f.escala})`, transformOrigin: "50% 100%" }} />
                        </span>
                        {f.nombre}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 grid gap-2.5 lg:grid-cols-2">
                    <button type="button" onClick={() => ir(primera)} className="btn-primario w-full flex-col py-3.5 text-[13px]">
                      {t.galeria.una}
                      {primera.precio !== null && <span className="mt-0.5 block text-[16px] normal-case tracking-normal">{formatearPrecio(primera.precio)}</span>}
                    </button>
                    {ofertaChapita.tresPorDos.activa && primera.precio !== null && (
                      <button type="button" onClick={() => ir(primera, 3)} className="btn-borde w-full flex-col py-3.5 text-[13px]">
                        {t.galeria.tres}
                        <span className="mt-0.5 block text-[16px] normal-case tracking-normal">
                          {formatearPrecio(primera.precio * 2)} <s className="ml-1 text-[14px] opacity-60">{formatearPrecio(primera.precio * 3)}</s>
                        </span>
                      </button>
                    )}
                  </div>
                  <CuandoLlega className="mt-3" />
                </div>
              </div>
            </section>
          )}
          <section aria-labelledby="resto-titulo" className="mx-auto max-w-7xl px-4 pb-16 pt-14 md:px-8 md:pb-24 md:pt-20">
            <h2 id="resto-titulo" className="titulo-seccion mb-8 text-center md:mb-12">
              {t.galeria.resto}
            </h2>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-5 lg:grid-cols-6">
              {resto.map((p, i) => (
                <li key={p.id} className={i === resto.length - 1 && resto.length % 2 ? "col-span-2 md:col-span-1" : ""}>
                  <button type="button" onClick={() => ir(p)} aria-label={`${t.galeria.boton}: ${p.nombre}`} className="group block w-full text-left">
                    <span className={`relative block w-full overflow-hidden rounded-[1.1rem] bg-lino ${i === resto.length - 1 && resto.length % 2 ? "aspect-[7/4] md:aspect-[4/5]" : "aspect-[4/5]"}`}>
                      <Image src={p.foto} alt="" fill sizes="(min-width: 768px) 250px, 50vw" className="object-cover transition-transform duration-[1200ms] ease-suave md:group-hover:scale-[1.04]" />
                    </span>
                    <span className="mt-3 block text-[19px] leading-tight md:text-[21px]">{p.nombre}</span>
                    <span className="mt-0.5 block text-[14px] text-tinta/65">{p.detalle}</span>
                    <span className="mt-2 inline-block text-[14px] text-marron underline underline-offset-4">{t.galeria.boton}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <section aria-labelledby="como-grabados" className="border-t border-tinta/10 bg-lino px-4 py-16 md:px-8 md:py-24">
        <h2 id="como-grabados" className="titulo-seccion text-center">
          {grabados.como.titulo}
        </h2>
        <ol className="mx-auto mt-10 grid max-w-5xl gap-8 md:mt-14 md:grid-cols-3 md:gap-12">
          {grabados.como.pasos.map((p) => (
            <li key={p.titulo} className="border-t border-tinta/30 pt-4">
              <h3 className="text-xl">{p.titulo}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-tinta/75">{p.texto}</p>
            </li>
          ))}
        </ol>
      </section>
      {/* Las opiniones: de la chapita en la galería y en la chapita; en las piezas que todavía no tienen, las de la tienda. */}
      <section id="opiniones" className="mx-auto max-w-5xl scroll-mt-28 px-4 py-16 md:px-8 md:py-24">
        {!pieza || pieza.carrito ? <ResenasProducto key="chapita" id={chapita.id} titulo={grabados.resenas} grilla /> : <ResenasProducto key="tienda" titulo={grabados.resenasTienda} grilla />}
      </section>
      {(!pieza || pieza.carrito) && <Comparacion datos={comparaciones.chapita} />}
    </div>
  );
}
