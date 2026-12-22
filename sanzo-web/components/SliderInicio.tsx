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
              La foto llena su lugar, sin costados desenfocados (Santi, 2026-12-22). Las nuestras son verticales o cuadradas: en la
              compu van a la derecha, ocupando la mitad, y el texto a la izquierda; en el celu, la foto arriba y el texto debajo.
            */}
            <span className="flex h-full flex-col md:aspect-[21/9] md:max-h-[640px] md:w-full md:flex-row-reverse">
              <span className="relative block aspect-square w-full overflow-hidden bg-lino md:aspect-auto md:h-full md:w-1/2">
                <Image src={f.foto} alt="" fill priority={i === 0} sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" style={{ objectPosition: f.encuadre }} />
              </span>
              <span className="flex flex-1 flex-col items-center justify-center bg-crema px-5 pb-2 pt-6 text-center md:items-start md:bg-lino md:py-8 md:pl-24 md:pr-10 md:text-left lg:pl-32">
                <span className="block text-[11px] uppercase tracking-amplio text-marron">{f.previa}</span>
                <span className="mt-2 block text-[1.7rem] font-light uppercase leading-[1.05] tracking-[0.1em] md:mt-4 md:text-4xl lg:text-5xl">{f.titulo}</span>
                <span className="mt-2 block max-w-md text-[15px] text-tinta/75 md:mt-4 md:text-base">{f.texto}</span>
                <span className="btn-primario mt-5 inline-flex px-6 py-3 text-[11px] md:mt-8 md:px-8 md:py-4">{f.boton}</span>
              </span>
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
            className={`absolute top-[50vw] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-crema/90 text-tinta shadow-md transition-[background-color,transform] duration-300 hover:bg-crema active:scale-95 md:top-1/2 md:h-12 md:w-12 ${lado}`}
          >
            <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={trazo} />
            </svg>
          </button>
        ))}
    </section>
  );
}
