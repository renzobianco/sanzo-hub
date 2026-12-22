"use client";

import { useState } from "react";
import { noTeLoPierdas } from "@/data/inicio";
import { sitio } from "@/data/products";

/**
 * "¡No te lo pierdas!", abajo de todo del inicio (como miradaselementales.com, Renzo 2026-12-22).
 * Todavía no hay dónde guardar los mails: al mandar no se guarda nada y se muestra `aviso`.
 */
export function NoTeLoPierdas() {
  const { titulo, texto, boton, aviso } = noTeLoPierdas;
  const [enviado, setEnviado] = useState(false);
  const ig = sitio.redes.instagram;
  return (
    <section aria-labelledby="no-te-lo-pierdas" className="bg-tinta px-4 py-14 text-crema md:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="no-te-lo-pierdas" className="text-[1.7rem] font-normal uppercase tracking-[0.12em] md:text-4xl">
          {titulo}
        </h2>
        <p className="mt-3 text-[15px] text-crema/80 md:text-base">{texto}</p>
        {enviado ? (
          <p role="status" className="mt-8 text-[15px]">
            {aviso}{" "}
            {ig && (
              <a href={`https://www.instagram.com/${ig}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                @{ig}
              </a>
            )}
          </p>
        ) : (
          <form
            className="mx-auto mt-8 flex max-w-md flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              setEnviado(true);
            }}
          >
            <label htmlFor="mail-novedades" className="sr-only">
              Tu mail
            </label>
            <input
              id="mail-novedades"
              type="email"
              required
              autoComplete="email"
              placeholder="Tu mail"
              className="min-h-[48px] flex-1 rounded-full border border-crema/40 bg-transparent px-5 text-base text-crema placeholder:text-crema/50 focus:border-crema focus:outline-none"
            />
            <button type="submit" className="min-h-[48px] rounded-full bg-marron px-7 text-base text-crema transition-colors hover:bg-crema hover:text-tinta">
              {boton}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
