"use client";

import { useEffect, useState } from "react";

/** true mientras el footer está en pantalla (lo flotante se esconde para no tapar los legales). */
export function useFooterVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(footer);
    return () => io.disconnect();
  }, []);
  return visible;
}

/**
 * true mientras algún botón de compra (marcado con `data-no-tapar`) queda debajo del botón flotante de
 * WhatsApp (abajo a la derecha). En el celu tapaba el borde de "Agregar" y "Personalizar" en las tarjetas
 * de combos (Santi, 5 dic 2026): mientras pase eso, el flotante se esconde.
 */
export function useTapaCompra() {
  const [tapa, setTapa] = useState(false);
  useEffect(() => {
    let cuadro = 0;
    let volver = 0;
    const revisar = () => {
      cuadro = 0;
      const ancho = window.innerWidth;
      const alto = window.innerHeight;
      const pc = ancho >= 768;
      // Zona del botón (con un margen): 56px + bottom-5/right-4 en el celu, bottom-8/right-8 en la compu.
      const zona = pc
        ? { izq: ancho - 32 - 56 - 12, arriba: alto - 32 - 56 - 12 }
        : { izq: ancho - 16 - 56 - 12, arriba: alto - 20 - 56 - 12 };
      const hay = [...document.querySelectorAll<HTMLElement>("[data-no-tapar]")].some((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > zona.izq && r.left < ancho && r.bottom > zona.arriba && r.top < alto;
      });
      // Esconderse es al toque; volver a aparecer espera un poco, así no titila al pasar la grilla de productos.
      window.clearTimeout(volver);
      if (hay) setTapa(true);
      else volver = window.setTimeout(() => setTapa(false), 900);
    };
    const pedir = () => {
      if (!cuadro) cuadro = requestAnimationFrame(revisar);
    };
    revisar();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    // El carrusel de combos se desliza de costado: también cuenta.
    document.addEventListener("scroll", pedir, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(cuadro);
      window.clearTimeout(volver);
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      document.removeEventListener("scroll", pedir, { capture: true });
    };
  }, []);
  return tapa;
}
