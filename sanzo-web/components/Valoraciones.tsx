import { resenasGoogle } from "@/data/products";
import { Estrellas, LogoGoogle } from "./Estrellas";

/** Reseñas reales de Google que nombran a este producto (`producto` en data/products.ts → resenasGoogle). */
function resenasDe(id: string) {
  return resenasGoogle.respaldo.resenas.filter((r) => "producto" in r && r.producto === id && !resenasGoogle.ocultarAutores.includes(r.autor));
}

/** Estrellas y cantidad, debajo del nombre del producto. Sin reseñas que lo nombren, no aparece. */
export function ValoracionProducto({ id, className = "" }: { id: string; className?: string }) {
  const lista = resenasDe(id);
  if (lista.length === 0) return null;
  const promedio = lista.reduce((s, r) => s + r.estrellas, 0) / lista.length;
  return (
    <span className={`flex items-center gap-2 text-[12px] text-tinta/65 ${className}`}>
      <Estrellas valor={promedio} tamano={13} />
      {lista.length} {lista.length === 1 ? "reseña" : "reseñas"}
    </span>
  );
}

/** Lo que escribieron, con link a la ficha de Google. `grilla`: en columnas en la compu. Sin `id`, las más nuevas de la tienda. */
export function ResenasProducto({ id, titulo = "Lo que dicen", grilla = false, className = "" }: { id?: string; titulo?: string; grilla?: boolean; className?: string }) {
  const lista = id ? resenasDe(id) : resenasGoogle.respaldo.resenas.filter((r) => r.texto && !resenasGoogle.ocultarAutores.includes(r.autor)).slice(0, 6);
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
