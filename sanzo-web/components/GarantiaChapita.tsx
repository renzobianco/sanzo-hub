import { efectivo, ofertaChapita } from "@/data/products";
import { retiro } from "@/data/envios";
import { IconoEscudo } from "./Iconos";

/** Garantía de la chapita (6 meses): recuadro fino marrón, como el 3x2 y el "Ahorrás" de los combos. */
export function GarantiaChapita({ className = "" }: { className?: string }) {
  const g = ofertaChapita.garantia;
  if (!g) return null;
  return (
    <p className={`flex items-center gap-3 rounded-lg border border-marron/40 px-3.5 py-2.5 text-marron ${className}`}>
      <IconoEscudo width={24} height={24} className="shrink-0" />
      <span className="text-[12px] leading-snug">
        <span className="block text-[14px] font-normal tracking-wide">{g.titulo}</span>
        {g.texto}
      </span>
    </p>
  );
}

/** Chapita en efectivo (Santino, 2026-12-06): mismo recuadro que la garantía. Solo si el efectivo está activo. */
export function EfectivoChapita({ className = "" }: { className?: string }) {
  if (!retiro.activo || !efectivo.activo || !efectivo.chapita) return null;
  return (
    <p className={`flex items-center gap-3 rounded-lg border border-marron/40 px-3.5 py-2.5 text-marron ${className}`}>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className="shrink-0">
        <rect x="2.5" y="6.5" width="19" height="11" rx="1.5" />
        <circle cx="12" cy="12" r="2.6" />
        <path d="M6 9.5v5M18 9.5v5" />
      </svg>
      <span className="text-[12px] leading-snug">
        <span className="block text-[14px] font-normal tracking-wide">{efectivo.chapita.titulo}</span>
        {efectivo.chapita.texto}
      </span>
    </p>
  );
}
