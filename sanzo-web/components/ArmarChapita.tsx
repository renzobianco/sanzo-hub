"use client";

import Image from "next/image";
import { useState } from "react";
import { grabados } from "@/data/inicio";
import { chapita, ofertaChapita, sitio } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";
import { useCarrito } from "./carrito/CarritoProvider";
import { VistaChapita } from "./carrito/OfertaChapita";
import { CuandoLlega } from "./CuandoLlega";

/** La chapita grabada adelante y atrás, con las fotos reales de cada forma. El botón abre el personalizador de siempre. */
export function ArmarChapita() {
  const { pedirGrabado, agregar, abrir } = useCarrito();
  const formas = ofertaChapita.tipos.filter((t) => !t.agotado);
  const [forma, setForma] = useState(formas.find((t) => t.id === "Placa")?.id ?? formas[0].id);
  const { previa, titulo, bajada, boton, otra, otraLink, otraMensaje, ejemplo } = grabados.dosLados;
  const letra = "jost";

  const armar = () =>
    pedirGrabado((grabado, imagen, imagenAtras) => {
      agregar(chapita.id, grabado, { abrir: false, imagen, imagenAtras });
      abrir();
    });

  return (
    <section id="armar" aria-labelledby="armar-titulo" className="scroll-mt-16 border-t border-tinta/10 px-4 py-16 md:px-8 md:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[1.2fr_1fr] md:gap-16">
        <div className="rounded-[1.4rem] bg-lino px-4 pb-6 pt-8 md:px-8">
          <div className="grid grid-cols-2 gap-2 [--alto-vista:17rem] md:[--alto-vista:24rem]">
            {(["Adelante", "Atrás"] as const).map((cara) => (
              <div key={cara} className="flex flex-col items-center gap-4">
                <div className="flex h-[17rem] w-full items-center justify-center md:h-[24rem]">
                  <VistaChapita
                    tipo={forma}
                    atras={cara === "Atrás"}
                    imagenTipo=""
                    nombre={cara === "Atrás" ? ejemplo.atras : ejemplo.nombre}
                    telefono={cara === "Atrás" ? ejemplo.telefono : ""}
                    letra={letra}
                    tamLetra={1.2}
                  />
                </div>
                <span className="text-[13px] text-tinta/65">{cara}</span>
              </div>
            ))}
          </div>
          <div className="mt-6 flex justify-center gap-2" role="radiogroup" aria-label="Forma de la chapita">
            {formas.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={forma === t.id}
                onClick={() => setForma(t.id)}
                className={`flex w-24 flex-col items-center gap-1.5 rounded-xl border py-2.5 text-[12px] transition-colors ${forma === t.id ? "border-tinta bg-crema" : "border-tinta/20"}`}
              >
                <span className="relative block h-11 w-11">
                  <Image src={t.recorte.src} alt="" fill sizes="44px" className="object-contain" />
                </span>
                {t.texto}
              </button>
            ))}
          </div>
        </div>

        <div className="text-center md:text-left">
          <p className="eyebrow">{previa}</p>
          <h2 id="armar-titulo" className="titulo-seccion mt-3">
            {titulo}
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-tinta/75 md:text-base">{bajada}</p>
          {chapita.precio !== null && (
            <p className="mt-6 text-3xl font-light tracking-wide">
              {formatearPrecio(chapita.precio)}
              {ofertaChapita.tresPorDos.activa && <span className="mt-1.5 block text-[14px] tracking-normal text-marron">{ofertaChapita.tresPorDos.aviso}</span>}
            </p>
          )}
          <button type="button" onClick={armar} data-no-tapar className="btn-primario mt-6 w-full py-4 text-sm">
            {boton}
          </button>
          <CuandoLlega className="mt-4 text-left" />
          <p className="mt-6 text-[14px] text-tinta/70">
            {otra}{" "}
            <a
              href={`https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(otraMensaje)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-marron underline underline-offset-4"
            >
              {otraLink}
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}
