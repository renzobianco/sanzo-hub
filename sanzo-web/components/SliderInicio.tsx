"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { slider } from "@/data/inicio";

/**
 * Fotos corredizas del principio del inicio (como miradaselementales.com): pasan solas de costado,
 * se deslizan con el dedo y se pasan con flechitas. Si alguien la toca, deja de pasar sola un rato.
 * Con "reducir movimiento" no pasa sola.
 */
export function SliderInicio() {
  const { fotos, cada } = slider;
  const pista = useRef<HTMLDivElement>(null);
  const [activa, setActiva] = useState(0);
  const quieto = useRef(0); // hasta cuándo no pasa sola (después de que la tocan)

  const ir = (i: number) => {
    const el = pista.current;
    if (!el) return;
    el.scrollTo({ left: el.clientWidth * i, behavior: "smooth" });
  };

  // Cuál se ve: por cuánto se corrió la pista.
  useEffect(() => {
    const el = pista.current;
    if (!el) return;
    const onScroll = () => setActiva(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (fotos.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (Date.now() < quieto.current || document.hidden) return;
      const el = pista.current;
      if (!el) return;
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      ir((i + 1) % fotos.length);
    }, cada);
    return () => clearInterval(t);
  }, [fotos.length, cada]);

  const tocar = () => (quieto.current = Date.now() + cada * 2);

  const paso = (d: number) => {
    tocar();
    const el = pista.current;
    const actual = el ? Math.round(el.scrollLeft / Math.max(1, el.clientWidth)) : activa;
    ir((actual + d + fotos.length) % fotos.length);
  };

  return (
    <section aria-label="Destacados" aria-roledescription="carrusel" className="relative">
      <div
        ref={pista}
        onPointerDown={tocar}
        onTouchStart={tocar}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {fotos.map((f, i) => (
          <a
            key={f.foto}
            href={f.link}
            aria-label={`${f.titulo}. ${f.boton}`}
            aria-hidden={i !== activa}
            tabIndex={i === activa ? 0 : -1}
            className="block w-full shrink-0 snap-start snap-always"
          >
            {/*
              Foto grande horizontal, como miradaselementales.com (Renzo, 2026-12-22): la foto entera al medio y de fondo
              la misma estirada y desenfocada (las nuestras son verticales). En la compu el texto va sobre el costado izquierdo;
              en el celu, debajo, para no tapar la foto.
            */}
            <span className="relative block aspect-[4/3] w-full overflow-hidden bg-lino md:aspect-[21/8]">
              <Image src={f.foto} alt="" fill aria-hidden priority={i === 0} sizes="50vw" className="scale-110 object-cover opacity-80 blur-2xl" />
              <Image src={f.foto} alt="" fill priority={i === 0} sizes="(min-width: 768px) 40vw, 70vw" className="object-contain" />
              <span className="absolute inset-y-0 left-[6%] hidden w-[28%] flex-col justify-center md:flex">
                <span className="rounded-2xl bg-crema/85 p-7 backdrop-blur-sm lg:p-9">
                  <span className="block text-[11px] uppercase tracking-amplio text-marron">{f.previa}</span>
                  <span className="mt-3 block text-3xl font-light uppercase leading-[1.05] tracking-[0.1em] lg:text-4xl">{f.titulo}</span>
                  <span className="mt-3 block text-[15px] text-tinta/75">{f.texto}</span>
                  <span className="btn-primario mt-6 inline-flex px-6 py-3 text-[11px]">{f.boton}</span>
                </span>
              </span>
            </span>
            <span className="block bg-crema px-5 pb-2 pt-6 text-center md:hidden">
              <span className="block text-[11px] uppercase tracking-amplio text-marron">{f.previa}</span>
              <span className="mt-2 block text-[1.7rem] font-light uppercase leading-[1.05] tracking-[0.1em]">{f.titulo}</span>
              <span className="mt-2 block text-[15px] text-tinta/75">{f.texto}</span>
              <span className="btn-primario mt-5 inline-flex px-6 py-3 text-[11px]">{f.boton}</span>
            </span>
          </a>
        ))}
      </div>
      {/* Flechitas para pasar de foto (en vez de puntitos), sobre la foto grande. */}
      {fotos.length > 1 &&
        ([
          [-1, "Foto anterior", "left-3 md:left-6", "M15 5l-7 7 7 7"],
          [1, "Foto siguiente", "right-3 md:right-6", "M9 5l7 7-7 7"],
        ] as const).map(([d, label, lado, trazo]) => (
          <button
            key={d}
            type="button"
            aria-label={label}
            onClick={() => paso(d)}
            className={`absolute top-[37.5vw] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-crema/90 text-tinta shadow-md transition-[background-color,transform] duration-300 hover:bg-crema active:scale-95 md:top-[19vw] md:h-12 md:w-12 ${lado}`}
          >
            <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={trazo} />
            </svg>
          </button>
        ))}
    </section>
  );
}
