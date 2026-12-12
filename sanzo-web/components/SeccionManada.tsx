import Image from "next/image";
import { Palabras } from "./Palabras";
import { chapita, getProducto, ofertaChapita, sitio } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";
import { AgregarAlCarrito } from "./AgregarAlCarrito";
import { EfectivoChapita, GarantiaChapita } from "./GarantiaChapita";
import { KitGaleria } from "./KitGaleria";
import { Reveal } from "./Reveal";
import { VerContenidoAlMostrar } from "./meta/EventosMeta";

/**
 * Combo Manada (3 chapitas, 3x2) con el mismo peso que el kit (Santino, 2026-12-12: es lo que más se vende junto
 * con el kit). Mismo armado que la sección del kit: galería grande, nombre grande, precio, formas y comprar.
 * En la compu, la foto va a la derecha para alternar con el kit. Los anuncios de chapitas caen acá (/combos → #manada).
 */
export function SeccionManada() {
  const manada = getProducto("combo-manada");
  if (!manada || !manada.disponible || manada.precio === null) return null;
  const porSeparado = chapita.precio !== null ? chapita.precio * (manada.chapitas ?? 3) : null;
  const ahorro = porSeparado !== null ? porSeparado - manada.precio : 0;

  return (
    <section id="manada" aria-labelledby="manada-titulo" className="border-t border-tinta/10 bg-lino pb-12 pt-10 md:py-16">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 md:grid-cols-[1fr_1.15fr] md:gap-16 md:px-8 lg:gap-24">
        <Reveal className="relative md:order-2">
          <KitGaleria imagenes={manada.imagenes} nombre={manada.nombre} etiqueta={manada.etiqueta} aspecto="aspect-[4/5]" />
        </Reveal>

        <Reveal delay={120} className="flex flex-col pt-1 md:order-1 md:pt-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-marron">{ofertaChapita.tresPorDos.etiqueta} en chapitas</p>
          <h2 id="manada-titulo" className="mt-2 text-[2.1rem] font-medium uppercase leading-[1.05] tracking-[0.1em] md:text-5xl">
            <Palabras texto={manada.nombre} />
          </h2>

          <div className="mt-6">
            {porSeparado !== null && ahorro > 0 && (
              <p className="mb-2 text-[13px] text-tinta/50">
                {sitio.kit.porSeparado} <s className="decoration-tinta/60">{formatearPrecio(porSeparado)}</s>
              </p>
            )}
            <div className="flex items-center justify-between gap-3">
              <p className="text-[2.75rem] font-medium leading-none tracking-tight">{formatearPrecio(manada.precio)}</p>
              {ahorro > 0 && (
                <span className="whitespace-nowrap rounded-full bg-marron px-3 py-1.5 text-[12px] tracking-wide text-crema">
                  {sitio.kit.ahorro} {formatearPrecio(ahorro)}
                </span>
              )}
            </div>
          </div>

          <p className="mt-5 text-[14px] leading-relaxed text-tinta/75">{manada.descripcion}</p>

          {/* Las 4 formas, como las piezas del kit: una fila chiquita. */}
          <ul className="mt-5 flex select-none gap-2" aria-label="Formas de chapita">
            {ofertaChapita.tipos.map((t) => (
              <li key={t.id} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="relative block aspect-square w-full overflow-hidden rounded-full bg-crema">
                  <Image src={t.recorte.src} alt="" fill sizes="80px" className="object-contain p-2.5" />
                </span>
                <span className="text-[10px] uppercase tracking-[0.14em] text-tinta/60">{t.texto}</span>
              </li>
            ))}
          </ul>

          <GarantiaChapita className="mt-6" />
          <EfectivoChapita className="mt-2" />

          <div className="mt-7">
            <AgregarAlCarrito producto={manada} etiqueta="Armar mis 3 chapitas" compacto acento="fuerte" />
          </div>
        </Reveal>
      </div>
      <VerContenidoAlMostrar productoId={manada.id} seccion="manada" />
    </section>
  );
}
