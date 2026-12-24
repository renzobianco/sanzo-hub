"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { marcaDe } from "@/data/inicio";

/**
 * Entrada: aparece "sanzo" en el medio, ahí mismo la o se transforma en la de la marca (perro y gato en Pets, buril en Grabados), el logo sube
 * hasta el centro del menú y queda en su lugar mientras aparece el resto (Santi, 2026-12-23). En la portada, "sanzo" solo.
 * Cuándo sale y los tiempos: lib/carga.ts.
 */
export function Carga() {
  // La página por la que se entró: al pasar a otra no se vuelve a armar.
  const ruta = usePathname();
  const [marca] = useState(marcaDe(ruta));
  // Si pasa a otra página mientras todavía se ve, se corta: ahí ya cambia la o del menú (components/Logo.tsx).
  const entrada = useRef(ruta);
  useLayoutEffect(() => {
    if (ruta === entrada.current) return;
    document.documentElement.classList.remove("cargando", "carga-lista");
    for (const a of document.getAnimations?.() ?? []) if (a.id === "carga") a.cancel();
  }, [ruta]);
  return (
    <div className="carga" aria-hidden="true">
      <div className="carga-telon" />
      <div className="carga-logo">
        <span className="carga-sanz" />
        <span className={`carga-o ${marca ? "carga-o-sale" : ""}`}>
          <span />
        </span>
        {marca && <span className="carga-o-marca" style={{ backgroundImage: `url(${marca.o})` }} />}
      </div>
    </div>
  );
}
