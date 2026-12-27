"use client";

import { useEffect, useState } from "react";
import { disenosDe, ediciones, marcosDe, textosEdiciones as t, type DisenoListo, type Edicion } from "@/data/ediciones";
import { alAzar, archivoDiseno, armarDiseno, type Elegido } from "@/lib/disenos";

/** El color del grabado sobre ese fondo: claro en lo oscuro y al revés. */
function tintaPara(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 140 ? "bg-tinta/80" : "bg-crema";
}

/** Un dibujo, del color del grabado. */
function Dibujo({ src, hex }: { src: string; hex: string }) {
  const mascara = `url("${src}") center / contain no-repeat`;
  return <span aria-hidden="true" className={`block h-full w-full ${tintaPara(hex)}`} style={{ mask: mascara, WebkitMask: mascara }} />;
}

/** El mismo diseño con cada marco, para elegir mirando. */
function Marcos({ elegido, hex, onElegir }: { elegido: Elegido; hex: string; onElegir: (e: Elegido) => void }) {
  const { diseno, marco } = elegido;
  const [vistas, setVistas] = useState<Record<string, string>>({});
  useEffect(() => {
    let vivo = true;
    void (async () => {
      for (const m of marcosDe(diseno.edicion)) {
        const c = await armarDiseno({ diseno, marco: m }, 150).catch(() => null);
        if (!vivo) return;
        if (c) setVistas((v) => ({ ...v, [`${diseno.id}/${m.id}`]: c.toDataURL("image/png") }));
      }
    })();
    return () => {
      vivo = false;
    };
  }, [diseno]);
  return (
    <div role="radiogroup" aria-label={t.marco} className="sin-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pt-1 md:-mx-1 md:px-1">
      {marcosDe(diseno.edicion).map((m) => {
        const vista = vistas[`${diseno.id}/${m.id}`];
        return (
          <button key={m.id} type="button" role="radio" aria-checked={marco.id === m.id} onClick={() => onElegir({ diseno, marco: m })} className="w-[62px] flex-none text-center">
            <span className={`block h-[76px] rounded-xl p-1.5 transition-shadow ${marco.id === m.id ? "shadow-[inset_0_0_0_2px_rgb(var(--crema)),0_0_0_2px_rgb(var(--tinta))]" : ""}`} style={{ backgroundColor: hex }}>
              {vista && <Dibujo src={vista} hex={hex} />}
            </span>
            <span className="mt-1.5 block truncate text-[12px] leading-tight">{m.nombre}</span>
          </button>
        );
      })}
    </div>
  );
}

const CUADRO = "group flex flex-col items-center text-center";

/** Las temáticas con diseños ya hechos: se elige una, después el diseño y con qué marco va (Santi, 2026-12-27). */
export function Ediciones({
  elegido,
  hex,
  onElegir,
  onSumarNombre,
}: {
  /** El diseño que ya está de ese lado. */
  elegido?: Elegido;
  /** El color de la pieza: los diseños se ven sobre él. */
  hex: string;
  /** `undefined` = sacarlo. */
  onElegir: (e?: Elegido) => void;
  onSumarNombre: () => void;
}) {
  const [abierta, setAbierta] = useState<Edicion | undefined>(elegido?.diseno.edicion);
  const sorprender = () => {
    const e = alAzar(elegido?.diseno.id);
    setAbierta(e.diseno.edicion);
    onElegir(e);
  };
  const tocar = (diseno: DisenoListo) => {
    if (elegido?.diseno.id === diseno.id) return onElegir(undefined);
    // El marco que ya eligió se mantiene, si va con ese diseño.
    const marcos = marcosDe(diseno.edicion);
    onElegir({ diseno, marco: marcos.find((m) => m.id === elegido?.marco.id) ?? marcos[0] });
  };
  return (
    <>
      <div className="flex min-h-[44px] items-center justify-between gap-3">
        {abierta ? (
          <button type="button" onClick={() => setAbierta(undefined)} className="-ml-2 flex min-h-[44px] items-center gap-2.5 px-2 text-left text-[18px]">
            <svg aria-hidden="true" viewBox="0 0 8 14" className="h-3.5 w-2 flex-none fill-none stroke-current stroke-[1.4]">
              <path d="M7 1 1 7l6 6" />
            </svg>
            <span className="sr-only">{t.volver}: </span>
            {abierta.nombre}
          </button>
        ) : (
          <p className="text-[18px]">{t.titulo}</p>
        )}
        <button type="button" onClick={sorprender} className="btn-borde min-h-[44px] flex-none px-4 text-[13px]">
          {t.sorpresa}
        </button>
      </div>

      {!abierta && (
        <>
          <p className="!mt-2 text-[14px] leading-snug text-tinta/75">{t.ayuda}</p>
          <div className="grid grid-cols-3 gap-x-2.5 gap-y-4 min-[420px]:grid-cols-4">
            {ediciones.map((e) => (
              <button key={e.id} type="button" onClick={() => setAbierta(e)} className={CUADRO}>
                <span className="block aspect-[4/5] w-full rounded-2xl p-4 transition-opacity group-hover:opacity-90" style={{ backgroundColor: hex }}>
                  <Dibujo src={archivoDiseno(e.tapa)} hex={hex} />
                </span>
                <span className="mt-2 text-[14px] leading-tight">{e.nombre}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {abierta && (
        <div className="grid grid-cols-3 gap-x-2.5 gap-y-4 min-[420px]:grid-cols-4">
          {disenosDe(abierta).map((d) => {
            const es = elegido?.diseno.id === d.id;
            return (
              <button key={d.id} type="button" aria-pressed={es} onClick={() => tocar(d)} className={CUADRO}>
                <span className={`block aspect-[4/5] w-full rounded-2xl p-3 transition-shadow ${es ? "shadow-[inset_0_0_0_2px_rgb(var(--crema)),0_0_0_2px_rgb(var(--tinta))]" : ""}`} style={{ backgroundColor: hex }}>
                  <Dibujo src={archivoDiseno(d.id)} hex={hex} />
                </span>
                <span className="mt-2 text-[13px] leading-tight">{d.nombre}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Los marcos quedan a mano mientras se mira la lista. */}
      {elegido && (
        <div data-no-tapar="" className="sticky bottom-0 z-[5] -mx-4 border-t border-tinta/15 bg-crema px-4 pb-2 pt-3 md:mx-0 md:px-0">
          <Marcos elegido={elegido} hex={hex} onElegir={onElegir} />
          <div className="flex items-center justify-between gap-4 text-[14px]">
            <button type="button" onClick={onSumarNombre} className="min-h-[44px] text-marron underline underline-offset-4">
              {t.sumarNombre}
            </button>
            <button type="button" onClick={() => onElegir(undefined)} className="min-h-[44px] text-tinta/75 underline underline-offset-4">
              {t.sacar}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
