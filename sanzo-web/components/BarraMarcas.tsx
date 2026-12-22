"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { marcaDe, marcas } from "@/data/inicio";

/** Arriba de todo, menos en el inicio: el logo madre vuelve a Sanzo y al lado se pasa de una marca a otra (Santi, 2026-12-22). */
export function BarraMarcas() {
  const ruta = usePathname();
  if (ruta === "/") return null;
  const actual = marcaDe(ruta);
  return (
    <nav aria-label="Sanzo" className="bg-lino">
      <div className="mx-auto flex h-11 max-w-7xl items-center justify-between px-4 md:px-8">
        <Link href="/" aria-label="Volver al inicio de sanzo" className="-ml-2 flex h-11 items-center gap-2 px-2">
          <svg aria-hidden="true" viewBox="0 0 8 14" className="h-3 w-2 fill-none stroke-current stroke-[1.4]">
            <path d="M7 1 1 7l6 6" />
          </svg>
          <Image src="/logo-sanzo-general.png" alt="sanzo" width={1549} height={361} className="h-[15px] w-auto" />
        </Link>
        <ul className="-mr-2.5 flex">
          {marcas.filter((m) => !m.cerrada).map((m) => (
            <li key={m.href}>
              <Link href={m.href} aria-current={m === actual ? "true" : undefined} className="flex h-11 items-center px-2.5 text-[14px] text-tinta/70 transition-colors hover:text-tinta aria-[current]:text-tinta aria-[current]:underline aria-[current]:decoration-marron aria-[current]:underline-offset-[6px] md:px-4">
                {m.nombre}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
