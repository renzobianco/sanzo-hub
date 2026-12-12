import { Palabras } from "./Palabras";
import { Reveal } from "./Reveal";
import { CarruselAuto } from "./CarruselAuto";
import { resenasGoogle } from "@/data/products";
import { traerResenasGoogle } from "@/lib/resenasGoogle";

/**
 * Reseñas reales de la ficha de Google Maps: promedio, cantidad y las últimas reseñas
 * (cada tarjeta abre esa reseña en Google), que van pasando solas. Se actualiza sola (ver lib/resenasGoogle.ts).
 */
export async function SeccionResenasGoogle() {
  const datos = await traerResenasGoogle();
  if (!datos || datos.resenas.length === 0) return null;
  const { promedio, cantidad, resenas, linkTodas, linkDejar } = datos;
  const promedioTexto = promedio.toFixed(1).replace(".", ",");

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

      <CarruselAuto className="sin-scrollbar mx-auto flex max-w-7xl snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 md:gap-4 md:px-8">
        {resenas.map((r, i) => (
          <li key={`${r.autor}-${i}`} className="w-[82%] shrink-0 snap-start sm:w-[45%] md:w-[30%] lg:w-[23%]">
            <a
              href={r.link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-full flex-col rounded-2xl bg-lino p-5 transition-transform duration-300 ease-suave active:scale-[0.98]"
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
      </CarruselAuto>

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

export function Estrellas({ valor, tamano }: { valor: number; tamano: number }) {
  return (
    <span role="img" aria-label={`${String(valor).replace(".", ",")} de 5 estrellas`} className="flex gap-0.5 text-marron">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} aria-hidden="true" className="relative" style={{ width: tamano, height: tamano }}>
          <Estrella tamano={tamano} className="absolute inset-0 opacity-25" />
          <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${Math.min(1, Math.max(0, valor - i)) * 100}%` }}>
            <Estrella tamano={tamano} className="max-w-none" />
          </span>
        </span>
      ))}
    </span>
  );
}

function Estrella({ tamano, className }: { tamano: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={tamano} height={tamano} fill="currentColor" className={className}>
      <path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" />
    </svg>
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

/** "G" de Google con sus colores oficiales (logo de terceros: va tal cual). */
export function LogoGoogle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Google" role="img">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** Insignia chica "G 5,0 ★★★★★ · 17 reseñas en Google" que lleva a la sección de reseñas. */
export async function InsigniaGoogle({ className = "" }: { className?: string }) {
  const datos = await traerResenasGoogle();
  if (!datos) return null;
  return (
    <a href="#resenas-google" className={`inline-flex items-center gap-2 rounded-full bg-crema px-3.5 py-2 sm:gap-2.5 sm:px-4 ${className}`}>
      <LogoGoogle className="h-4 w-4" />
      <span className="text-[15px] leading-none">{datos.promedio.toFixed(1).replace(".", ",")}</span>
      <Estrellas valor={datos.promedio} tamano={13} />
      <span className="whitespace-nowrap text-[10px] uppercase tracking-[0.12em] text-tinta/70 sm:text-[11px] sm:tracking-marca">
        {datos.cantidad} {datos.cantidad === 1 ? "reseña" : "reseñas"} en Google
      </span>
    </a>
  );
}
