"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

/**
 * Logo de la marca. En toda la web va el de Sanzo general ("sanzo" solo, Santi 2026-12-22) y en /mascotas el de Pets
 * (con el perro y el gato en la o). Son imágenes: nunca se dibuja. Sin imagen, el texto "sanzo" en Jost.
 */
export function Logo({ hayLogo, className = "" }: { hayLogo: boolean; className?: string }) {
  const esPets = usePathname() === "/mascotas";
  if (hayLogo) {
    return esPets ? (
      <Image src="/logo-sanzo.png" alt="sanzo pets" width={929} height={230} priority className={`h-7 w-auto md:h-8 ${className}`} />
    ) : (
      <Image src="/logo-sanzo-general.png" alt="sanzo" width={1549} height={361} priority className={`h-[26px] w-auto md:h-[30px] ${className}`} />
    );
  }
  return <span className={`text-[26px] font-light lowercase leading-none tracking-[0.12em] ${className}`}>sanzo</span>;
}
