"use client";

import { useId } from "react";
import { textosQr as t } from "@/data/qr";
import { CAMPOS_QR, type CampoQr, type DatosQr } from "@/lib/qr";

/** Lo que va atrás de la chapita: texto e imagen, como siempre, o un QR con los datos del dueño (Santi, 2026-12-24). */
export function QueVaAtras({ conQr, corto, onCambio }: { conQr: boolean; /** Solo el título, en un renglón: en el armado del celu. */ corto?: boolean; onCambio: (qr: boolean) => void }) {
  return (
    <div role="radiogroup" aria-label={t.elegir.titulo} className="grid grid-cols-2 gap-2.5">
      {([false, true] as const).map((qr) => {
        const o = qr ? t.elegir.qr : t.elegir.texto;
        return (
          <button
            key={o.titulo}
            type="button"
            role="radio"
            aria-checked={conQr === qr}
            onClick={() => conQr !== qr && onCambio(qr)}
            className={`flex ${corto ? "min-h-[46px] items-center gap-2.5 px-3 py-2" : "flex-col items-start gap-3 px-4 py-3.5"} rounded-2xl border text-left transition-colors ${conQr === qr ? "border-tinta bg-lino" : "border-tinta/15 hover:border-tinta/45"}`}
          >
            <svg aria-hidden="true" viewBox="0 0 28 28" className={`${corto ? "h-6 w-6 flex-none" : "h-8 w-8"} fill-none stroke-tinta stroke-[1.6]`}>
              {qr ? <path d="M3 3h8v8H3zM17 3h8v8h-8zM3 17h8v8H3zM6.500 7h1M20.500 7h1M6.500 21h1M17 17h3v3h-3zM22 22h3v3h-3zM24 17h1M17 24.500h1" /> : <path d="M4 7V4h20v3M14 4v20M10 24h8" />}
            </svg>
            <span>
              <span className="block text-[15px] leading-tight">{o.titulo}</span>
              {!corto && <span className="mt-1 block text-[13px] leading-snug text-tinta/70">{o.detalle}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Los datos que se ven al escanear, y al lado cómo se ven. */
export function FormularioQr({ datos, errores, onCambio }: { datos: DatosQr; errores: Partial<Record<CampoQr, string>>; onCambio: (d: DatosQr) => void }) {
  const id = useId();
  return (
    <div className="space-y-4">
      <p className="text-[15px] leading-snug text-tinta/75">{t.intro}</p>
      {CAMPOS_QR.map((c) => {
        const x = t.campos[c];
        return (
          <div key={c}>
            <label htmlFor={`${id}-${c}`} className="text-[14px] text-tinta/80">
              {x.etiqueta}
            </label>
            <input
              id={`${id}-${c}`}
              data-qr={c}
              type={c.startsWith("telefono") ? "tel" : "text"}
              maxLength={x.tope}
              value={datos[c]}
              placeholder={x.ejemplo}
              autoComplete={c === "telefono" ? "tel" : "off"}
              aria-invalid={!!errores[c]}
              aria-describedby={errores[c] ? `${id}-${c}-mal` : undefined}
              onChange={(e) => onCambio({ ...datos, [c]: e.target.value })}
              className={`mt-1.5 block w-full rounded-xl border bg-transparent px-4 py-3 text-base outline-none placeholder:text-tinta/50 focus:border-tinta ${errores[c] ? "border-marron" : "border-tinta/25"}`}
            />
            {errores[c] && (
              <p id={`${id}-${c}-mal`} role="alert" className="mt-1 text-[14px] text-marron">
                {errores[c]}
              </p>
            )}
          </div>
        );
      })}
      <p className="text-[14px] leading-snug text-tinta/70">{t.privacidad}</p>
      <div className="rounded-2xl bg-lino p-4">
        <p className="text-[14px] text-tinta/75">{t.vista}</p>
        <div aria-hidden="true" className="mx-auto mt-3 max-w-[230px] rounded-[1.6rem] border-[5px] border-tinta bg-crema px-4 pb-5 pt-6">
          <p className="text-[12px] text-marron">{t.pagina.hola}</p>
          <p className="break-words text-[34px] leading-none">{datos.mascota.trim() || t.ejemplo.mascota}</p>
          <p className="mt-2 text-[12px] leading-snug text-tinta/75">{t.pagina.ayuda}</p>
          <div className="mt-3 rounded-xl bg-lino p-3">
            <p className="text-[10px] text-tinta/70">{t.pagina.familia}</p>
            <p className="break-words text-[15px] leading-tight">{datos.dueno.trim() || t.ejemplo.dueno}</p>
            <p className="text-[12px]">{datos.telefono.trim() || t.ejemplo.telefono}</p>
            <span className="mt-2 block rounded-full bg-tinta py-1.5 text-center text-[11px] text-crema">{t.pagina.llamar}</span>
            <span className="mt-1 block rounded-full border border-tinta py-1.5 text-center text-[11px]">{t.pagina.whatsapp}</span>
            <span className="mt-1 block rounded-full border border-tinta py-1.5 text-center text-[11px]">{t.pagina.ubicacion}</span>
            {([["donde", t.pagina.donde], ["nota", t.pagina.nota]] as const).map(([c, titulo]) =>
              datos[c].trim() ? (
                <p key={c} className="mt-2 break-words border-t border-tinta/15 pt-2 text-[12px] leading-snug">
                  <span className="block text-[10px] text-tinta/70">{titulo}</span>
                  {datos[c]}
                </p>
              ) : null,
            )}
          </div>
        </div>
      </div>
      <p className="text-[14px] leading-snug text-tinta/70">{t.cambiar}</p>
    </div>
  );
}
