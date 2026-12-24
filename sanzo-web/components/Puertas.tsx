import { getImageProps } from "next/image";
import Link from "next/link";
import { marcas as MARCAS, puertas } from "@/data/inicio";
import { sitio } from "@/data/products";

/** Inicio de Sanzo: una puerta por marca, a pantalla completa (Santi, 2026-12-22). En el celu van una abajo de la otra. */
export function Puertas() {
  const { titulo, boton, marcas } = puertas;
  return (
    <section data-fijo="" aria-labelledby="puertas-titulo" className="bg-tinta">
      <h1 id="puertas-titulo" className="sr-only">
        {titulo}
      </h1>
      <ul className="grid gap-px md:grid-cols-2 lg:grid-cols-4">
        {marcas.map((m, i) => {
          const marca = MARCAS.find((x) => x.href === m.link);
          const cerrada = !!marca?.cerrada;
          const dibujo = (m.logo ?? marca?.logo)!;
          const logo = `url(${dibujo.src})`;
          // Cerrada: se ve igual, pero no lleva a ningún lado.
          // `Link` cambia de página sin recargar: así la o del logo se transforma en la de la marca.
          const Puerta = cerrada ? "div" : m.mensaje ? "a" : Link;
          const destino = m.mensaje ? { href: `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(m.mensaje)}`, target: "_blank", rel: "noopener noreferrer" } : { href: m.link };
          return (
          <li key={m.link}>
            <Puerta {...((cerrada ? {} : destino) as { href: string })} aria-label={`Sanzo ${m.apellido}. ${m.texto}`} className="group relative block h-[calc((100svh-6.5rem)/4)] min-h-[186px] md:h-[calc((100svh-6.5rem)/2)] overflow-hidden text-crema lg:h-[calc(100svh-6.5rem)] lg:min-h-[540px]">
              <Foto {...m} />
              <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-tr from-tinta/95 via-tinta/40 to-transparent lg:bg-gradient-to-t lg:from-tinta/90 lg:via-tinta/25" />
              {m.cartel && <span className="absolute left-5 top-4 rounded-full bg-crema px-3 py-1 text-[13px] text-tinta lg:left-auto lg:right-6 lg:top-6">{m.cartel}</span>}
              <span data-entra="" className="absolute inset-x-0 bottom-0 flex animate-entrada items-end justify-between gap-4 p-5 lg:flex-col lg:items-center lg:gap-0 lg:p-6 lg:pb-10 lg:text-center" style={{ animationDelay: `${i * 90}ms` }}>
                <span className="block lg:flex lg:flex-col lg:items-center">
                  {/* Manda el nombre de cada marca: de lejos se tiene que saber cuál es cuál (Santi). El logo de cada marca, con su dibujo en la o, en claro (la imagen usada como recorte). */}
                  <span aria-hidden="true" className="block w-[104px] bg-crema lg:w-[176px]" style={{ aspectRatio: `${dibujo.ancho} / ${dibujo.alto}`, maskImage: logo, WebkitMaskImage: logo, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" }} />
                  <span aria-hidden="true" className="mt-1.5 block text-[2.25rem] font-medium leading-none lg:mt-3 lg:text-[clamp(2.9rem,4.15vw,4.9rem)]">
                    {m.apellido}
                  </span>
                  <span className="mt-2 block max-w-[15.5rem] text-[15px] leading-snug lg:mt-4 lg:max-w-none lg:text-[18px]">{m.texto}</span>
                </span>
                {!cerrada && <span className="mb-0.5 inline-flex min-h-[42px] flex-none items-center rounded-full bg-crema px-5 text-[14px] text-tinta transition-colors duration-300 group-hover:bg-marron group-hover:text-crema lg:mt-7 lg:min-h-[50px] lg:px-9 lg:text-[16px]">
                  {m.boton ?? boton}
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
  const comun = { alt: "", fill: true, sizes: "(min-width: 1024px) 26vw, (min-width: 768px) 50vw, 100vw" } as const;
  const pc = getImageProps({ ...comun, src: foto }).props;
  const { style, ...celu } = getImageProps({ ...comun, src: fotoCelu, priority: true }).props;
  return (
    <picture>
      <source media="(min-width: 1024px)" srcSet={pc.srcSet} sizes={pc.sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- props de next/image */}
      <img
        {...celu}
        className="object-cover [object-position:var(--celu)] transition-transform duration-[1200ms] ease-suave lg:[object-position:var(--pc)] lg:group-hover:scale-[1.04]"
        style={{ ...style, "--celu": encuadreCelu, "--pc": encuadre } as React.CSSProperties}
      />
    </picture>
  );
}
