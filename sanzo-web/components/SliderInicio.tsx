"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { slider } from "@/data/inicio";

/**
 * Fotos corredizas del principio del inicio (como miradaselementales.com): pasan solas de costado,
 * se deslizan con el dedo y tienen puntitos abajo. Si alguien la toca, deja de pasar sola un rato.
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
            className="block w-full shrink-0 snap-start snap-always bg-lino md:grid md:grid-cols-2 md:items-center"
          >
            {/* La foto siempre entera, sin recortar ni taparla con texto (Renzo, 2026-12-21). En la compu va a la derecha. */}
            <span className="relative mx-auto block aspect-[4/5] w-full md:order-2 md:h-[min(70vh,640px)] md:w-auto">
              <Image src={f.foto} alt="" fill priority={i === 0} sizes="(min-width: 768px) 32rem, 100vw" className="object-contain" />
            </span>
            <span className="block px-5 pb-14 pt-7 md:order-1 md:px-16 md:pb-0 md:pt-0 lg:px-24">
              <span className="block text-[11px] uppercase tracking-amplio text-marron">{f.previa}</span>
              <span className="mt-3 block text-[1.9rem] font-light uppercase leading-[1.05] tracking-[0.1em] md:text-5xl">{f.titulo}</span>
              <span className="mt-3 block text-[15px] text-tinta/75 md:text-base">{f.texto}</span>
              <span className="btn-primario mt-6 inline-flex px-6 py-3 text-[11px]">{f.boton}</span>
            </span>
          </a>
        ))}
      </div>
      {fotos.length > 1 && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2 md:bottom-6 md:right-1/2">
          {fotos.map((f, i) => (
            <button
              key={f.foto}
              type="button"
              aria-label={`Ver ${f.previa}`}
              aria-current={i === activa}
              onClick={() => {
                tocar();
                ir(i);
              }}
              className="flex h-6 items-center px-1"
            >
              <span className={`block h-1.5 rounded-full bg-tinta transition-all duration-500 ease-suave ${i === activa ? "w-6" : "w-1.5 opacity-60"}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
