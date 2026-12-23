import { clientes, resenasGoogle } from "@/data/products";
import { Estrellas, LogoGoogle } from "./Estrellas";

/** Reseñas reales de Google que nombran a este producto (`producto` en data/products.ts → resenasGoogle). */
function resenasDe(id: string) {
  return resenasGoogle.respaldo.resenas.filter((r) => "producto" in r && r.producto === id && !resenasGoogle.ocultarAutores.includes(r.autor));
}

/** "5,0": el promedio de la ficha de sanzo en Google. */
export const puntajeGoogle = resenasGoogle.respaldo.promedio.toFixed(1).replace(".", ",");

/**
 * Estrellas de sanzo en Google, debajo del nombre del producto, y cuántos se pidieron si es un número real (`clientes.pedidos`).
 * Es la nota de la tienda, no del producto: por producto son pocas y parecía que había comprado uno solo (Santi, 2026-12-23).
 * `completa`: con la cantidad de reseñas (en la ficha y el kit, donde hay lugar).
 */
export function ValoracionProducto({ id, completa = false, className = "" }: { id: string; completa?: boolean; className?: string }) {
  const pedidos = clientes.pedidos[id];
  return (
    <span className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-tinta/65 ${className}`}>
      <Estrellas valor={resenasGoogle.respaldo.promedio} tamano={13} />
      <span className="whitespace-nowrap">
        {puntajeGoogle} {completa ? `· ${resenasGoogle.respaldo.cantidad} reseñas de sanzo en Google` : "en Google"}
      </span>
      {pedidos && <span className="whitespace-nowrap text-marron">{pedidos}</span>}
    </span>
  );
}

/** Una frase de un cliente real, del tamaño de una tarjeta: va intercalada entre los productos. */
export function FraseCliente({ autor, id }: { autor: string; id?: string }) {
  const r = resenasGoogle.respaldo.resenas.find((x) => x.autor === autor);
  if (!r) return null;
  return (
    <figure className="flex h-full flex-col justify-center rounded-[0.9rem] bg-lino p-4 md:p-7">
      {id && clientes.pedidos[id] && <p className="mb-3 text-[26px] font-light leading-none text-marron md:text-4xl">{clientes.pedidos[id]}</p>}
      <Estrellas valor={r.estrellas} tamano={14} />
      <blockquote className="mt-3 text-[15px] leading-relaxed md:text-[18px]">“{r.texto}”</blockquote>
      <figcaption className="mt-4 flex items-center gap-2 text-[13px] text-tinta/65">
        <LogoGoogle className="h-4 w-4 shrink-0" />
        {r.autor}
      </figcaption>
    </figure>
  );
}

/** Lo que escribieron, con link a la ficha de Google. `grilla`: en columnas en la compu. Sin `id`, las más nuevas de la tienda. `minimo`: si las del producto son menos, se completa con las de la tienda. */
export function ResenasProducto({ id, titulo = "Lo que dicen de sanzo", grilla = false, minimo = 0, className = "" }: { id?: string; titulo?: string; minimo?: number; grilla?: boolean; className?: string }) {
  const tienda = resenasGoogle.respaldo.resenas.filter((r) => r.texto && !resenasGoogle.ocultarAutores.includes(r.autor));
  const suyas = id ? resenasDe(id) : tienda.slice(0, 6);
  const lista = [...suyas, ...tienda.filter((r) => !suyas.includes(r) && !("producto" in r)).slice(0, Math.max(0, minimo - suyas.length))];
  if (lista.length === 0) return null;
  return (
    <div className={className}>
      <h3 className={grilla ? "titulo-seccion mb-8 text-center md:mb-12" : "eyebrow mb-3"}>{titulo}</h3>
      <ul className={grilla ? "flex flex-wrap justify-center gap-3 md:gap-4" : "space-y-3"}>
        {lista.map((r) => (
          <li key={r.autor} className={`rounded-2xl bg-lino p-5 ${grilla ? "w-full md:w-[calc(33.33%-0.75rem)]" : ""}`}>
            <span className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[14px]">{r.autor}</span>
              <Estrellas valor={r.estrellas} tamano={12} />
              <LogoGoogle className="h-4 w-4 shrink-0" />
            </span>
            <p className="mt-2 text-[15px] leading-relaxed text-tinta/85">“{r.texto}”</p>
          </li>
        ))}
      </ul>
      <a
        href={`https://search.google.com/local/reviews?placeid=${resenasGoogle.placeId}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`mt-4 block py-2 text-[13px] text-marron underline underline-offset-4 ${grilla ? "text-center" : ""}`}
      >
        {resenasGoogle.verTodas}
      </a>
    </div>
  );
}
