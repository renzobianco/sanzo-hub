"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { clientes, sitio } from "@/data/products";
import { LineaNeon } from "./LineaNeon";
import { Palabras } from "./Palabras";
import { CuentaRegresiva } from "./CuentaRegresiva";

/**
 * Principio de la página: la frase grande arriba sobre el crema y abajo la foto de borde a borde
 * con el botón. Las fotos cambian solas con un fundido (sin deslizar).
 */
export function Hero({ google }: { google?: { promedio: number; cantidad: number } | null }) {
  const { titulo, cierre, bajada, boton, link, fotos } = sitio.hero;
  // Las estrellas son las reales de Google Maps (sin datos de Google, las fijas de sitio.hero).
  const estrellas = google?.promedio ?? sitio.hero.estrellas;
  const [activa, setActiva] = useState(0);
  const [cargadas, setCargadas] = useState<Record<number, boolean>>({});

  useEffect(() => {
    if (fotos.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setActiva((a) => (a + 1) % fotos.length), 5000);
    return () => clearInterval(t);
  }, [fotos.length]);

  return (
    <section data-entra="" aria-labelledby="hero-titulo" className="px-4 pb-12 md:px-8 md:pt-12">
      {/* En PC: la frase a la izquierda y la foto cuadrada a la derecha, a su tamaño real (estirada a lo ancho se veía borrosa). */}
      <div className="relative -mx-4 md:mx-auto md:grid md:max-w-6xl md:grid-cols-2 md:items-center md:gap-16">
      <a href={link} className="relative block aspect-[1/1] overflow-hidden bg-lino md:order-2 md:rounded-[1.25rem]">
        {fotos.map((src, i) => {
          // Se montan la actual, la siguiente y las ya cargadas: nunca queda un cuadro vacío.
          if (!(i === 0 || i === activa || i === (activa + 1) % fotos.length || cargadas[i])) return null;
          return (
            <Image
              key={src}
              src={src}
              alt=""
              fill
              priority={i === 0}
              sizes="(min-width: 768px) 36rem, 100vw"
              onLoad={() => setCargadas((c) => ({ ...c, [i]: true }))}
              className={`object-cover object-[50%_35%] transition-opacity duration-[1200ms] ease-suave ${
                i === activa && (cargadas[i] || i === 0) ? "opacity-100" : "opacity-0"
              }`}
            />
          );
        })}
        {/* Sombra suave abajo para que la frase se lea sobre cualquier foto. */}
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-tinta/80 via-tinta/35 via-45% to-transparent to-75% md:hidden" />
        <span className={`btn-claro absolute left-4 px-5 py-2.5 text-[11px] md:hidden ${estrellas ? (google ? "bottom-[3.75rem]" : "bottom-10") : "bottom-4"}`}>{boton}</span>
        {estrellas > 0 && <Valoracion estrellas={estrellas} google={!!google} className="absolute bottom-4 left-4 text-crema md:hidden" />}
      </a>
      {/* En el celu no arma caja (`contents`): la frase queda arriba de la foto como siempre. */}
      <div className="contents md:order-1 md:block">
        {/* La frase va arriba de la foto, en crema; no tapa los toques del link. */}
        <h1
          id="hero-titulo"
          className={`pointer-events-none absolute left-4 uppercase text-crema md:pointer-events-auto md:static md:text-tinta ${estrellas ? (google ? "bottom-[7.75rem]" : "bottom-[6.5rem]") : "bottom-[4.25rem]"}`}
        >
          <span className="block text-[2.6rem] font-light md:text-[5.5rem] leading-none tracking-[0.12em]">
            <Palabras texto={titulo} alCargar retraso={100} />
          </span>
          <span className="mt-2.5 flex animate-entrada items-center gap-2.5 text-[0.8rem] font-normal tracking-[0.32em] [animation-delay:350ms] md:mt-5 md:text-[0.95rem]">
            <span aria-hidden="true" className="h-px w-7 shrink-0 bg-crema md:w-10 md:bg-tinta" />
            {cierre}
          </span>
        </h1>
        <a href={link} className="btn-primario mt-10 hidden md:inline-flex">
          {boton}
        </a>
        {estrellas > 0 && <Valoracion estrellas={estrellas} google={!!google} className="mt-5 hidden text-tinta md:flex" />}
        {/* Cuenta regresiva debajo de las estrellas (Santino, 2026-12-14). En el celu va debajo de la foto. */}
        <CuentaRegresiva className="mt-8 hidden max-w-sm border-t border-tinta/10 pt-6 md:block" />
      </div>
      </div>
      <CuentaRegresiva className="mt-5 text-center md:hidden [&>div]:justify-center" />
      {/* La frase va subrayada con la línea marrón, de borde a borde. */}
      {bajada && <p className="mt-5 text-center text-[15px] text-tinta/80 md:mt-12">{bajada}</p>}
      <div className="-mx-4 mt-3 md:-mx-8">
        <LineaNeon suave />
      </div>
    </section>
  );
}

/**
 * "+150 clientes satisfechos" y, debajo, la nota de Google Maps chiquita: G, 5,0 y las estrellas.
 * Sin Google: estrellas fijas al lado del texto (acepta medias estrellas).
 */
function Valoracion({ estrellas, google, className }: { estrellas: number; google: boolean; className: string }) {
  const nota = String(estrellas.toFixed(1)).replace(".", ",");
  const fila = (
    <span aria-label={`${nota} de 5 estrellas${google ? " en Google" : ""}`} className="flex gap-0.5">
      {[0, 1, 2, 3, 4].map((i) => (
        // Estrella apagada de fondo y la llena encima, recortada según cuánto le toca.
        <span key={i} aria-hidden="true" className="relative h-[13px] w-[13px]">
          <Estrella className="absolute inset-0 opacity-35" />
          <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${Math.min(1, Math.max(0, estrellas - i)) * 100}%` }}>
            <Estrella className="h-[13px] w-[13px] max-w-none" />
          </span>
        </span>
      ))}
    </span>
  );
  const texto = clientes.numero && (
    <span className="text-[10px] uppercase tracking-[0.18em]">
      +{clientes.numero} {clientes.texto}
    </span>
  );
  if (!google) {
    return (
      <span className={`flex items-center gap-2 ${className}`}>
        {fila}
        {texto}
      </span>
    );
  }
  return (
    <span className={`flex-col items-start gap-1.5 ${className.includes("hidden") ? "" : "flex "}${className}`}>
      {texto}
      <span className="flex items-center gap-1.5">
        <LogoGoogle />
        <span className="text-[11px] leading-none">{nota}</span>
        {fila}
      </span>
    </span>
  );
}

/** "G" de Google con sus colores oficiales (logo de terceros: va tal cual). */
function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" width={12} height={12} aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function Estrella({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={13} height={13} fill="currentColor" className={className}>
      <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" />
    </svg>
  );
}
