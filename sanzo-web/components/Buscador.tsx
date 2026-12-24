"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { buscador as t, buscar, buscarPaginas, buscarPreguntas, populares, type Hallazgo } from "@/data/buscador";
import { sitio } from "@/data/products";
import { trabarScroll } from "@/lib/scroll";
import { IconoCerrar, IconoLupa } from "./Iconos";

/**
 * Buscador (Santi, 2026-12-23): baja desde arriba y va mostrando los productos, con foto, mientras escriben.
 * Las palabras con las que se encuentra cada cosa están en data/buscador.ts.
 */
export function Buscador({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const router = useRouter();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [texto, setTexto] = useState("");
  const pedido = useDeferredValue(texto.trim());

  useEffect(() => {
    const d = dialogo.current;
    if (!abierto || !d) return;
    d.showModal();
    const liberar = trabarScroll();
    return () => {
      liberar();
      d.close();
    };
  }, [abierto]);

  const hallados = buscar(pedido);
  const dudas = buscarPreguntas(pedido);
  const paginas = buscarPaginas(pedido);
  const nada = !!pedido && !hallados.length && !paginas.length && !dudas.length;
  const lista = (cosas: Hallazgo[]) => (
    <ul className="grid gap-1 md:grid-cols-2 md:gap-x-6">
      {cosas.map((h) => (
        <li key={h.id}>
          {/* Link común: así abre bien la ficha, el combo o la pieza aunque ya estén en esa página. */}
          <Link href={h.link} onClick={onCerrar} className="-mx-2 flex items-center gap-4 rounded-2xl p-2 transition-colors hover:bg-lino focus-visible:bg-lino">
            <span className="relative block h-[72px] w-[72px] shrink-0 overflow-hidden rounded-[0.8rem] bg-lino">
              <Image src={h.foto} alt="" fill sizes="72px" className="object-cover" />
            </span>
            <span className="min-w-0">
              <span className="block text-[17px] leading-tight">{h.nombre}</span>
              <span className="mt-0.5 block text-[14px] text-tinta/70">{h.detalle}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <dialog
      ref={dialogo}
      aria-label="Buscar"
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      onClick={(e) => e.target === e.currentTarget && onCerrar()}
      className="m-0 h-fit max-h-[100dvh] min-h-[100dvh] w-full max-w-none overflow-y-auto overscroll-contain bg-crema p-0 normal-case text-tinta backdrop:bg-tinta/45 md:max-h-[85dvh] md:min-h-0 md:rounded-b-[1.4rem]"
    >
      {abierto && (
        <div className="mx-auto max-w-3xl animate-entrada px-4 pb-8 md:px-8 md:pb-10">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              // Enter: va al primero.
              const primero = buscar(texto)[0] ?? buscarPaginas(texto)[0];
              if (primero) {
                onCerrar();
                router.push(primero.link);
              }
            }}
            className="sticky top-0 z-10 flex items-center gap-3 border-b border-tinta bg-crema py-3 md:py-5"
          >
            <IconoLupa className="shrink-0" />
            <input
              autoFocus
              type="search"
              enterKeyHint="search"
              autoComplete="off"
              aria-label={t.placeholder}
              placeholder={t.placeholder}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              className="h-11 min-w-0 flex-1 appearance-none bg-transparent text-[19px] font-light outline-none placeholder:text-tinta/55 md:text-[24px] [&::-webkit-search-cancel-button]:hidden"
            />
            {texto && (
              <button
                type="button"
                onClick={(e) => {
                  setTexto("");
                  e.currentTarget.form?.querySelector("input")?.focus();
                }}
                className="min-h-[44px] px-1 text-[14px] text-marron underline underline-offset-4"
              >
                {t.borrar}
              </button>
            )}
            <button type="button" onClick={onCerrar} aria-label="Cerrar" className="-mr-2 p-2.5">
              <IconoCerrar />
            </button>
          </form>
          <div aria-live="polite" className="pt-5">
            {!pedido && (
              <>
                <h2 className="mb-2 text-[14px] text-marron">{t.populares}</h2>
                {lista(populares)}
              </>
            )}
            {paginas.map((p) => (
              <Link key={p.link} href={p.link} onClick={onCerrar} className="mb-2 flex min-h-[52px] items-center justify-between gap-4 rounded-2xl bg-lino px-4 text-[17px]">
                {p.nombre}
                <svg aria-hidden="true" viewBox="0 0 8 14" className="h-3 w-2 fill-none stroke-current stroke-[1.4]">
                  <path d="m1 1 6 6-6 6" />
                </svg>
              </Link>
            ))}
            {hallados.length > 0 && lista(hallados)}
            {dudas.length > 0 && (
              <div className={hallados.length ? "mt-6" : ""}>
                <h2 className="mb-2 text-[14px] text-marron">{t.preguntas}</h2>
                {dudas.map((d) => (
                  <div key={d.pregunta} className="border-t border-tinta/10 py-3">
                    <h3 className="text-[16px]">{d.pregunta}</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-tinta/75">{d.respuesta}</p>
                  </div>
                ))}
              </div>
            )}
            {nada && (
              <div className="py-4 text-center">
                <p className="text-[18px]">
                  {t.nada} “{pedido}”
                </p>
                <p className="mt-1 text-[15px] text-tinta/75">{t.ayuda}</p>
                <a
                  href={`https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(`Hola sanzo! Estoy buscando: ${pedido}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-borde mx-auto mt-5 px-6 py-3.5 text-[13px]"
                >
                  {t.whatsapp}
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
