"use client";

import Image from "next/image";
import Link from "next/link";
import { estudioGrabados, piezasGrabables } from "@/data/grabados";
import { formatearPrecio } from "@/lib/formato";
import type { SugerenciaCombo } from "@/lib/grabado";
import { useCarrito } from "./CarritoProvider";

const t = estudioGrabados.combos;

/** Falta una sola pieza para un combo de Grabados: la recomienda con lo que sale sumándola (Santi, 2026-12-24). */
export function SugerenciaComboGrabado({ sugerencia: s }: { sugerencia: SugerenciaCombo }) {
  const { cerrar } = useCarrito();
  const pieza = piezasGrabables.find((p) => p.id === s.falta)!;
  return (
    <div className="mt-4 animate-entrada rounded-[0.8rem] bg-lino p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] uppercase tracking-[0.14em]">
          {t.sugerencia} {s.combo}
        </p>
        <p className="shrink-0 text-[13px] text-marron">
          {t.ahorras} {formatearPrecio(s.precio - s.paga)}
        </p>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[0.7rem]">
          <Image src={pieza.foto} alt="" fill sizes="72px" className="object-cover" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px]">{pieza.nombre} con grabado</p>
          <p className="text-[15px]">
            {s.desde && <span className="text-tinta/70">{t.desde} </span>}
            <s className="mr-2 text-[13px] text-tinta/60">{formatearPrecio(s.precio)}</s>
            {formatearPrecio(s.paga)}
          </p>
        </div>
      </div>
      <Link href={`/grabados?pieza=${pieza.id}#armar`} onClick={cerrar} className="btn-primario mt-3 min-h-[48px] w-full px-3 text-[13px]">
        {t.sumar} {pieza.nombre.toLowerCase()}
      </Link>
    </div>
  );
}
