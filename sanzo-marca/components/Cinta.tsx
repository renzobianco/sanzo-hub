import { cinta } from "@/data/marcas";

/** Cinta de palabras que pasa despacio. Con movimiento reducido queda quieta. */
export function Cinta() {
  const palabras = [...cinta, ...cinta];
  return (
    <div className="overflow-hidden border-y border-tinta/10 bg-lino/60 py-4" aria-hidden>
      <div className="flex w-max animate-cinta gap-10 whitespace-nowrap text-[11px] uppercase tracking-amplio text-tinta/60">
        {[...palabras, ...palabras].map((p, i) => (
          <span key={i} className="flex items-center gap-10">
            {p}
            <span className="h-1 w-1 rounded-full bg-marron/60" />
          </span>
        ))}
      </div>
    </div>
  );
}
