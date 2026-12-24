"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ofertaChapita, transferencia } from "@/data/products";
import { cartelBlackFridayVigente } from "@/lib/chapita";

/**
 * Black Friday: cartel corredizo arriba de todo, en toda la web (Renzo, 2026-11-27).
 * Solo entre las fechas de `ofertaChapita.regaloKit` (se decide en el navegador: la página es estática).
 * Lleva al kit. También anuncia el descuento por transferencia (Santino, 2026-11-29), que queda solo cuando
 * termina el Black Friday. El contenido se repite para que el loop no tenga corte (como la Cinta del hero).
 */
export function CartelBlackFriday() {
  // Arranca con el de transferencia ya puesto: si aparecía después, empujaba toda la página para abajo.
  const [blackFriday, setBlackFriday] = useState(false);
  useEffect(() => setBlackFriday(cartelBlackFridayVigente()), []);
  const textos = [...(blackFriday ? ofertaChapita.regaloKit.cartel : []), ...(transferencia.activo ? [transferencia.cartel] : [])];
  if (!textos.length) return null;
  return (
    <Link href="/mascotas#kit" className="block overflow-hidden bg-tinta py-2.5 text-crema" aria-label={textos.join(" · ")}>
      <ul className="flex w-max animate-cinta" aria-hidden="true">
        {[0, 1, 2, 3].map((copia) =>
          textos.map((t, i) => (
            <li key={`${copia}-${i}`} className="flex items-center whitespace-nowrap text-[12px] uppercase tracking-amplio">
              <span className={`px-5 ${i === 0 ? "font-medium" : ""}`}>{t}</span>
              <span className="text-marron">✦</span>
            </li>
          )),
        )}
      </ul>
    </Link>
  );
}
