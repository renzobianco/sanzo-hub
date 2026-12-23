import { Palabras } from "./Palabras";
import { vitrinaIndividuales } from "@/data/products";
import { TarjetaProducto } from "./TarjetaProducto";
import { Reveal } from "./Reveal";

export function SeccionProductos() {
  return (
    <section id="productos" aria-labelledby="productos-titulo" className="bg-crema py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <Reveal className="mb-10 text-center md:mb-14">
          <p className="eyebrow">Pieza por pieza</p>
          <h2 id="productos-titulo" className="titulo-seccion mt-3">
            <Palabras texto="Individuales" />
          </h2>
        </Reveal>

        <ul className="grid grid-cols-2 gap-x-3 gap-y-10 md:grid-cols-3 md:gap-x-6 md:gap-y-14">
          {vitrinaIndividuales.map((p, i) => (
            // En el celu son dos por fila: la última, sola, va centrada.
            <li key={p.id} className="last:odd:col-span-2 last:odd:mx-auto last:odd:w-[calc(50%-0.375rem)] md:last:odd:col-span-1 md:last:odd:w-full">
              <Reveal delay={(i % 3) * 80} className="group flex h-full flex-col">
                <TarjetaProducto producto={p} />
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
