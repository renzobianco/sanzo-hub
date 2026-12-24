import { clientes, resenasGoogle, resenasWhatsapp } from "@/data/products";
import { Estrellas, LogoGoogle } from "./Estrellas";

/** Reseñas reales de Google que nombran a este producto (`producto` en data/products.ts → resenasGoogle). */
function resenasDe(id: string) {
  return resenasGoogle.respaldo.resenas.filter((r) => "producto" in r && r.producto === id && !resenasGoogle.ocultarAutores.includes(r.autor));
}

/** "5,0": el promedio de la ficha de sanzo en Google. */
export const puntajeGoogle = resenasGoogle.respaldo.promedio.toFixed(1).replace(".", ",");

/** ¿Hay opiniones propias de este producto? */
export const hayResenas = (id: string) => resenasDe(id).length + resenasWhatsapp.filter((r) => r.producto === id).length > 0;

/**
 * Cuántos se pidieron, si es un número real (`clientes.pedidos`): dice más que la nota de Google (Santi, 2026-12-23).
 * Sin ese número, las estrellas de sanzo en Google. Es la nota de la tienda, no del producto: por producto son pocas y parecía que había comprado uno solo.
 * `completa`: con la cantidad de reseñas (en la ficha y el kit, donde hay lugar).
 */
export function ValoracionProducto({ id, completa = false, className = "" }: { id: string; completa?: boolean; className?: string }) {
  const pedidos = clientes.pedidos[id];
  if (pedidos) return <span className={`block text-[13px] text-marron ${className}`}>{pedidos}</span>;
  return (
    <span className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-tinta/65 ${className}`}>
      <Estrellas valor={resenasGoogle.respaldo.promedio} tamano={13} />
      <span className="whitespace-nowrap">
        {puntajeGoogle} {completa ? `· ${resenasGoogle.respaldo.cantidad} reseñas de sanzo en Google` : "en Google"}
      </span>
    </span>
  );
}

/** Lo que escribieron, con link a la ficha de Google. `grilla`: en columnas en la compu. Sin `id`, las más nuevas de la tienda. `minimo`: si las del producto son menos, se completa con las de la tienda. */
export function ResenasProducto({ id, titulo = "Lo que dicen de sanzo", grilla = false, minimo = 0, className = "" }: { id?: string; titulo?: string; minimo?: number; grilla?: boolean; className?: string }) {
  const tienda = resenasGoogle.respaldo.resenas.filter((r) => r.texto && !resenasGoogle.ocultarAutores.includes(r.autor));
  const suyas = id ? resenasDe(id) : tienda.slice(0, 6);
  const lista = [...suyas, ...tienda.filter((r) => !suyas.includes(r) && !("producto" in r)).slice(0, Math.max(0, minimo - suyas.length))];
  const chats = id ? resenasWhatsapp.filter((r) => r.producto === id) : [];
  if (lista.length + chats.length === 0) return null;
  return (
    <div className={className}>
      <h3 className={grilla ? "titulo-seccion mb-8 text-center md:mb-12" : "eyebrow mb-3"}>{titulo}</h3>
      <ul className={grilla ? "flex flex-wrap justify-center gap-3 md:gap-4" : "space-y-3"}>
        {chats.map((r) => (
          <li key={r.nombre + r.texto} className={`rounded-2xl bg-lino p-5 ${grilla ? "w-full md:w-[calc(33.33%-0.75rem)]" : ""}`}>
            <span className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[14px]">{r.nombre}</span>
              <span className="text-[12px] text-tinta/65">por WhatsApp</span>
            </span>
            <p className="mt-2 text-[15px] leading-relaxed text-tinta/85">“{r.texto}”</p>
          </li>
        ))}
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
