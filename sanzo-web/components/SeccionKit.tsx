import { Rollito } from "./Rollito";
import { PiezaCirculo } from "./PiezaCirculo";
import { CuandoLlega } from "./CuandoLlega";
import { Palabras } from "./Palabras";
import { ComparacionCorta } from "./Comparacion";
import { comparaciones } from "@/data/comparaciones";
import { ValoracionProducto } from "./Valoraciones";
import { contadorKits, getProducto, kit, sitio } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";
import { AgregarAlCarrito } from "./AgregarAlCarrito";
import { AvisoRegaloKit } from "./AvisoRegaloKit";
import { GuiaTalles } from "./GuiaTalles";
import { KitGaleria } from "./KitGaleria";
import { Reveal } from "./Reveal";
import { VerContenidoAlMostrar } from "./meta/EventosMeta";

export function SeccionKit() {
  const { restantes, total } = contadorKits;
  // Lo que saldrían las piezas compradas sueltas (solo si todas tienen precio).
  const sueltos = kit.incluye.map((id) => getProducto(id)?.precio ?? null);
  const porSeparado = sueltos.every((p) => p !== null) ? sueltos.reduce<number>((a, p) => a + (p ?? 0), 0) : null;
  const ahorro = porSeparado !== null && kit.precio !== null ? porSeparado - kit.precio : 0;
  const piezas = kit.incluye.map((id) => getProducto(id)).filter((p) => !!p);
  // "Arnés, correa, collar, moño, bandana y poo bag"
  const nombres = piezas.map((p, i) => (i === 0 ? p.nombre : p.nombre.toLowerCase()));
  const listaPiezas = nombres.length > 1 ? `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}` : nombres.join("");
  const porcentaje = restantes === null ? 0 : Math.max(0, Math.min(100, (restantes / total) * 100));

  return (
    // Lino (distinto del crema del hero), sin tarjeta superpuesta: más corto.
    <section data-entra="" id="kit" aria-labelledby="kit-titulo" className="bg-lino pb-12 pt-8 md:py-16">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 md:grid-cols-[1.15fr_1fr] md:gap-16 md:px-8 lg:gap-24">
        <Reveal className="relative">
          {/* 4:5 como las fotos del kit (las polaroids con flechas no se cortan). */}
          <KitGaleria imagenes={kit.imagenes} video={kit.video} nombre={kit.nombre} etiqueta={kit.etiqueta} aspecto="aspect-[4/5]" />
        </Reveal>

        {/* Jerarquía: dato chico en marrón → nombre bien grande → precio → piezas → talle → comprar. */}
        <Reveal delay={120} className="flex flex-col pt-1 md:pt-6">
          {/* Sin "6 piezas" arriba del nombre (Renzo, 2026-11-27). */}
          {kit.envioGratis && <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-marron">Envío gratis</p>}
          <h2 id="kit-titulo" className="mt-2 text-[2.1rem] font-medium uppercase leading-[1.05] tracking-[0.1em] md:text-5xl">
            <Palabras texto={kit.nombre} />
          </h2>
          <ValoracionProducto id={kit.id} completa className="mt-4" />

          {kit.precio !== null && (
            <div className="mt-6">
              {/* Arriba, tachado, lo que sale por separado; abajo, grande, lo que se paga. */}
              {porSeparado !== null && ahorro > 0 && (
                <p className="mb-2 text-[13px] text-tinta/70">
                  {sitio.kit.porSeparado} <s className="decoration-tinta/60">{formatearPrecio(porSeparado)}</s>
                </p>
              )}
              <div data-no-tapar="" className="flex items-center justify-between gap-3">
                <p className="text-[2.75rem] font-medium leading-none tracking-tight">{formatearPrecio(kit.precio)}</p>
                {ahorro > 0 && (
                  <span className="whitespace-nowrap rounded-full bg-marron px-3 py-1.5 text-[12px] tracking-wide text-crema">
                    {sitio.kit.ahorro} {formatearPrecio(ahorro)}
                  </span>
                )}
              </div>
              <AvisoRegaloKit className="mt-4" />
            </div>
          )}

          {/* Las piezas en una sola fila chiquita + la lista en una línea. */}
          <ul className="mt-6 flex select-none gap-2 [-webkit-touch-callout:none]" aria-label={`Incluye ${kit.incluye.length} piezas`}>
            {piezas.map((p) => (
              <li key={p.id} className="relative aspect-square flex-1">
                <PiezaCirculo pieza={p} sizes="64px" className="absolute inset-0" />
                {p?.incluyeExtra && <Rollito texto={p.incluyeExtra} foto={p.incluyeExtraFoto} className="absolute inset-x-0 -bottom-1.5 z-10 mx-auto w-max" />}
              </li>
            ))}
          </ul>
          <p className="mt-4 select-none text-[13px] text-tinta/65">{listaPiezas}.</p>

          {restantes !== null && (
            <div className="mt-8">
              <p className="text-sm uppercase tracking-marca">
                Quedan <span className="text-marron">{restantes}</span> de {total} kits
              </p>
              <div
                className="mt-3 h-[3px] w-full bg-crema"
                role="progressbar"
                aria-label="Kits disponibles"
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={restantes}
              >
                <div className="h-full bg-marron transition-[width] duration-1000" style={{ width: `${porcentaje}%` }} />
              </div>
            </div>
          )}

          <div className="mt-7">
            <AgregarAlCarrito
              producto={kit}
              etiqueta={sitio.kit.boton}
              irAlCheckout
              compacto
              acento="fuerte"
              extraOpcion={kit.opcion?.nombre === "Talle" ? <GuiaTalles /> : null}
            />
            <CuandoLlega className="mt-4" />
            <ComparacionCorta datos={comparaciones.arnes} className="mt-5" />
          </div>
        </Reveal>
      </div>
      <VerContenidoAlMostrar productoId={kit.id} seccion="kit" />
    </section>
  );
}
