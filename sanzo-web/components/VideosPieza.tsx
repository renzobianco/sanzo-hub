"use client";

import Image from "next/image";
import { useRef } from "react";
import { videosReales } from "@/data/products";
import { useCerca } from "./tresd/useCerca";
import { VideoProducto } from "./VideoProducto";

/**
 * Videos reales de cada pieza (`videosReales` en data/products.ts). Mientras no haya, en la versión de prueba se ven los lugares
 * con el símbolo de video, y en la web publicada la sección no aparece (Santi, 2026-12-23: "poné un símbolo y después te lo pasamos").
 */
export function VideosPieza({ id, nombre, foto, enPrueba = false }: { id: string; nombre: string; foto: string; enPrueba?: boolean }) {
  const seccion = useRef<HTMLElement>(null);
  const cerca = useCerca(seccion);
  const videos = videosReales[id] ?? [];
  if (!videos.length && !enPrueba) return null;
  return (
    <section ref={seccion} aria-labelledby="videos-titulo" className="mx-auto max-w-5xl px-4 pt-14 md:px-8 md:pt-20">
      <h2 id="videos-titulo" className="titulo-seccion mb-6 text-center md:mb-10">
        {nombre} en video
      </h2>
      <ul className="grid grid-cols-3 gap-2.5 md:gap-5">
        {videos.length
          ? videos.map((v) => (
              <li key={v} className="aspect-[9/16] overflow-hidden rounded-[0.9rem] bg-lino md:rounded-[1.1rem]">
                <VideoProducto src={v} activo={cerca} />
              </li>
            ))
          : ["35% 50%", "50% 50%", "65% 50%"].map((encuadre) => (
              <li key={encuadre} className="relative aspect-[9/16] overflow-hidden rounded-[0.9rem] bg-lino md:rounded-[1.1rem]">
                <Image src={foto} alt="" fill sizes="(min-width: 768px) 320px, 33vw" className="object-cover" style={{ objectPosition: encuadre }} />
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-tinta/25 text-center text-[12px] text-crema md:text-[14px]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-crema/90 text-tinta md:h-16 md:w-16">
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="ml-0.5 h-5 w-5 fill-current md:h-6 md:w-6">
                      <path d="M3 1.5v13l11-6.5z" />
                    </svg>
                  </span>
                  Falta el video
                </span>
              </li>
            ))}
      </ul>
    </section>
  );
}
