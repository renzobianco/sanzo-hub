import { getImageProps } from "next/image";
import { marcas as MARCAS, puertas } from "@/data/inicio";

/** Inicio de Sanzo: una puerta por marca, a pantalla completa (Santi, 2026-12-22). En el celu van una abajo de la otra. */
export function Puertas() {
  const { titulo, boton, marcas } = puertas;
  return (
    <section data-fijo="" aria-labelledby="puertas-titulo" className="bg-tinta">
      <h1 id="puertas-titulo" className="sr-only">
        {titulo}
      </h1>
      <ul className="grid gap-px md:grid-cols-3">
        {marcas.map((m, i) => {
          const marca = MARCAS.find((x) => x.href === m.link)!;
          const cerrada = !!marca.cerrada;
          const logo = `url(${marca.logo.src})`;
          // Cerrada: se ve igual, pero no lleva a ningún lado.
          const Puerta = cerrada ? "div" : "a";
          return (
          <li key={m.link}>
            <Puerta {...(cerrada ? {} : { href: m.link })} aria-label={`Sanzo ${m.apellido}. ${m.texto}`} className="group relative block h-[calc((100svh-6.5rem)/3)] min-h-[205px] overflow-hidden text-crema md:h-[calc(100svh-6.5rem)] md:min-h-[540px]">
              <Foto {...m} />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-tr from-tinta/95 via-tinta/40 to-transparent md:bg-gradient-to-t md:from-tinta/90 md:via-tinta/25" />
              {m.cartel && <span className="absolute left-5 top-4 rounded-full bg-crema px-3 py-1 text-[13px] text-tinta md:left-auto md:right-6 md:top-6">{m.cartel}</span>}
              <span data-entra="" className="absolute inset-x-0 bottom-0 flex animate-entrada items-end justify-between gap-4 p-5 md:flex-col md:items-center md:gap-0 md:p-10 md:text-center" style={{ animationDelay: `${i * 90}ms` }}>
                <span className="block md:flex md:flex-col md:items-center">
                  {/* Manda el nombre de cada marca: de lejos se tiene que saber cuál es cuál (Santi). El logo de cada marca, con su dibujo en la o, en claro (la imagen usada como recorte). */}
                  <span aria-hidden="true" className="block w-[104px] bg-crema md:w-[176px]" style={{ aspectRatio: `${marca.logo.ancho} / ${marca.logo.alto}`, maskImage: logo, WebkitMaskImage: logo, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" }} />
                  <span aria-hidden="true" className="mt-1.5 block text-[2.5rem] font-medium leading-none md:mt-3 md:text-[clamp(3.2rem,5.6vw,6rem)]">
                    {m.apellido}
                  </span>
                  <span className="mt-2 block max-w-[15.5rem] text-[15px] leading-snug md:mt-4 md:max-w-none md:text-[18px]">{m.texto}</span>
                </span>
                {!cerrada && <span className="mb-0.5 inline-flex min-h-[42px] flex-none items-center rounded-full bg-crema px-5 text-[14px] text-tinta transition-colors duration-300 group-hover:bg-marron group-hover:text-crema md:mt-7 md:min-h-[50px] md:px-9 md:text-[16px]">
                  {boton}
                </span>}
              </span>
            </Puerta>
          </li>
          );
        })}
      </ul>
    </section>
  );
}

/** La vertical en la compu y la apaisada en el celu: el navegador baja una sola. */
function Foto({ foto, encuadre, fotoCelu, encuadreCelu }: (typeof puertas.marcas)[number]) {
  const comun = { alt: "", fill: true, sizes: "(min-width: 768px) 34vw, 100vw" } as const;
  const pc = getImageProps({ ...comun, src: foto }).props;
  const { style, ...celu } = getImageProps({ ...comun, src: fotoCelu, priority: true }).props;
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={pc.srcSet} sizes={pc.sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- props de next/image */}
      <img
        {...celu}
        className="object-cover [object-position:var(--celu)] transition-transform duration-[1200ms] ease-suave md:[object-position:var(--pc)] md:group-hover:scale-[1.04]"
        style={{ ...style, "--celu": encuadreCelu, "--pc": encuadre } as React.CSSProperties}
      />
    </picture>
  );
}
