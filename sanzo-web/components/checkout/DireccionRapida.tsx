"use client";

import { useEffect, useRef, useState } from "react";

export interface DatosDireccion {
  calle: string;
  altura: string;
  localidad: string;
  provincia: string;
  cp: string;
  lat?: number;
  lng?: number;
}

interface Sugerencia {
  id: string;
  texto: string;
  detalle: string;
  datos?: DatosDireccion;
}

interface Props {
  /** Dirección ya completa para mostrar en el resumen (vacío si falta algo). */
  resumen: string;
  onElegir: (d: DatosDireccion) => void;
  onUbicacion: () => void;
  ubicando: "" | "buscando" | "listo" | "error";
  /** Abre los campos para escribir a mano. */
  onEditar: () => void;
  editando: boolean;
  placeholder: string;
}

const nuevaSesion = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

/**
 * Una sola caja: escribís tu dirección y elegís de la lista (Google si hay clave, si no Georef),
 * o tocás "Usar mi ubicación". Cuando ya está, queda un resumen con "Cambiar".
 */
export function DireccionRapida({ resumen, onElegir, onUbicacion, ubicando, onEditar, editando, placeholder }: Props) {
  const [texto, setTexto] = useState("");
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [abierta, setAbierta] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const sesion = useRef(nuevaSesion());
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = texto.trim();
    if (q.length < 3) {
      setSugerencias([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setBuscando(true);
      try {
        const r = await fetch(`/api/direcciones?q=${encodeURIComponent(q)}&s=${sesion.current}`, { signal: ctrl.signal });
        const j = await r.json();
        setSugerencias(j.sugerencias || []);
        setAbierta(true);
      } catch {
        // sin sugerencias: puede escribirla a mano
      } finally {
        setBuscando(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [texto]);

  async function elegir(s: Sugerencia) {
    setAbierta(false);
    setTexto("");
    setCambiando(false);
    if (s.datos) return onElegir(s.datos);
    try {
      const j = await fetch(`/api/direcciones?id=${encodeURIComponent(s.id)}&s=${sesion.current}`).then((r) => r.json());
      sesion.current = nuevaSesion();
      if (j.ok) onElegir(j.datos);
      else onEditar();
    } catch {
      onEditar();
    }
  }

  // Ya la tiene: resumen tranquilo, sin formulario.
  if (resumen && !cambiando && !editando) {
    return (
      <div className="flex items-start gap-3 rounded-xl bg-lino/70 px-4 py-3.5">
        <Pin className="mt-0.5 h-[18px] w-[18px] shrink-0 text-marron" />
        <p className="min-w-0 flex-1 text-[15px] leading-snug">{resumen}</p>
        <button
          type="button"
          onClick={() => {
            setCambiando(true);
            setTimeout(() => input.current?.focus(), 0);
          }}
          className="shrink-0 text-[14px] text-marron underline underline-offset-4"
        >
          Cambiar
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-2.5">
      <div className="relative">
        <Lupa className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-tinta/50" />
        <input
          ref={input}
          className="campo !pl-11"
          placeholder={placeholder}
          autoComplete="off"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onFocus={() => sugerencias.length && setAbierta(true)}
          onBlur={() => setTimeout(() => setAbierta(false), 150)}
          aria-label="Buscá tu dirección"
          aria-expanded={abierta}
          role="combobox"
        />
        {abierta && texto.trim().length >= 3 && (
          <ul role="listbox" className="absolute inset-x-0 top-full z-[500] mt-1.5 overflow-hidden rounded-xl border border-tinta/20 bg-crema shadow-[0_8px_24px_rgb(var(--tinta)/0.12)]">
            {sugerencias.map((s) => (
              <li key={s.id} role="option" aria-selected={false}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(s)} className="flex w-full items-start gap-3 px-4 py-3 text-left active:bg-lino/60">
                  <Pin className="mt-0.5 h-4 w-4 shrink-0 text-tinta/50" />
                  <span className="min-w-0">
                    <span className="block text-[15px] leading-snug">{s.texto}</span>
                    {s.detalle && <span className="block text-[13px] leading-snug text-tinta/60">{s.detalle}</span>}
                  </span>
                </button>
              </li>
            ))}
            {!buscando && sugerencias.length === 0 && <li className="px-4 py-3 text-[14px] text-tinta/60">No la encontramos. Probá con calle y altura.</li>}
            <li className="border-t border-tinta/10">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setAbierta(false);
                  onEditar();
                }}
                className="w-full px-4 py-2.5 text-left text-[13px] text-marron underline underline-offset-4"
              >
                Escribirla a mano
              </button>
            </li>
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <button type="button" onClick={onUbicacion} className="inline-flex items-center gap-1.5 text-[14px] text-marron">
          <Mira className="h-4 w-4" />
          <span className="underline underline-offset-4">{ubicando === "buscando" ? "Buscando dónde estás…" : "Usar mi ubicación"}</span>
        </button>
        {!editando && (
          <button type="button" onClick={onEditar} className="text-[13px] text-tinta/60 underline underline-offset-4">
            Prefiero escribirla a mano
          </button>
        )}
      </div>
      {ubicando === "error" && <p className="text-[13px] text-marron">No pudimos ver tu ubicación. Buscá tu dirección arriba.</p>}
    </div>
  );
}

function Pin({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

function Lupa({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" strokeLinecap="round" />
    </svg>
  );
}

function Mira({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
    </svg>
  );
}
