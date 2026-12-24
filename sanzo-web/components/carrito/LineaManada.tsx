import { getProducto } from "@/data/products";
import { ImagenProducto } from "@/components/ImagenProducto";
import { fotoDeLinea } from "@/lib/chapita";
import { opcionParaVer, textoOpcion } from "@/lib/combos";
import type { AhorroChapitas, LineaResuelta } from "@/lib/carrito";
import { CambiarGrabado } from "./CambiarGrabado";
import { PrecioLinea } from "./PrecioLinea";

/**
 * Con 3 chapitas o más, el carrito las muestra como una línea "Combo Manada" (igual que los otros combos):
 * foto del combo, el grabado de cada chapita y un solo precio (~~$24.000~~ $16.000). Las que sobran del trío van aparte.
 */
export function LineaManada({ lineas, ch, onQuitar, chica }: { lineas: LineaResuelta[]; ch: AhorroChapitas; onQuitar?: () => void; chica?: boolean }) {
  const manada = getProducto("combo-manada");
  const nombre = manada?.nombre ?? "Combo Manada";
  const combos = ch.enManada / 3;
  const grabados = lineas
    .filter((l) => ch.reparto[l.key]?.enManada)
    .map((l) => ({ key: l.key, linea: l, texto: opcionParaVer(textoOpcion(l.producto, l.opcion)), n: ch.reparto[l.key].enManada }));
  // Si se cambió una, su foto ya no vale: va la de la forma.
  const conFotos = grabados.some((g) => g.linea.miniatura);
  return (
    <div className="flex gap-4">
      <ImagenProducto
        src={manada?.imagenes[0]}
        nombre={nombre}
        sizes={chica ? "56px" : "80px"}
        className={`${chica ? "w-14" : "w-20"} shrink-0`}
        tamTexto="text-[9px]"
      />
      <div className="flex flex-1 flex-col">
        <div className="flex justify-between gap-3">
          <div>
            <p className="text-[15px] font-normal">
              {nombre}
              {combos > 1 && <span className="text-tinta/70"> × {combos}</span>}
            </p>
            <ul className="mt-1 space-y-1.5 text-sm text-tinta/70">
              {grabados.map((g) => (
                <li key={g.key} className="flex items-start gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- la hizo el navegador, no está en el servidor */}
                  {conFotos && <img src={g.linea.miniatura ?? fotoDeLinea(g.linea.producto, g.linea.opcion)} alt="" className="h-[50px] w-10 flex-none object-cover" />}
                  <span className="min-w-0">
                    {g.texto}
                    {g.n > 1 && <span className="text-tinta/70"> × {g.n}</span>}{" "}
                    <CambiarGrabado linea={g.linea} nombre={g.texto} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <PrecioLinea lista={ch.listaManada} paga={ch.listaManada - ch.tresPorDos} />
        </div>
        {onQuitar && (
          <div className="mt-auto flex justify-end pt-3">
            <button type="button" onClick={onQuitar} className="text-xs uppercase tracking-marca text-tinta/70 underline-offset-4 hover:underline">
              Quitar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
