"use client";

import { useState } from "react";
import { noTeLoPierdas } from "@/data/inicio";
import { useInstagram } from "@/lib/instagram";

/**
 * "¡No te lo pierdas!", abajo de todo del inicio (como miradaselementales.com, Renzo 2026-12-22).
 * El mail lo guarda /api/suscribir.
 */
export function NoTeLoPierdas() {
  const { titulo, texto, boton, enviando, listo, error } = noTeLoPierdas;
  const [estado, setEstado] = useState<"" | "enviando" | "listo" | "error">("");
  const ig = useInstagram();

  async function mandar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (estado === "enviando") return;
    const datos = Object.fromEntries(new FormData(e.currentTarget));
    setEstado("enviando");
    try {
      const res = await fetch("/api/suscribir", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos) });
      setEstado(res.ok ? "listo" : "error");
    } catch {
      setEstado("error");
    }
  }

  return (
    <section aria-labelledby="no-te-lo-pierdas" className="bg-tinta px-4 py-14 text-crema md:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="no-te-lo-pierdas" className="text-[1.7rem] font-normal uppercase tracking-[0.12em] md:text-4xl">
          {titulo}
        </h2>
        <p className="mt-3 text-[15px] text-crema/80 md:text-base">{texto}</p>
        {estado === "listo" ? (
          <p role="status" className="mt-8 text-[15px]">
            {listo}{" "}
            {ig && (
              <a href={`https://www.instagram.com/${ig}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                @{ig}
              </a>
            )}
          </p>
        ) : (
          <form
            className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row"
            onSubmit={mandar}
          >
            <label htmlFor="mail-novedades" className="sr-only">
              Tu mail
            </label>
            <input
              id="mail-novedades"
              name="email"
              maxLength={160}
              type="email"
              required
              autoComplete="email"
              placeholder="Tu mail"
              className="min-h-[48px] flex-1 rounded-full border border-crema/40 bg-transparent px-5 text-base text-crema placeholder:text-crema/50 focus:border-crema focus:outline-none"
            />
            {/* Trampa para robots: una persona no la ve. */}
            <input type="text" name="empresa" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            <button type="submit" disabled={estado === "enviando"} className="min-h-[48px] rounded-full bg-marron px-7 text-base text-crema transition-colors hover:bg-crema hover:text-tinta">
              {estado === "enviando" ? enviando : boton}
            </button>
          </form>
        )}
        {estado === "error" && (
          <p role="alert" className="mt-4 text-[15px]">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
