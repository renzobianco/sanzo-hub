"use client";

import { useEffect, useState } from "react";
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
    <div role="timer" aria-label={`${c.titulo}. ${c.aviso}`} className={`text-tinta ${className}`}>
      <p className="text-[10px] uppercase tracking-amplio text-tinta/60">{c.titulo}</p>
      <p aria-hidden="true" className="mt-1.5 flex items-baseline gap-3 font-light tabular-nums md:gap-4">
        {UNIDADES.map((u, i) => (
          <span key={u.id} className="flex items-baseline gap-0.5">
            <span className="text-[1.6rem] leading-none md:text-[1.9rem]">{numeros ? String(numeros[i]).padStart(2, "0") : "--"}</span>
            <span className="text-[11px] text-tinta/55">{u.id}</span>
          </span>
        ))}
      </p>
      <p className="mt-2 text-[12px] leading-snug text-tinta/70">{c.aviso}</p>
    </div>
  );
}
