"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { sitio } from "@/data/products";

const UNIDADES = [
  { id: "d", ms: 86_400_000 },
  { id: "h", ms: 3_600_000 },
  { id: "m", ms: 60_000 },
  { id: "s", ms: 1000 },
] as const;

/** Lo que falta, partido en días, horas, minutos y segundos. */
function partes(resta: number) {
  let r = Math.max(0, resta);
  return UNIDADES.map((u) => {
    const n = Math.floor(r / u.ms);
    r -= n * u.ms;
    return n;
  });
}

/**
 * Cuenta regresiva de la portada, debajo de las estrellas y minimalista (Santino, 2026-12-14):
 * "Últimos días", los números finitos y el aviso de que el 24 a las 00 h dejamos de tomar pedidos.
 * Se calcula en el navegador (la página es estática) y desaparece cuando llega `hasta`.
 * Antes de calcular deja guiones para que la página no salte.
 */
export function CuentaRegresiva({ className = "" }: { className?: string }) {
  const c = sitio.cuentaRegresiva;
  const fin = new Date(c.hasta).getTime();
  const [ahora, setAhora] = useState<number | null>(null);

  useEffect(() => {
    setAhora(Date.now());
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!c.activa || (ahora !== null && ahora >= fin)) return null;
  const numeros = ahora === null ? null : partes(fin - ahora);

  return (
    <div role="timer" aria-label={`${c.titulo} a las 00 h. ${c.aviso}`} className={`text-tinta ${className}`}>
      <p className="text-[10px] uppercase tracking-[0.22em] text-tinta/65">{c.titulo}</p>
      <div aria-hidden="true" className="mt-2 flex items-end gap-2.5 md:gap-3.5">
        {UNIDADES.map((u, i) => {
          const dos = numeros ? String(numeros[i]).padStart(2, "0") : "--";
          return (
            <span key={u.id} className="flex items-end gap-[3px]">
              <Paleta c={dos[0]} />
              <Paleta c={dos[1]} />
              <span className="ml-0.5 text-[11px] leading-none text-tinta/55">{u.id}</span>
            </span>
          );
        })}
      </div>
      {c.aviso && <p className="mt-2 text-[12px] leading-snug text-tinta/70">{c.aviso}</p>}
    </div>
  );
}

/**
 * Una letra del cartel: cuando cambia, la mitad de arriba (vieja) cae y la de abajo (nueva) termina de bajar,
 * como los carteles de aeropuerto. Atrás quedan fijas la mitad de arriba nueva y la de abajo vieja.
 */
function Paleta({ c }: { c: string }) {
  const [par, setPar] = useState({ actual: c, previo: c, giro: 0 });
  const primera = useRef(true);
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      setPar({ actual: c, previo: c, giro: 0 });
      return;
    }
    setPar((p) => (p.actual === c ? p : { actual: c, previo: p.actual, giro: p.giro + 1 }));
  }, [c]);
  const { actual, previo, giro } = par;
  return (
    <span className="relative inline-block h-[2.3rem] w-[1.45rem] text-[1.45rem] font-light tabular-nums text-tinta [perspective:220px] md:h-[2.6rem] md:w-[1.65rem] md:text-[1.65rem]">
      <Mitad c={actual} />
      <Mitad c={giro ? previo : actual} abajo />
      {giro > 0 && (
        <>
          <Mitad key={`a${giro}`} c={previo} className="paleta-arriba" />
          <Mitad key={`b${giro}`} c={actual} abajo className="paleta-abajo" />
        </>
      )}
      {/* Rayita del medio, donde se parte el cartel. */}
      <span className="absolute inset-x-0 top-1/2 z-10 h-px -translate-y-1/2 bg-tinta/30" />
    </span>
  );
}

function Mitad({ c, abajo = false, className = "" }: { c: string; abajo?: boolean; className?: string }) {
  const estilo: CSSProperties = { transformOrigin: abajo ? "top" : "bottom", backfaceVisibility: "hidden" };
  return (
    <span
      style={estilo}
      className={`absolute inset-x-0 h-1/2 overflow-hidden border border-tinta/30 bg-lino ${abajo ? "bottom-0 rounded-b-[5px] border-t-0" : "top-0 rounded-t-[5px] border-b-0"} ${className}`}
    >
      <span className={`absolute inset-x-0 flex h-[200%] items-center justify-center leading-none ${abajo ? "bottom-0" : "top-0"}`}>{c}</span>
    </span>
  );
}
