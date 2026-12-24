"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { estudioGrabados } from "@/data/grabados";
import { cargarModelo, type Encuadre } from "@/lib/laser";
import { nivelEquipo } from "@/lib/equipo";

const t = estudioGrabados.encuadre;
/** Cuánto ocupa el círculo en el cuadro. */
const CIRCULO = 0.84;
const MAXIMO = 14;
/** Con menos píxeles que estos de lado a lado, el grabado sale con poco detalle. */
const CARA_CHICA = 150;

/** La foto se mueve y se acerca detrás de un círculo fijo: lo que queda adentro es lo que se graba. */
export function EncuadrarCara({ archivo, onListo, onCerrar, onError }: { archivo: File; onListo: (e?: Encuadre) => void; onCerrar: () => void; onError: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const cuadro = useRef<HTMLDivElement>(null);
  const [foto, setFoto] = useState<{ url: string; ancho: number; alto: number } | null>(null);
  /** El punto de la foto (0 a 1) que está en el centro, y cuánto se acercó (1 = el lado más corto llena el círculo). */
  const [v, setV] = useState({ x: 0.5, y: 0.42, z: 1 });
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const error = useRef(onError);
  error.current = onError;

  useEffect(() => {
    dialogo.current?.showModal();
    // Mientras encuadran se va bajando lo que saca el fondo.
    if (nivelEquipo() !== "bajo") cargarModelo().catch(() => undefined);
    const url = URL.createObjectURL(archivo);
    const img = document.createElement("img");
    img.onload = () => setFoto({ url, ancho: img.naturalWidth, alto: img.naturalHeight });
    img.onerror = () => error.current();
    img.src = url;
    return () => {
      img.onload = img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [archivo]);

  const corto = foto ? Math.min(foto.ancho, foto.alto) : 1;
  /** Diámetro del círculo, en píxeles de la foto. */
  const diametro = corto / v.z;
  const mover = useCallback((f: (a: typeof v) => typeof v) => {
    setV((a) => {
      const n = f(a);
      const entre = (x: number, mn: number, mx: number) => Math.min(mx, Math.max(mn, x));
      return { x: entre(n.x, 0, 1), y: entre(n.y, 0, 1), z: entre(n.z, 0.7, MAXIMO) };
    });
  }, []);
  /** De píxeles de pantalla a partes de la foto. */
  const arrastrar = (dx: number, dy: number) => {
    const lado = cuadro.current?.clientWidth ?? 1;
    if (foto) mover((a) => ({ ...a, x: a.x - (dx * corto) / a.z / (lado * CIRCULO) / foto.ancho, y: a.y - (dy * corto) / a.z / (lado * CIRCULO) / foto.alto }));
  };

  useEffect(() => {
    // Con la rueda del mouse se acerca (React no deja frenar el scroll de la página desde onWheel).
    const el = cuadro.current;
    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      mover((a) => ({ ...a, z: a.z * Math.exp(-e.deltaY / 400) }));
    };
    el?.addEventListener("wheel", rueda, { passive: false });
    return () => el?.removeEventListener("wheel", rueda);
  }, [mover]);

  const alMover = (e: React.PointerEvent) => {
    const antes = dedos.current.get(e.pointerId);
    if (!antes) return;
    const otro = [...dedos.current].find(([id]) => id !== e.pointerId)?.[1];
    const ahora = { x: e.clientX, y: e.clientY };
    dedos.current.set(e.pointerId, ahora);
    if (otro) {
      const cambio = Math.hypot(ahora.x - otro.x, ahora.y - otro.y) / Math.max(1, Math.hypot(antes.x - otro.x, antes.y - otro.y));
      mover((a) => ({ ...a, z: a.z * cambio }));
    }
    const parte = otro ? 0.5 : 1;
    arrastrar((ahora.x - antes.x) * parte, (ahora.y - antes.y) * parte);
  };
  const soltar = (e: React.PointerEvent) => dedos.current.delete(e.pointerId);

  /** Tamaño y lugar de la foto, en % del cuadro. */
  const escala = (CIRCULO * 100) / diametro;

  return (
    <dialog ref={dialogo} onClose={onCerrar} aria-labelledby="encuadre-titulo" className="m-auto w-[min(26rem,calc(100vw-1.5rem))] rounded-[1.4rem] bg-crema p-5 text-tinta backdrop:bg-tinta/60">
      <h2 id="encuadre-titulo" className="text-[1.45rem] font-light leading-tight">
        {t.titulo}
      </h2>
      <p className="mt-1 text-[14px] leading-snug text-tinta/75">{t.ayuda}</p>
      <div
        ref={cuadro}
        onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }))}
        onPointerMove={alMover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        className="relative mt-4 aspect-square cursor-grab touch-none select-none overflow-hidden rounded-[1rem] bg-lino active:cursor-grabbing"
      >
        {foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={foto.url}
            alt="Tu foto"
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{ width: `${foto.ancho * escala}%`, height: `${foto.alto * escala}%`, left: `${50 - v.x * foto.ancho * escala}%`, top: `${50 - v.y * foto.alto * escala}%` }}
          />
        )}
        <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-crema shadow-[0_0_0_999px_rgb(var(--tinta)/0.5)]" style={{ width: `${CIRCULO * 100}%`, height: `${CIRCULO * 100}%` }} />
      </div>
      <label className="mt-4 flex min-h-[44px] items-center gap-4 text-[14px]">
        {t.tamano}
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round((Math.log(v.z / 0.7) / Math.log(MAXIMO / 0.7)) * 100)}
          onChange={(e) => {
            const z = 0.7 * (MAXIMO / 0.7) ** (Number(e.target.value) / 100);
            mover((a) => ({ ...a, z }));
          }}
          className="h-11 flex-1 accent-tinta"
        />
      </label>
      {foto && diametro < CARA_CHICA && (
        <p role="status" className="text-[14px] leading-snug text-marron">
          {t.chica}
        </p>
      )}
      <button type="button" disabled={!foto} onClick={() => foto && onListo({ x: v.x * foto.ancho, y: v.y * foto.alto, radio: diametro / 2 })} className="btn-primario mt-3 w-full py-4 text-sm">
        {t.cara}
      </button>
      <button type="button" disabled={!foto} onClick={() => onListo()} className="btn-borde mt-2 min-h-[48px] w-full px-3 text-[13px]">
        {t.entera}
      </button>
      <div className="mt-2 flex items-center justify-between gap-3 text-[13px] text-tinta/70">
        <span>{t.enteraAyuda}</span>
        <button type="button" onClick={() => dialogo.current?.close()} className="min-h-[44px] shrink-0 underline underline-offset-4">
          {t.cerrar}
        </button>
      </div>
    </dialog>
  );
}
