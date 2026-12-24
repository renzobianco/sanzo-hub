"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { PaseoPlaza } from "./PaseoPlaza";

/** `src` = la ilustración entera (la que queda si no hay movimiento); `viva` = sin el que pasea, que va aparte. */
const FOTOS = {
  compu: { src: "/inicio/plaza.webp", viva: "/inicio/plaza-sola.webp", ancho: 2400, alto: 655, recorte: { dx: 0, escala: 1, dy: 0 } },
  celu: { src: "/inicio/plaza-celu.webp", viva: "/inicio/plaza-celu.webp", ancho: 1400, alto: 607, recorte: { dx: 609, escala: 0.927, dy: 2 } },
};
/** Las hojas que caen: dónde arrancan, cuánto tardan y cuándo salen. */
const HOJAS = [
  { x: 8, dura: 11, espera: 2.5, tam: 3.2 },
  { x: 22, dura: 14, espera: 8, tam: 2.4 },
  { x: 47, dura: 13, espera: 5, tam: 2.7 },
  { x: 70, dura: 12, espera: 10.5, tam: 2.3 },
  { x: 90, dura: 10, espera: 3.6, tam: 3 },
];

/** La plaza del cierre: se dibuja al llegar y después se mueve (lib/plazaViva.ts). Si el navegador no puede o pide menos movimiento, queda la ilustración quieta. */
export function PlazaViva({ alt }: { alt: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [viva, setViva] = useState(false);
  const [aLaVista, setALaVista] = useState(false);

  useEffect(() => {
    const c = caja.current;
    if (!c || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let plaza: Awaited<ReturnType<typeof import("@/lib/plazaViva")["moverPlaza"]>> | undefined;
    let sevive = true;
    let visible = false;
    // Se prepara un poco antes de llegar; el dibujo arranca recién cuando se ve.
    const preparar = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        preparar.disconnect();
        const f = window.matchMedia("(min-width: 768px)").matches ? FOTOS.compu : FOTOS.celu;
        const foto = document.createElement("img");
        foto.src = f.viva;
        Promise.all([import("@/lib/plazaViva"), foto.decode()])
          .then(([{ moverPlaza }]) => {
            if (!sevive || !lienzo.current) return;
            plaza = moverPlaza(lienzo.current, foto, f.recorte);
            if (!plaza) return;
            setViva(true);
            if (visible) plaza.seguir();
          })
          .catch(() => {});
      },
      { rootMargin: "900px 0px" },
    );
    const mirar = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        setALaVista(visible);
        if (visible) plaza?.seguir();
        else plaza?.parar();
      },
      { threshold: 0.3 },
    );
    preparar.observe(c);
    mirar.observe(c);
    return () => {
      sevive = false;
      preparar.disconnect();
      mirar.disconnect();
      plaza?.destruir();
    };
  }, []);

  return (
    <div ref={caja} className="relative mt-4 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_5%,#000_95%,transparent)] md:mt-2">
      <Image src={FOTOS.celu.src} alt={alt} width={FOTOS.celu.ancho} height={FOTOS.celu.alto} sizes="100vw" className="h-auto w-full md:hidden" />
      <Image src={FOTOS.compu.src} alt={alt} width={FOTOS.compu.ancho} height={FOTOS.compu.alto} sizes="72rem" className="hidden h-auto w-full md:block" />
      <canvas ref={lienzo} aria-hidden="true" className={`absolute inset-0 h-full w-full ${viva ? "" : "invisible"}`} />
      {viva && <PaseoPlaza anda={aLaVista} />}
      {viva && (
        <div aria-hidden="true" className={`plaza-hojas absolute inset-0 ${aLaVista ? "" : "plaza-quieta"}`}>
          {HOJAS.map((h) => (
            <span key={h.x} style={{ left: `${h.x}%`, width: `max(${h.tam}%, 16px)`, animationDuration: `${h.dura}s`, animationDelay: `${h.espera}s` }} />
          ))}
        </div>
      )}
    </div>
  );
}
