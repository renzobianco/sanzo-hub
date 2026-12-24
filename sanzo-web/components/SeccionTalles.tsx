"use client";

import { useState } from "react";
import { guiaTalles } from "@/data/products";

type Medida = "pecho" | "cuello";

/** Talles en los que entra esa medida (vacía → todos). */
function talles(medida: Medida, cm: number | null) {
  return guiaTalles.filas.filter((f) => cm === null || (cm >= f.rango[medida][0] && cm <= f.rango[medida][1])).map((f) => f.talle);
}

const aNumero = (s: string) => {
  const n = Number(s.replace(",", "."));
  return s.trim() && n > 0 ? n : null;
};

/** Apartado de talles (Santi, 2026-12-22): con el pecho y el cuello, o tocando una raza, dice el talle. Textos en guiaTalles.buscador. */
export function SeccionTalles() {
  const t = guiaTalles.buscador;
  const [medidas, setMedidas] = useState<Record<Medida, string>>({ pecho: "", cuello: "" });
  const [raza, setRaza] = useState("");

  const pecho = aNumero(medidas.pecho);
  const cuello = aNumero(medidas.cuello);
  // Recién se responde con dos cifras: con "4" de "45" todavía está escribiendo.
  const listo = (pecho !== null && pecho >= 10) || (cuello !== null && cuello >= 10);
  const porPecho = talles("pecho", pecho);
  const porCuello = talles("cuello", cuello);
  const entran = porPecho.filter((x) => porCuello.includes(x));

  let talle = "";
  let explica = "";
  if (raza) {
    talle = guiaTalles.porRaza.grupos.find((g) => g.razas.includes(raza))?.talle ?? "";
    explica = `${raza}. ${guiaTalles.porRaza.aviso}`;
  } else if (listo) {
    // Entra en los dos: el más grande, así tiene margen.
    talle = entran[entran.length - 1] ?? "";
    explica = entran.length > 1 ? t.entreDos : entran.length === 1 ? t.justo : porPecho.length && porCuello.length ? t.distinto : t.fuera;
  }

  const campo = (m: Medida, etiqueta: string, ayuda: string) => (
    <div>
      <label htmlFor={`talle-${m}`} className="etiqueta">
        {etiqueta}
      </label>
      <div className="relative">
        <input
          id={`talle-${m}`}
          className="campo pr-12"
          inputMode="decimal"
          maxLength={5}
          placeholder={m === "pecho" ? "Ej. 48" : "Ej. 38"}
          value={medidas[m]}
          onChange={(e) => {
            setRaza("");
            setMedidas((x) => ({ ...x, [m]: e.target.value }));
          }}
          aria-describedby={`talle-${m}-ayuda`}
        />
        <span aria-hidden="true" className="absolute inset-y-0 right-4 flex items-center text-[14px] text-tinta/70">
          cm
        </span>
      </div>
      <p id={`talle-${m}-ayuda`} className="mt-1.5 text-[13px] text-tinta/70">
        {ayuda}
      </p>
    </div>
  );

  return (
    <section id="talles" aria-labelledby="talles-titulo" className="scroll-mt-16 bg-crema px-4 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-5xl">
        <div className="mb-10 text-center md:mb-14">
          <p className="eyebrow">{t.previa}</p>
          <h2 id="talles-titulo" className="titulo-seccion mt-3">
            {t.titulo}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] text-tinta/75 md:text-base">{t.bajada}</p>
        </div>

        <div className="grid gap-8 md:grid-cols-[1.2fr_1fr] md:gap-14">
          <div className="space-y-8">
            <div className="grid gap-5 sm:grid-cols-2">
              {campo("pecho", t.pecho, t.pechoAyuda)}
              {campo("cuello", t.cuello, t.cuelloAyuda)}
            </div>
            <div>
              <p className="etiqueta">{guiaTalles.porRaza.bajada}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {guiaTalles.porRaza.grupos.flatMap((g) =>
                  g.razas.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={raza === r}
                      onClick={() => {
                        setRaza(raza === r ? "" : r);
                        setMedidas({ pecho: "", cuello: "" });
                      }}
                      className={`min-h-[40px] rounded-full border px-4 text-[14px] transition-colors ${raza === r ? "border-tinta bg-tinta text-crema" : "border-tinta/25 hover:border-tinta"}`}
                    >
                      {r}
                    </button>
                  )),
                )}
              </div>
              <p className="mt-3 text-[13px] text-tinta/70">{guiaTalles.porRaza.fuera}</p>
            </div>
          </div>

          <div role="status" className="flex min-h-[15rem] flex-col items-center justify-center rounded-[1.4rem] bg-tinta px-6 py-8 text-center text-crema">
            {talle ? (
              <>
                <p className="text-[14px] text-crema/70">Su talle es</p>
                <p className="mt-1 text-[6rem] font-light leading-none">{talle}</p>
                <p className="mt-4 max-w-xs text-[15px] leading-snug text-crema/85">{explica}</p>
                <a href="#kit" className="btn-claro mt-6 px-8 py-3 text-[12px]">
                  {t.boton}
                </a>
              </>
            ) : explica ? (
              <p className="max-w-xs text-[17px] leading-snug">{explica}</p>
            ) : (
              <table className="w-full text-left text-[15px] md:text-[18px]">
                <thead>
                  <tr className="text-[13px] text-crema/60">
                    <th scope="col" className="pb-3 font-normal">Talle</th>
                    <th scope="col" className="pb-3 font-normal">Pecho</th>
                    <th scope="col" className="pb-3 font-normal">Cuello</th>
                  </tr>
                </thead>
                <tbody>
                  {guiaTalles.filas.map((f) => (
                    <tr key={f.talle} className="border-t border-crema/15">
                      <th scope="row" className="py-4 text-2xl font-light md:py-7 md:text-4xl">{f.talle}</th>
                      <td className="py-4">{f.pecho}</td>
                      <td className="py-4">{f.cuello}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        <ul className="mt-10 flex flex-col items-center gap-x-8 gap-y-1.5 text-[14px] text-tinta/70 md:flex-row md:justify-center">
          {[t.collar, t.gorra, t.piluso].map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
