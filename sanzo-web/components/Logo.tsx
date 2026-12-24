"use client";

/* eslint-disable @next/next/no-img-element -- son chicas y se superponen: el optimizador no suma nada */
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { marcaDe } from "@/data/inicio";

/**
 * Logo de la marca: "sanz" queda quieto y la o es la que cambia. Sanzo general lleva la o sola y cada marca, su dibujo:
 * Pets (perro y gato), Grabados (buril) y 3D (persona y perro). Son los logos reales, separados en dos imágenes (public/logo/).
 * Al pasar de una marca a otra, la o gira y se transforma. La entrada (components/Carga.tsx) usa las mismas imágenes.
 */
export function Logo({ hayLogo, className = "" }: { hayLogo: boolean; className?: string }) {
  const marca = marcaDe(usePathname());
  const o = marca?.o ?? "/logo/o.webp";
  const previa = useRef(o);
  const [sale, setSale] = useState<string | null>(null);
  useEffect(() => {
    if (previa.current === o) return;
    setSale(previa.current);
    previa.current = o;
    const t = setTimeout(() => setSale(null), 900);
    return () => clearTimeout(t);
  }, [o]);

  if (!hayLogo) return <span className={`text-[26px] font-light lowercase leading-none tracking-[0.12em] ${className}`}>sanzo</span>;
  return (
    <span data-logo="" role="img" aria-label={marca ? `sanzo ${marca.nombre}` : "sanzo"} className={`relative block aspect-[1160/288] h-8 md:h-9 ${className}`}>
      <img src="/logo/sanz.webp" alt="" className="absolute inset-0 h-full w-full" />
      {sale && <img key={`sale-${sale}`} src={sale} alt="" className="logo-o logo-o-sale absolute inset-0 h-full w-full" />}
      <img key={o} src={o} alt="" className={`logo-o absolute inset-0 h-full w-full ${sale ? "logo-o-entra" : ""}`} />
    </span>
  );
}
