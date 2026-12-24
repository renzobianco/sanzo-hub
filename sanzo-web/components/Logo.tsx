"use client";

/* eslint-disable @next/next/no-img-element -- son chicas y se superponen: el optimizador no suma nada */
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { marcaDe, marcas } from "@/data/inicio";

/**
 * Logo de la marca: "sanz" queda quieto y la o es la que cambia. Sanzo general lleva la o sola y cada marca, su dibujo:
 * Pets (perro y gato), Grabados (buril) y 3D (persona y perro). Son los logos reales, separados en dos imágenes (public/logo/).
 * Al pasar de una marca a otra, la o gira y se transforma. La entrada (components/Carga.tsx) usa las mismas imágenes.
 */
export function Logo({ className = "" }: { className?: string }) {
  const marca = marcaDe(usePathname());
  const o = marca?.o ?? "/logo/o.webp";
  // Se decide mientras se dibuja, no después: si no, se veía un instante la o nueva quieta y recién ahí arrancaba la animación.
  const [{ actual, sale }, setO] = useState<{ actual: string; sale: string | null }>({ actual: o, sale: null });
  if (actual !== o) setO({ actual: o, sale: actual });
  useEffect(() => {
    if (!sale) return;
    const t = setTimeout(() => setO((x) => ({ ...x, sale: null })), 1100);
    return () => clearTimeout(t);
  }, [sale, o]);
  // Para saber cuál estaba si la próxima página se carga entera (lib/carga.ts).
  useEffect(() => {
    try {
      sessionStorage.setItem("sanzo-o", o);
    } catch {}
  }, [o]);
  // Las otras o quedan bajadas: si no, la primera vez aparecía vacía.
  useEffect(() => {
    for (const src of ["/logo/o.webp", ...marcas.map((m) => m.o)]) new window.Image().src = src;
  }, []);

  return (
    <span data-logo="" role="img" aria-label={marca ? `sanzo ${marca.nombre}` : "sanzo"} className={`relative block aspect-[1160/288] h-8 md:h-9 ${className}`}>
      <img src="/logo/sanz.webp" alt="" className="absolute inset-0 h-full w-full" />
      {sale && <img key={`sale-${sale}`} src={sale} alt="" className="logo-o logo-o-sale absolute inset-0 h-full w-full" />}
      <img key={o} data-o="" src={o} alt="" className={`logo-o absolute inset-0 h-full w-full ${sale ? "logo-o-entra" : ""}`} />
    </span>
  );
}
