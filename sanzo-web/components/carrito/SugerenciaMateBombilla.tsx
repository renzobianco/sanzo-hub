"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { estudioGrabados, piezasGrabables } from "@/data/grabados";
import type { LineaResuelta } from "@/lib/carrito";
import { formatearPrecio } from "@/lib/formato";
import { familia } from "@/lib/fuentes";
import { bombillaIgual, type SugerenciaMate } from "@/lib/grabado";
import { fuenteDeCanvas, subirImagen } from "@/lib/subirImagen";
import { useCarrito } from "./CarritoProvider";

const t = estudioGrabados.sugerencia;

/** La guía para grabar la bombilla que se suma con el mismo texto del mate. */
async function guiaBombilla(texto: string, letra: string) {
  const f = fuenteDeCanvas(familia(letra));
  const fuente = `${f.peso} 120px ${f.familia}`;
  await document.fonts.load(fuente.split(",")[0], texto).catch(() => undefined);
  const c = document.createElement("canvas");
  c.width = 1200;
  c.height = 500;
  const x = c.getContext("2d");
  if (!x) return undefined;
  x.fillStyle = "#f4ede3";
  x.fillRect(0, 0, 1200, 500);
  x.fillStyle = "#251d16";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = fuente;
  x.fillText(texto, 600, 230, 1100);
  x.font = "400 32px sans-serif";
  x.fillText("Bombilla · adelante, a lo largo, centrado", 600, 430);
  const png = await new Promise<Blob | null>((listo) => c.toBlob(listo, "image/png"));
  return png ? subirImagen(png) : undefined;
}

/** Mate sin bombilla en el carrito, o al revés: la recomienda con lo que sale sumándola (Santi, 2026-12-24). */
export function SugerenciaMateBombilla({ sugerencia, linea }: { sugerencia: SugerenciaMate; linea: LineaResuelta }) {
  const { agregar, cerrar } = useCarrito();
  const [sumando, setSumando] = useState(false);
  const x = t[sugerencia.falta];
  const id = sugerencia.falta === "bombilla" ? "bombilla" : "mate";
  const pieza = piezasGrabables.find((p) => p.id === id)!;
  const igual = sugerencia.falta === "bombilla" ? bombillaIgual(linea.opcion) : null;

  const sumar = async () => {
    if (!igual || sumando) return;
    setSumando(true);
    const guia = await guiaBombilla(igual.texto, igual.letra).catch(() => undefined);
    agregar(igual.productoId, igual.opcion, { guia });
    setSumando(false);
  };

  return (
    <div className="mt-4 animate-entrada rounded-[0.8rem] bg-lino p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] uppercase tracking-[0.14em]">{x.titulo}</p>
        <p className="shrink-0 text-[13px] text-marron">Ahorrás {formatearPrecio(sugerencia.precio - sugerencia.paga)}</p>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <span className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[0.7rem]">
          <Image src={pieza.foto} alt="" fill sizes="72px" className="object-cover" />
        </span>
        <div className="min-w-0">
          <p className="text-[15px]">{x.nombre}</p>
          <p className="text-[15px]">
            {sugerencia.falta === "mate" && <span className="text-tinta/70">Desde </span>}
            <s className="mr-2 text-[13px] text-tinta/60">{formatearPrecio(sugerencia.precio)}</s>
            {formatearPrecio(sugerencia.paga)}
          </p>
        </div>
      </div>
      <p className="mt-2.5 text-[14px] leading-snug text-tinta/75">{x.texto}</p>
      {igual && (
        <button type="button" onClick={sumar} disabled={sumando} className="btn-primario mt-3 min-h-[48px] w-full px-3 text-[13px]">
          {sumando ? t.sumando : `${t.igual} “${igual.texto}”`}
        </button>
      )}
      <Link href={`/grabados?pieza=${id}#armar`} onClick={cerrar} className={`${igual ? "btn-borde mt-2" : "btn-primario mt-3"} min-h-[48px] w-full px-3 text-[13px]`}>
        {igual ? x.ver : x.verSolo}
      </Link>
    </div>
  );
}
