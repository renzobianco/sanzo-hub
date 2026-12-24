"use client";

import { useEffect, useRef, useState } from "react";
import { Estrellas, LogoGoogle } from "./Estrellas";

/** `estrellas` solo en las de Google; las de WhatsApp dicen "por WhatsApp". */
export type Opinion = { nombre: string; texto: string; foto?: string; estrellas?: number };

/**
 * Una opinión por vez, en grande y sin cajas, con la cara de quien la escribió (Santi, 2026-12-24: la grilla de tarjetas no gustó).
 * Pasa sola mientras se ve; al tocar una cara o deslizar con el dedo queda en la elegida. Con "reducir movimiento" no pasa sola.
 */
export function OpinionesGrandes({ lista }: { lista: Opinion[] }) {
  const [i, setI] = useState(0);
  const [quieta, setQuieta] = useState(false);
  const caja = useRef<HTMLDivElement>(null);
  const toque = useRef<{ x: number; y: number } | null>(null);
  const actual = lista[i];

  const ir = (n: number) => {
    setQuieta(true);
    setI((n + lista.length) % lista.length);
  };

  useEffect(() => {
    const el = caja.current;
    if (!el || quieta || lista.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let t: ReturnType<typeof setInterval> | undefined;
    const ver = new IntersectionObserver(
      ([e]) => {
        clearInterval(t);
        if (e.isIntersecting) t = setInterval(() => setI((n) => (n + 1) % lista.length), 5500);
      },
      { threshold: 0.5 },
    );
    ver.observe(el);
    return () => {
      clearInterval(t);
      ver.disconnect();
    };
  }, [quieta, lista.length]);

  return (
    <div
      ref={caja}
      className="mx-auto max-w-3xl touch-pan-y text-center"
      onTouchStart={(e) => (toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      onTouchEnd={(e) => {
        const de = toque.current;
        toque.current = null;
        if (!de) return;
        const x = e.changedTouches[0].clientX - de.x;
        if (Math.abs(x) > 45 && Math.abs(x) > 1.5 * Math.abs(e.changedTouches[0].clientY - de.y)) ir(i + (x < 0 ? 1 : -1));
      }}
    >
      {/* Todas en el mismo lugar: el alto es el de la más larga y nada salta al cambiar. */}
      <ul className="grid items-center">
        {lista.map((o, n) => (
          <li
            key={o.nombre + o.texto}
            aria-hidden={n !== i}
            className={`col-start-1 row-start-1 text-balance font-light leading-snug transition-[opacity,transform,visibility] duration-500 motion-reduce:transition-none ${o.texto.length > 100 ? "text-[21px] md:text-[28px]" : "text-[26px] md:text-[36px]"} ${n === i ? "" : "invisible translate-y-2 opacity-0"}`}
          >
            “{o.texto}”
          </li>
        ))}
      </ul>

      {lista.length > 1 && (
        <div className="mt-7 flex flex-wrap justify-center md:mt-9">
          {lista.map((o, n) => (
            <button key={o.nombre + o.texto} type="button" aria-label={`Opinión de ${o.nombre}`} aria-pressed={n === i} onClick={() => ir(n)} className="flex h-14 w-[min(3.5rem,16.6%)] items-center justify-center">
              <span className={`rounded-full border p-[3px] transition duration-300 ${n === i ? "border-marron" : "scale-[0.8] border-transparent opacity-55"}`}>
                <Cara nombre={o.nombre} foto={o.foto} />
              </span>
            </button>
          ))}
        </div>
      )}

      <p className="mt-3 text-[15px]">{actual.nombre}</p>
      <span className="mt-1.5 flex h-5 items-center justify-center gap-2 text-[13px] text-tinta/65">
        {actual.estrellas ? (
          <>
            <Estrellas valor={actual.estrellas} tamano={14} />
            <LogoGoogle className="h-4 w-4" />
          </>
        ) : (
          "por WhatsApp"
        )}
      </span>
    </div>
  );
}

/** La foto de su perfil de Google. Si no hay, no carga o es la letra de color que pone Google ("/a/" en la dirección), la inicial con nuestros colores. */
function Cara({ nombre, foto }: { nombre: string; foto?: string }) {
  const [falla, setFalla] = useState(false);
  return (
    <span aria-hidden="true" className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-topo text-[16px] uppercase text-crema">
      {nombre.trim().charAt(0) || "·"}
      {foto && !foto.includes("/a/") && !falla && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" width={40} height={40} loading="lazy" referrerPolicy="no-referrer" ref={(e) => void (e?.complete && !e.naturalWidth && setFalla(true))} onError={() => setFalla(true)} className="absolute inset-0 h-full w-full object-cover" />
      )}
    </span>
  );
}
