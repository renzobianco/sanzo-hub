"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

/**
 * Logo de la marca. En toda la web va el de Sanzo general ("sanzo" solo, Santi 2026-12-22) en Pets el suyo
 * (con el perro y el gato en la o) y en Grabados y 3D el general con su apellido abajo (propuesta, falta el OK de Santi). Son imágenes: nunca se dibuja. Sin imagen, el texto "sanzo" en Jost.
 */
export function Logo({ hayLogo, className = "" }: { hayLogo: boolean; className?: string }) {
  const ruta = usePathname();
  const esPets = ruta === "/mascotas" || ruta === "/promos";
  const apellido = ({ "/grabados": "Grabados", "/3d": "3D" } as Record<string, string>)[ruta];
  if (hayLogo) {
    return esPets ? (
      <Image src="/logo-sanzo.png" alt="sanzo pets" width={929} height={230} priority className={`h-7 w-auto md:h-8 ${className}`} />
    ) : apellido ? (
      <span className={`flex flex-col items-center ${className}`}>
        <Image src="/logo-sanzo-general.png" alt="sanzo" width={1549} height={361} priority className="h-[22px] w-auto md:h-[25px]" />
        <span className="-mr-[0.34em] mt-1 text-[9px] uppercase leading-none tracking-[0.34em] md:text-[10px]">{apellido}</span>
      </span>
    ) : (
      <Image src="/logo-sanzo-general.png" alt="sanzo" width={1549} height={361} priority className={`h-[26px] w-auto md:h-[30px] ${className}`} />
    );
  }
  return <span className={`text-[26px] font-light lowercase leading-none tracking-[0.12em] ${className}`}>sanzo</span>;
}
