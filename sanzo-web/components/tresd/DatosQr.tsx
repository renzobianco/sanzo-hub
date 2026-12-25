"use client";

import { useEffect, useRef, useState } from "react";
import { estudioGrabados } from "@/data/grabados";
import { CAMPOS_QR, leerFicha, type FichaQr } from "@/lib/fichaQr";

const t = estudioGrabados.qr;
export interface QrListo {
  /** Lo que va adentro del QR. */
  texto: string;
  /** El link del dueño, para cambiar los datos. */
  editar: string;
}

/** Los datos que se van a ver al escanear el QR de la chapita (Santi, 2026-12-24). */
export function DatosQr({ nombre, onListo, onCerrar }: { nombre: string; onListo: (q: QrListo) => void; onCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [datos, setDatos] = useState<Partial<FichaQr>>({ nombre });
  const [errores, setErrores] = useState<Partial<Record<keyof FichaQr, string>>>({});
  const [guardando, setGuardando] = useState(false);
  const [fallo, setFallo] = useState("");
  useEffect(() => dialogo.current?.showModal(), []);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const { ficha, errores: mal } = leerFicha(datos);
    setErrores(mal);
    setFallo("");
    const primero = CAMPOS_QR.find((c) => mal[c.id]);
    if (primero) return dialogo.current?.querySelector<HTMLInputElement>(`[name=${primero.id}]`)?.focus();
    setGuardando(true);
    try {
      const res = await fetch("/api/qr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ficha), signal: AbortSignal.timeout(15000) });
      const json = (await res.json()) as { ok: boolean; error?: string } & QrListo;
      if (json.ok) return onListo({ texto: json.texto, editar: json.editar });
      setFallo(json.error ?? t.error);
    } catch {
      setFallo(t.error);
    }
    setGuardando(false);
  };

  return (
    <dialog ref={dialogo} onClose={onCerrar} aria-labelledby="qr-titulo" className="m-auto max-h-[calc(100dvh-1.5rem)] w-[min(27rem,calc(100vw-1.5rem))] overflow-y-auto rounded-[1.4rem] bg-crema p-5 text-tinta backdrop:bg-tinta/60">
      <form onSubmit={guardar} noValidate>
        <h2 id="qr-titulo" className="text-[1.45rem] font-light leading-tight">{t.titulo}</h2>
        <p className="mt-1.5 text-[14px] leading-snug text-tinta/75">{t.ayuda}</p>
        {CAMPOS_QR.map((c) => (
          <label key={c.id} className="mt-3.5 block text-[14px]">
            {c.etiqueta}
            <input
              name={c.id}
              value={datos[c.id] ?? ""}
              maxLength={c.tope}
              placeholder={c.ejemplo}
              inputMode={c.tel ? "tel" : undefined}
              aria-invalid={!!errores[c.id]}
              aria-describedby={errores[c.id] ? `qr-${c.id}` : undefined}
              onChange={(e) => (setDatos((d) => ({ ...d, [c.id]: e.target.value })), setErrores((x) => ({ ...x, [c.id]: undefined })))}
              className={`mt-1 block w-full rounded-xl border bg-transparent px-4 py-3 text-base outline-none placeholder:text-tinta/45 focus:border-tinta ${errores[c.id] ? "border-marron" : "border-tinta/25"}`}
            />
            {errores[c.id] && <span id={`qr-${c.id}`} className="mt-1 block text-marron">{errores[c.id]}</span>}
          </label>
        ))}
        <p className="mt-4 rounded-xl bg-lino px-4 py-3 text-[13px] leading-snug text-tinta/80">{t.privacidad}</p>
        {fallo && <p role="alert" className="mt-3 text-[14px] text-marron">{fallo}</p>}
        <button type="submit" disabled={guardando} className="btn-primario mt-4 w-full py-4 text-sm">{guardando ? t.guardando : t.listo}</button>
        <button type="button" onClick={() => dialogo.current?.close()} className="mt-1 min-h-[44px] w-full text-[14px] text-tinta/75 underline underline-offset-4">{t.cancelar}</button>
      </form>
    </dialog>
  );
}
