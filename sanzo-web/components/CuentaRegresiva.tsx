"use client";

import { useEffect, useState } from "react";
import { sitio } from "@/data/products";

const UNIDADES = [
  { id: "dias", texto: "días", ms: 86_400_000 },
  { id: "horas", texto: "horas", ms: 3_600_000 },
  { id: "min", texto: "min", ms: 60_000 },
  { id: "seg", texto: "seg", ms: 1000 },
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
 * Cuenta regresiva arriba de todo en la portada, apenas entrás (Santino, 2026-12-14).
 * Se calcula en el navegador (la página es estática) y desaparece cuando llega `hasta`.
 * Antes de calcular deja el lugar reservado con guiones para que la página no salte.
 */
export function CuentaRegresiva() {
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
    <a
      href={c.link}
      aria-label={`${c.titulo}. ${c.aviso}.`}
      className="-mx-4 block bg-tinta px-4 pb-4 pt-3.5 text-center text-crema md:-mx-8 md:pb-5 md:pt-4"
    >
      <p className="flex items-center justify-center gap-2.5 text-[11px] font-medium uppercase tracking-amplio md:text-[12px]">
        <span aria-hidden="true" className="text-marron">✦</span>
        {c.titulo}
        <span aria-hidden="true" className="text-marron">✦</span>
      </p>
      <div aria-hidden="true" className="mt-2.5 flex items-start justify-center gap-2 md:gap-4">
        {UNIDADES.map((u, i) => (
          <div key={u.id} className="flex items-start gap-2 md:gap-4">
            {i > 0 && <span className="pt-1 text-[1.6rem] font-light leading-none text-crema/40 md:text-[2.2rem]">:</span>}
            <div className="flex w-[3.6rem] flex-col items-center rounded-[0.6rem] border border-crema/15 bg-crema/[0.06] py-1.5 md:w-[5rem] md:py-2">
              <span className="text-[1.85rem] font-light tabular-nums leading-none md:text-[2.6rem]">
                {numeros ? String(numeros[i]).padStart(2, "0") : "--"}
              </span>
              <span className="mt-1 text-[9px] uppercase tracking-[0.18em] text-crema/60 md:text-[10px]">{u.texto}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2.5 text-[11.5px] tracking-[0.06em] text-crema/85 md:text-[13px]">{c.aviso}</p>
    </a>
  );
}
