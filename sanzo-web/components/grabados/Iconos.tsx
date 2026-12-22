import type { IconoId } from "@/data/grabados";

/** Dibujos simples para grabar, en un cuadro de 24×24. */
export function IconoGrabado({ id, ...props }: { id: IconoId } & React.SVGProps<SVGSVGElement>) {
  if (id === "ninguno") return null;
  const trazos: Record<Exclude<IconoId, "ninguno">, React.ReactNode> = {
    huella: (
      <>
        <ellipse cx="12" cy="16" rx="5" ry="4.2" />
        <ellipse cx="6" cy="10" rx="2" ry="2.6" />
        <ellipse cx="10" cy="6.5" rx="2" ry="2.6" />
        <ellipse cx="14" cy="6.5" rx="2" ry="2.6" />
        <ellipse cx="18" cy="10" rx="2" ry="2.6" />
      </>
    ),
    corazon: <path d="M12 21C5 15.5 2.5 12.3 2.5 8.7 2.5 5.9 4.6 4 7.1 4c1.9 0 3.6 1 4.9 2.8C13.3 5 15 4 16.9 4c2.5 0 4.6 1.9 4.6 4.7 0 3.6-2.5 6.8-9.5 12.3z" />,
    estrella: <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" />,
    hueso: (
      <path d="M7.2 8.2a2.7 2.7 0 1 0-2.4 4.1 2.7 2.7 0 1 0 2.4 4.1l9.6-.1a2.7 2.7 0 1 0 2.4-4.1 2.7 2.7 0 1 0-2.4-4.1z" transform="rotate(-30 12 12)" />
    ),
    hoja: <path d="M20 4C10 4 4 9 4 16c0 1.4.3 2.6.8 3.6C6 13 10 10 15 8c-4 3-7.5 6.5-9 12 1 .3 2 .4 3 .4 7 0 11-6 11-16.4z" />,
  };
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}>
      {trazos[id]}
    </svg>
  );
}
