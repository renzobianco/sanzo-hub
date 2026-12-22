"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { marcaDe } from "@/data/inicio";

/**
 * Logo de la marca: el de Sanzo general ("sanzo" solo, Santi 2026-12-22) y, adentro de cada marca, el suyo, con su dibujo en la o:
 * Pets (perro y gato), Grabados (buril) y 3D (persona y perro). Siempre imágenes. Sin imagen, el texto "sanzo" en Jost.
 */
export function Logo({ hayLogo, className = "" }: { hayLogo: boolean; className?: string }) {
  const marca = marcaDe(usePathname());
  if (!hayLogo) return <span className={`text-[26px] font-light lowercase leading-none tracking-[0.12em] ${className}`}>sanzo</span>;
  return marca ? (
    <Image src={marca.logo.src} alt={`sanzo ${marca.nombre}`} width={marca.logo.ancho} height={marca.logo.alto} priority className={`h-8 w-auto md:h-9 ${className}`} />
  ) : (
    <Image src="/logo-sanzo-general.png" alt="sanzo" width={1549} height={361} priority className={`h-[26px] w-auto md:h-[30px] ${className}`} />
  );
}
