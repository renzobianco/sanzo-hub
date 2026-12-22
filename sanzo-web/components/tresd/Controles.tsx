"use client";

/** Botones que comparten los dos personalizadores 3D (grabados y Sanzo 3D). */

export function Pestanas<T extends string>({ opciones, valor, onCambio, label }: { opciones: { id: T; texto: string; hecho?: boolean }[]; valor: T; onCambio: (id: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex border-b border-tinta/15">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={valor === o.id}
          onClick={() => onCambio(o.id)}
          className={`-mb-px min-h-[48px] flex-1 border-b-2 px-1 text-[14px] transition-colors md:text-[15px] ${valor === o.id ? "border-tinta" : "border-transparent text-tinta/60 hover:text-tinta"}`}
        >
          {o.texto}
          {o.hecho && <span aria-label="listo" className="ml-1.5 inline-block h-1.5 w-1.5 -translate-y-0.5 rounded-full bg-marron" />}
        </button>
      ))}
    </div>
  );
}

export function Colores({ colores, valor, onCambio, label }: { colores: { id: string; nombre: string; hex: string }[]; valor: string; onCambio: (id: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
      {colores.map((c) => (
        <button key={c.id} type="button" role="radio" aria-checked={valor === c.id} aria-label={c.nombre} title={c.nombre} onClick={() => onCambio(c.id)} className="flex h-11 w-11 items-center justify-center">
          <span
            className={`block h-8 w-8 rounded-full border border-tinta/25 transition-shadow ${valor === c.id ? "shadow-[0_0_0_2px_rgb(var(--crema)),0_0_0_4px_rgb(var(--tinta))]" : ""}`}
            style={{ backgroundColor: c.hex }}
          />
        </button>
      ))}
    </div>
  );
}

export function Opciones<T extends string | number>({ opciones, valor, onCambio, label }: { opciones: { id: T; nombre: string }[]; valor: T; onCambio: (id: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={valor === o.id}
          onClick={() => onCambio(o.id)}
          className={`min-h-[44px] rounded-full border px-4 text-[14px] transition-colors ${valor === o.id ? "border-tinta bg-tinta text-crema" : "border-tinta/25 hover:border-tinta/60"}`}
        >
          {o.nombre}
        </button>
      ))}
    </div>
  );
}

export function Campo({ titulo, extra, children }: { titulo: string; extra?: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 flex items-baseline justify-between text-[14px]">
        <span>{titulo}</span>
        {extra && <span className="text-[13px] text-tinta/60">{extra}</span>}
      </p>
      {children}
    </div>
  );
}

/** true recién cuando la sección está por verse: ahí se baja el 3D. */
export { useCerca } from "./useCerca";
