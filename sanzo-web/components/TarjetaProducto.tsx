"use client";

import { Rollito } from "./Rollito";
import { useEffect, useRef, useState } from "react";
import type { Producto } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";
import { fondoDe, viajar } from "@/lib/transicion";
import { AgregarAlCarrito } from "./AgregarAlCarrito";
import { FichaProducto } from "./FichaProducto";
import { ImagenProducto } from "./ImagenProducto";
import { ValoracionProducto } from "./Valoraciones";

/**
 * Tarjeta de producto suelto. Si la opción es de color, al elegirlo se muestra la foto de ese color.
 * Tocando la foto o el nombre se abre la ficha completa (`FichaProducto`).
 */
export function TarjetaProducto({ producto }: { producto: Producto }) {
  const [valor, setValor] = useState("");
  const [ficha, setFicha] = useState(false);
  // La foto de la tarjeta viaja hasta la ficha; donde no se puede, la ficha sube desde abajo como siempre.
  const [enViaje, setEnViaje] = useState(false);
  const foto = useRef<HTMLButtonElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const fija = valor ? producto.opcion?.fotos?.[valor] : undefined;

  // Desde el buscador (/mascotas#ver-arnes) se abre directo la ficha.
  useEffect(() => {
    const leer = () => {
      if (location.hash !== `#ver-${producto.id}`) return;
      history.replaceState(history.state, "", location.pathname + location.search);
      foto.current?.scrollIntoView({ behavior: "instant", block: "center" });
      setEnViaje(false);
      setFicha(true);
    };
    leer();
    window.addEventListener("hashchange", leer);
    return () => window.removeEventListener("hashchange", leer);
  }, [producto.id]);

  function abrir() {
    const fondo = fondoDe(foto.current);
    const viaja = viajar(
      foto.current,
      () => {
        setEnViaje(true);
        setFicha(true);
      },
      () => {
        const marco = hoja.current?.querySelector<HTMLElement>("[data-foto-ficha]");
        if (marco) marco.style.backgroundImage = fondo;
        return marco;
      },
    );
    if (!viaja) {
      setEnViaje(false);
      setFicha(true);
    }
  }

  return (
    <>
      <div className="overflow-hidden rounded-[0.9rem] transition-[transform,box-shadow] duration-700 ease-suave md:group-hover:-translate-y-1.5 md:group-hover:shadow-[0_22px_40px_-22px_rgb(var(--tinta)/0.45)]">
        <button
          ref={foto}
          type="button"
          onClick={abrir}
          aria-label={`Ver ${producto.nombre}`}
          className="group/ficha relative block w-full text-left transition-transform duration-300 ease-suave active:scale-[0.98]"
        >
          <ImagenProducto
            srcs={producto.imagenes}
            fija={fija}
            nombre={valor ? `${producto.nombre} ${valor}` : producto.nombre}
            sizes="(min-width: 768px) 33vw, 50vw"
          />
          {producto.etiqueta && (
            <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full border border-marron/35 bg-crema/90 px-2.5 py-1 text-[9px] uppercase tracking-[0.16em] text-marron">
              {producto.etiqueta}
            </span>
          )}
          {producto.incluyeExtra && <Rollito texto={producto.incluyeExtra} foto={producto.incluyeExtraFoto} className="absolute right-2.5 top-2.5" />}
          <span
            aria-hidden="true"
            className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-crema/85 text-tinta shadow-sm backdrop-blur-sm transition-transform duration-300 group-active/ficha:rotate-90"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </span>
        </button>
      </div>
      <div className="mt-4 flex flex-1 flex-col">
        <button type="button" onClick={abrir} className="text-left">
          <h3 className="text-[15px] uppercase tracking-[0.16em]">{producto.nombre}</h3>
          <ValoracionProducto id={producto.id} className="mt-1.5" />
          {producto.precio !== null && <p className="mt-1 text-sm text-tinta/75">{formatearPrecio(producto.precio)}</p>}
        </button>
        <div className="mt-auto pt-4">
          <AgregarAlCarrito producto={producto} onSeleccion={setValor} />
        </div>
      </div>
      <div ref={hoja} className="contents">
        <FichaProducto producto={producto} abierta={ficha} enViaje={enViaje} tarjeta={foto} onCerrar={() => setFicha(false)} color={valor} />
      </div>
    </>
  );
}
