import { Palabras } from "./Palabras";
import { Estrellas, LogoGoogle } from "./Estrellas";
import { Reveal } from "./Reveal";
import { resenasGoogle } from "@/data/products";
import { traerResenasGoogle } from "@/lib/resenasGoogle";

/**
 * Reseñas reales de la ficha de Google Maps: promedio, cantidad y las últimas reseñas
 * (cada tarjeta abre esa reseña en Google), en una tira que corre sola. Se actualiza sola (ver lib/resenasGoogle.ts).
 */
export async function SeccionResenasGoogle() {
  const datos = await traerResenasGoogle();
  if (!datos || datos.resenas.length === 0) return null;
  const { promedio, cantidad, resenas, linkTodas, linkDejar } = datos;
  const promedioTexto = promedio.toFixed(1).replace(".", ",");
  // Media tira = las reseñas repetidas hasta tener al menos 8 tarjetas, así nunca queda un hueco en pantallas anchas.
  const tira = Array.from({ length: Math.ceil(8 / resenas.length) }, () => resenas).flat();

  return (
    <section id="resenas-google" aria-labelledby="resenas-google-titulo" className="bg-crema py-16 md:py-24">
      <Reveal className="mb-8 px-4 text-center md:mb-12">
        <p className="eyebrow">{resenasGoogle.eyebrow}</p>
        <h2 id="resenas-google-titulo" className="titulo-seccion mt-3">
          <Palabras texto={resenasGoogle.titulo} />
        </h2>
        {/* Resumen: promedio grande, estrellas y cantidad, todo lleva a la ficha. */}
        <a href={linkTodas} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-3">
          <LogoGoogle className="h-7 w-7" />
          <span className="text-4xl font-light leading-none tracking-wide">{promedioTexto}</span>
          <span className="flex flex-col items-start gap-1">
            <Estrellas valor={promedio} tamano={15} />
            <span className="text-[11px] uppercase tracking-marca text-tinta/70">
              {cantidad} {cantidad === 1 ? "reseña" : "reseñas"}
            </span>
          </span>
        </a>
      </Reveal>

      {/* Tira que corre sola sin parar (contenido repetido para que no tenga corte). Se frena mientras la
          tocás o pasás el mouse; con "reducir movimiento" queda quieta y se desliza a mano. */}
      <div className="sin-scrollbar overflow-hidden motion-reduce:overflow-x-auto">
        <ul className="flex w-max animate-cinta-lenta gap-3 px-1.5 pb-2 hover:[animation-play-state:paused] active:[animation-play-state:paused] motion-reduce:animate-none md:gap-4">
          {[...tira, ...tira].map((r, i) => (
            <li key={`${r.autor}-${i}`} aria-hidden={i >= tira.length} className="w-[17rem] shrink-0 md:w-[21rem]">
              <a
                href={r.link}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={i >= tira.length ? -1 : undefined}
                className="flex h-full flex-col rounded-2xl bg-lino p-5"
              >
                <span className="flex items-center gap-3">
                  <Avatar nombre={r.autor} foto={r.foto} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px]">{r.autor}</span>
                    <span className="flex items-center gap-2 text-[11px] text-tinta/60">
                      <Estrellas valor={r.estrellas} tamano={12} />
                      {r.cuando}
                    </span>
                  </span>
                  <LogoGoogle className="h-4 w-4 shrink-0" />
                </span>
                <span className="mt-4 line-clamp-5 flex-1 text-[15px] leading-relaxed">“{r.texto}”</span>
                <span className="mt-4 text-[11px] uppercase tracking-marca text-marron">Ver en Google ↗</span>
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 px-4">
        <a href={linkTodas} target="_blank" rel="noopener noreferrer" className="btn-borde px-6 py-3 text-[12px]">
          {resenasGoogle.verTodas}
        </a>
        <a href={linkDejar} target="_blank" rel="noopener noreferrer" className="btn-primario px-6 py-3 text-[12px]">
          {resenasGoogle.dejarResena}
        </a>
      </div>
    </section>
  );
}

/** Foto de perfil de Google; si no hay, la inicial en un círculo. */
function Avatar({ nombre, foto }: { nombre: string; foto?: string }) {
  if (foto) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={foto} alt="" width={36} height={36} referrerPolicy="no-referrer" loading="lazy" className="h-9 w-9 shrink-0 rounded-full object-cover" />;
  }
  return (
    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-topo text-[15px] uppercase text-crema">
      {nombre.trim().charAt(0) || "·"}
    </span>
  );
}
