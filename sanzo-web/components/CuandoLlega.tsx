"use client";

import { useEffect, useState } from "react";
import { cotizacion, llegada } from "@/data/envios";
import { cuandoLlega, textoDia } from "@/lib/llegada";

/** "Comprando hoy, te llega entre el … y el …". Se calcula en el navegador: las páginas son estáticas y la fecha quedaría vieja. */
export function CuandoLlega({ className = "" }: { className?: string }) {
  const [fechas, setFechas] = useState<{ desde: Date; hasta: Date } | null>(null);
  useEffect(() => setFechas(cuandoLlega()), []);
  if (!llegada.activa) return null;
  return (
    <p className={`flex min-h-[3.75rem] items-center gap-3 rounded-[0.8rem] border border-marron/35 px-4 py-3 text-[14px] leading-snug text-tinta/80 ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-marron">
        <path d="M2.5 6.5h11v10h-11zM13.5 10h4l4 3.5v3h-8z" />
        <circle cx="7" cy="17.5" r="1.8" />
        <circle cx="17" cy="17.5" r="1.8" />
      </svg>
      {fechas ? (
        <span>
          {llegada.texto} <span className="font-medium text-tinta">entre el {textoDia(fechas.desde)} y el {textoDia(fechas.hasta)}</span>.
        </span>
      ) : (
        <span>El Correo tarda {cotizacion.plazo}.</span>
      )}
    </p>
  );
}
