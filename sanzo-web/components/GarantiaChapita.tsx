import { ofertaChapita } from "@/data/products";
import { IconoEscudo } from "./Iconos";

/** Garantía de la chapita (1 año): recuadro fino marrón, como el 3x2 y el "Ahorrás" de los combos. */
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
