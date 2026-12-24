"use client";

import Image from "next/image";
import { Fragment, useEffect, useRef, useState } from "react";
import { grabados } from "@/data/inicio";
import { ofertaChapita } from "@/data/products";
import { familia } from "@/lib/fuentes";

const tramo = (p: number, desde: number, hasta: number) => Math.min(1, Math.max(0, (p - desde) / (hasta - desde)));

/** El número del paso, en un círculo que se llena al llegar. */
function Numero({ n, hecho }: { n: number; hecho: boolean }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-[16px] leading-none transition-colors duration-500 lg:h-12 lg:w-12 lg:text-[20px] ${
        hecho ? "border-tinta bg-tinta text-crema" : "border-tinta/40 text-tinta/70"
      }`}
    >
      {n}
    </span>
  );
}

/**
 * "Cómo sigue", contado al bajar con una sola chapita: se escribe el nombre, cambia de letra y el láser lo graba
 * (como daylightcomputer.com, pero en un solo lugar para que no canse; Santi, 2026-12-23).
 * Con "menos movimiento" se ve la chapita ya grabada y los tres pasos juntos.
 */
export function GrabadoEnVivo() {
  const { titulo, ejemplo, pasos } = grabados.como;
  const seccion = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  const [quieta, setQuieta] = useState(false);

  useEffect(() => {
    const menos = window.matchMedia("(prefers-reduced-motion: reduce)");
    const medir = () => {
      const s = seccion.current;
      if (!s) return;
      setQuieta(menos.matches);
      const r = s.getBoundingClientRect();
      // Redondeado: no vuelve a dibujar si no cambió nada que se vea.
      setP(Math.round(tramo(-r.top, 0, r.height - window.innerHeight) * 250) / 250);
    };
    let cuadro = 0;
    const alBajar = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", alBajar, { passive: true });
    window.addEventListener("resize", alBajar);
    menos.addEventListener("change", medir);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener("scroll", alBajar);
      window.removeEventListener("resize", alBajar);
      menos.removeEventListener("change", medir);
    };
  }, []);

  const t = ofertaChapita.tipos[0];
  const z = t.zonaRecorte;
  const paso = quieta ? -1 : p < 0.34 ? 0 : p < 0.64 ? 1 : 2;
  const letras = quieta ? ejemplo.length : Math.round(tramo(p, 0.04, 0.26) * ejemplo.length);
  const cursiva = quieta || p >= 0.46;
  const laser = quieta ? 1 : tramo(p, 0.66, 0.92);
  const fuente = familia(cursiva ? "greatvibes" : "jost");
  const nombre = (color: string, recorte?: string) => (
    <span
      className="absolute inset-0 flex items-center justify-center whitespace-nowrap leading-none"
      style={{ fontFamily: fuente.familia, fontWeight: fuente.peso, fontSize: cursiva ? "23cqw" : "19cqw", color, clipPath: recorte }}
    >
      {ejemplo.slice(0, letras)}
    </span>
  );

  return (
    <section ref={seccion} aria-labelledby="como-grabados" className={`border-t border-tinta/10 bg-lino ${quieta ? "" : "h-[300svh]"}`}>
      <div className={`flex flex-col items-center justify-center gap-6 overflow-hidden px-4 pt-24 md:px-8 lg:gap-10 ${quieta ? "pb-16" : "sticky top-0 h-[100svh] pb-10"}`}>
        <h2 id="como-grabados" className="titulo-seccion text-center">
          {titulo}
        </h2>
        <div className="flex w-full max-w-6xl flex-col items-center gap-8 lg:grid lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <div
            aria-hidden="true"
            className="relative w-[min(88vw,46svh)] [container-type:inline-size] lg:w-full lg:max-w-[min(34rem,68svh)] lg:justify-self-center"
            style={{ aspectRatio: `${t.recorte.ancho} / ${t.recorte.alto}`, filter: "drop-shadow(0 18px 22px rgb(var(--tinta) / 0.22))", transform: quieta ? undefined : `rotate(${(0.5 - p) * 7}deg)` }}
          >
            <Image src={t.recorte.src} alt="" fill sizes="(min-width: 1024px) 34rem, 88vw" className="object-contain" />
            <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${z.x * 100}%`, top: `${z.y * 100}%`, width: `${z.ancho * 100}%`, height: `${z.alto * 100}%` }}>
              {/* Lo que se va a grabar, apenas marcado, y encima lo que el láser ya grabó. */}
              {nombre("rgb(244 237 227 / 0.75)", `inset(-20% -20% -20% ${laser * 100}%)`)}
              {nombre("rgba(30, 28, 27, 0.9)", `inset(-20% ${(1 - laser) * 100}% -20% -20%)`)}
              {laser > 0 && laser < 1 && (
                <span className="absolute -inset-y-[12%] w-[2px] -translate-x-1/2 bg-crema shadow-[0_0_14px_4px_rgb(var(--crema)/0.9),0_0_34px_12px_rgb(var(--marron)/0.55)]" style={{ left: `${laser * 100}%` }} />
              )}
            </div>
          </div>
          <div data-no-tapar="" className="w-full max-w-md lg:max-w-none">
            {/* En el celu se ve un paso por vez: los números muestran en cuál va. */}
            {!quieta && (
              <div aria-hidden="true" className="mb-4 flex items-center justify-center gap-2 lg:hidden">
                {pasos.map((x, i) => (
                  <Fragment key={x.titulo}>
                    {i > 0 && <span className={`h-px w-8 transition-colors duration-500 ${i <= paso ? "bg-tinta" : "bg-tinta/25"}`} />}
                    <Numero n={i + 1} hecho={i <= paso} />
                  </Fragment>
                ))}
              </div>
            )}
            <ol className={`grid ${quieta ? "gap-6" : "lg:gap-9"}`}>
              {pasos.map((x, i) => (
                <li
                  key={x.titulo}
                  className={`transition-[opacity,transform] duration-500 ease-suave lg:flex lg:gap-6 ${quieta ? "flex gap-4" : "max-lg:[grid-area:1/1] max-lg:text-center"} ${
                    quieta || i === paso ? "opacity-100" : "translate-y-2 opacity-0 lg:translate-y-0 lg:opacity-40"
                  }`}
                >
                  <span aria-hidden="true" className={quieta ? "" : "hidden lg:block"}>
                    <Numero n={i + 1} hecho={quieta || i <= paso} />
                  </span>
                  <div>
                    <h3 className="text-[1.7rem] font-light leading-tight lg:text-4xl">{x.titulo}</h3>
                    <p className="mt-2 text-[16px] leading-relaxed text-tinta/80 lg:text-[17px]">{x.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
