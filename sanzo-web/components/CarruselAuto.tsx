"use client";

import { useEffect, useRef } from "react";

/**
 * Lista deslizable que avanza sola de a una tarjeta (y vuelve al principio al llegar al final).
 * Se frena mientras la tocan o pasan el mouse, y retoma a los pocos segundos.
 * Con "reducir movimiento" activado no se mueve sola.
 */
export function CarruselAuto({ children, className = "", cada = 3500 }: { children: React.ReactNode; className?: string; cada?: number }) {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const ul = ref.current;
    if (!ul || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let quietoHasta = 0;
    const frenar = () => (quietoHasta = Date.now() + 6000);
    const avanzar = () => {
      if (Date.now() < quietoHasta || document.hidden) return;
      const sobra = ul.scrollWidth - ul.clientWidth;
      if (sobra < 4) return; // entran todas: no hace falta moverlo
      const primera = ul.firstElementChild as HTMLElement | null;
      const paso = primera ? primera.offsetWidth + parseFloat(getComputedStyle(ul).columnGap || "0") : ul.clientWidth;
      const fin = ul.scrollLeft >= sobra - 4;
      ul.scrollTo({ left: fin ? 0 : ul.scrollLeft + paso, behavior: "smooth" });
    };
    const id = window.setInterval(avanzar, cada);
    const eventos = ["pointerdown", "touchstart", "wheel", "mouseenter"] as const;
    eventos.forEach((e) => ul.addEventListener(e, frenar, { passive: true }));
    return () => {
      window.clearInterval(id);
      eventos.forEach((e) => ul.removeEventListener(e, frenar));
    };
  }, [cada]);

  return (
    <ul ref={ref} className={className}>
      {children}
    </ul>
  );
}
