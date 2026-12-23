"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Palabras } from "./Palabras";
import { chapita, combos, sitio, type Producto } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";
import { porSeparadoDe } from "@/lib/combos";
import { AgregarAlCarrito } from "./AgregarAlCarrito";
import { ConZoom } from "./ConZoom";
import { FlechasGaleria } from "./FlechasGaleria";
import { ImagenProducto } from "./ImagenProducto";
import { MiniPiezas } from "./MiniPiezas";
import { Reveal } from "./Reveal";
import { verContenido } from "@/lib/meta/cliente";

const GAP = 10; // px entre tarjetas
const N = combos.length;
// Tres vueltas de combos seguidas: siempre se arranca y se vuelve a la del medio, así es circular
// (después de Sol asoma Paseo, y antes de Paseo, Sol).
const VUELTAS = [0, 1, 2];
/** Lo que salen las piezas sueltas y cuánto se ahorra con el combo (con precios reales; null si falta alguno). */
/** Fotos del combo y, al final, el video de cómo llega: se pasan con las flechitas (deslizar mueve el carrusel de combos, no las fotos). */
function FotosCombo({ combo }: { combo: Producto }) {
  const [activa, setActiva] = useState(0);
  const total = combo.imagenes.length + (combo.video ? 1 : 0);
  return (
    <>
      <ConZoom fotos={combo.imagenes} video={combo.video} nombre={combo.nombre} inicial={activa}>
        <ImagenProducto srcs={combo.imagenes} video={combo.video} fija={activa} nombre={combo.nombre} aspecto="aspect-[4/5]" sizes="(min-width: 768px) 22rem, 85vw" />
      </ConZoom>
      <FlechasGaleria activa={activa} total={total} ir={(i) => setActiva(Math.max(0, Math.min(total - 1, i)))} />
    </>
  );
}

function ahorroDe(combo: Producto) {
  const porSeparado = porSeparadoDe(combo);
  return porSeparado !== null && combo.precio !== null ? { porSeparado, ahorro: porSeparado - combo.precio } : null;
}


/**
 * Combos en carrusel circular: la tarjeta del medio enfocada y las de los costados asomando, más chicas
 * y desenfocadas, para que se note que hay más (idea de Santi). Se desliza con el dedo, tocando
 * una de los costados o con las solapas de arriba (van sincronizadas). Nunca termina.
 * Las fotos de cada combo se pasan con las flechitas.
 * En la compu se ven dos o tres enteras a la vez, todas nítidas y listas para comprar, y asoma la que sigue. Ahí no da
 * la vuelta (si no, Sol aparecía a la izquierda de Estilo y parecía otro orden): arranca en Estilo y siguen en el mismo orden que en el celu.
 */
export function SeccionCombos() {
  const [pos, setPos] = useState(N); // posición en la pista (arranca en la vuelta del medio)
  const [saltando, setSaltando] = useState(false);
  const [pc, setPc] = useState(false);
  const [enteras, setEnteras] = useState(1); // cuántas entran enteras (en el celu, una)
  const pista = useRef<HTMLUListElement>(null);
  const solapas = useRef<HTMLDivElement>(null);
  const fin = useRef<number | undefined>(undefined);
  const activo = pos % N;
  // En la compu solo está la vuelta del medio: la tarjeta N es la primera de la pista.
  const vueltas = pc ? [1] : VUELTAS;
  const corrido = pc ? N : 0;
  const tarjetas = vueltas.flatMap((v) => combos.map((combo, i) => ({ combo, i, pos: v * N + i })));

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const ancha = window.matchMedia("(min-width: 1160px)");
    const cambiar = () => {
      setPc(mq.matches);
      setEnteras(!mq.matches ? 1 : ancha.matches ? 3 : 2);
    };
    cambiar();
    mq.addEventListener("change", cambiar);
    ancha.addEventListener("change", cambiar);
    return () => {
      mq.removeEventListener("change", cambiar);
      ancha.removeEventListener("change", cambiar);
    };
  }, []);

  // En el celu no entran todas las solapas: la elegida queda siempre a la vista.
  useEffect(() => {
    const el = solapas.current;
    const solapa = el?.querySelectorAll<HTMLElement>("[role=tab]")[activo];
    if (el && solapa) el.scrollTo({ left: solapa.offsetLeft - (el.clientWidth - solapa.offsetWidth) / 2, behavior: suave() });
  }, [activo]);

  /** Si esa posición se ve entera (en el celu, solo la del medio). */
  const seVe = (p: number) => p >= pos && p < pos + enteras;

  const paso = () => {
    const primera = pista.current?.firstElementChild as HTMLElement | null;
    return primera ? primera.offsetWidth + GAP : 1;
  };
  const suave = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

  // Arranca en Estilo (la vuelta del medio), sin animación. También al pasar de celu a compu.
  // Con ?combo=<id> (lo pone /combos para los anuncios de chapitas) arranca en ese combo.
  useLayoutEffect(() => {
    const pedido = combos.findIndex((c) => c.id === new URLSearchParams(window.location.search).get("combo"));
    const inicio = N + Math.max(0, pedido);
    const el = pista.current;
    if (!el) return;
    // Al pasar a compu cambian las tarjetas y el imán del carrusel lo podía dejar en otro combo: se suelta un momento.
    const acomodar = () => (el.scrollLeft = (inicio - corrido) * paso());
    el.style.scrollSnapType = "none";
    acomodar();
    setPos(inicio);
    const cuadro = requestAnimationFrame(() => {
      acomodar();
      el.style.scrollSnapType = "";
    });
    return () => cancelAnimationFrame(cuadro);
  }, [corrido]);

  function irA(p: number) {
    pista.current?.scrollTo({ left: (p - corrido) * paso(), behavior: suave() });
  }

  /** Solapa: va a la copia de ese combo más cercana (para el lado más corto). */
  function irCombo(i: number) {
    const cercana = vueltas.map((v) => v * N + i).sort((a, b) => Math.abs(a - pos) - Math.abs(b - pos))[0];
    irA(cercana);
  }

  // Si quedó en la primera o la última vuelta, salta a la misma tarjeta de la vuelta del medio (no se nota).
  function alTerminar() {
    const el = pista.current;
    if (!el || corrido) return;
    const p = Math.round(el.scrollLeft / paso());
    if (p >= N && p < 2 * N) return;
    const medio = (((p % N) + N) % N) + N;
    setSaltando(true);
    el.scrollLeft = medio * paso();
    setPos(medio);
    requestAnimationFrame(() => requestAnimationFrame(() => setSaltando(false)));
  }

  // ViewContent (Meta) del combo que está enfocado, una vez que la sección se ve en pantalla.
  const [enPantalla, setEnPantalla] = useState(false);
  useEffect(() => {
    const el = pista.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setEnPantalla(e.isIntersecting), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (enPantalla) verContenido(combos[activo].id);
  }, [enPantalla, activo]);

  // La primera vez que entra en pantalla, un amague corto hacia el costado: "esto se desliza".
  useEffect(() => {
    const el = pista.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        window.setTimeout(() => {
          const base = (N - (window.matchMedia("(min-width: 768px)").matches ? N : 0)) * paso();
          if (Math.abs(el.scrollLeft - base) > 4) return; // ya lo movió
          // El imán del carrusel frenaba el amague: se suelta mientras dura. Si justo lo tocan, manda el dedo.
          let tocado = false;
          const soltar = () => {
            tocado = true;
            el.style.scrollSnapType = "";
          };
          el.addEventListener("pointerdown", soltar, { once: true });
          el.style.scrollSnapType = "none";
          el.scrollTo({ left: base + 56, behavior: "smooth" });
          window.setTimeout(() => !tocado && el.scrollTo({ left: base, behavior: "smooth" }), 450);
          window.setTimeout(() => {
            el.removeEventListener("pointerdown", soltar);
            el.style.scrollSnapType = "";
          }, 1100);
        }, 700);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="combos" aria-labelledby="combos-titulo" className="overflow-hidden bg-lino py-12 md:py-16">
      <div className="mx-auto max-w-md px-4">
        <Reveal className="mb-6 text-center">
          <p className="eyebrow">Armados para combinar</p>
          <h2 id="combos-titulo" className="mt-2 text-lg font-light uppercase tracking-marca">
            <Palabras texto="Combos" />
          </h2>
        </Reveal>

        <Reveal>
          {/* Solapas: los 4 combos a la vista; mueven el carrusel y siguen al que está en el medio. */}
          {/* Solapas finas: los nombres como texto y una rayita que crece debajo del elegido. */}
          <div ref={solapas} role="tablist" aria-label="Combos" className="sin-scrollbar relative -mx-4 mb-4 flex gap-5 overflow-x-auto px-4 before:m-auto after:m-auto">
            {combos.map((c, i) => (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={seVe(pos - activo + i)}
                onClick={() => irCombo(i)}
                className={`relative shrink-0 py-2 text-[11px] uppercase tracking-[0.16em] transition-colors duration-300 ease-suave ${
                  seVe(pos - activo + i) ? "text-tinta" : "text-tinta/70 hover:text-tinta"
                }`}
              >
                {c.nombre.replace(/^Combo /, "")}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 h-px origin-center bg-tinta transition-transform duration-500 ease-suave motion-reduce:transition-none ${
                    seVe(pos - activo + i) ? "scale-x-100" : "scale-x-0"
                  }`}
                />
              </button>
            ))}
          </div>

          {/* De borde a borde de la pantalla, para que asomen las de los costados. */}
          <ul
            ref={pista}
            aria-label="Combos"
            // En PC la pista ocupa todo el ancho de la pantalla y las que entran enteras (2 o 3, de 22rem) quedan centradas.
            className="sin-scrollbar -mx-4 flex snap-x snap-mandatory items-start overflow-x-auto px-12 pb-2 [scroll-padding-inline:3rem] md:mx-[calc(50%-50vw)] md:w-screen md:px-[calc(50vw-22rem-5px)] md:[scroll-padding-inline:calc(50vw-22rem-5px)] min-[1160px]:px-[calc(50vw-33rem-10px)] min-[1160px]:[scroll-padding-inline:calc(50vw-33rem-10px)]"
            style={{ gap: GAP }}
            onScroll={(e) => {
              const p = Math.round(e.currentTarget.scrollLeft / paso()) + corrido;
              if (p !== pos) setPos(p);
              window.clearTimeout(fin.current);
              fin.current = window.setTimeout(alTerminar, 140);
            }}
          >
            {tarjetas.map(({ combo, i, pos: p }) => {
              const enfocado = seVe(p);
              const copia = p < N || p >= 2 * N;
              return (
                <li
                  key={`${combo.id}-${p}`}
                  aria-hidden={copia || undefined}
                  aria-label={copia ? undefined : `${combo.nombre}, ${i + 1} de ${N}`}
                  className={`relative w-full shrink-0 snap-center md:w-[22rem] md:snap-start ${
                    saltando ? "" : "transition-[transform,filter,opacity] duration-500 ease-suave"
                  } motion-reduce:transition-none ${enfocado ? "scale-100 opacity-100" : "scale-[0.94] opacity-60 blur-[2px] md:scale-100 md:blur-none"}`}
                >
                  <article inert={!enfocado} className="overflow-hidden rounded-[0.85rem] bg-crema">
                    <div className="relative">
                      <FotosCombo combo={combo} />
                      {combo.etiqueta && (
                        <p className="pointer-events-none absolute left-2.5 top-2.5 rounded-full border border-marron/35 bg-crema/90 px-2.5 py-1 text-[9px] uppercase tracking-[0.16em] text-marron">
                          {combo.etiqueta}
                        </p>
                      )}
                    </div>
                    <div className="p-4">
                      <h3 className="text-base font-normal uppercase tracking-[0.12em]">{combo.nombre}</h3>
                      <p className="mt-1.5 text-[13px] text-tinta/75">{combo.descripcion}</p>
                      <div className="mt-3.5">
                        {/* Combo Manada: una sola chapita en el círculo (son tres iguales). */}
                        <MiniPiezas incluye={combo.chapitas ? [chapita.id] : combo.incluye} />
                      </div>
                      {combo.precio !== null && (
                        <div className="mt-3.5">
                          {/* Con ahorro: arriba, chiquito y tachado, lo que sale por separado; abajo, grande, lo que se paga. */}
                          {ahorroDe(combo) && (
                            <p className="mb-1.5 text-[13px] text-tinta/70">
                              {sitio.kit.porSeparado} <s className="decoration-tinta/60">{formatearPrecio(ahorroDe(combo)!.porSeparado)}</s>
                            </p>
                          )}
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[1.3rem] font-light leading-none tracking-wide">
                              {ahorroDe(combo) && <span className="eyebrow mr-2 align-middle text-[10px] text-tinta/70">Pagás</span>}
                              {formatearPrecio(combo.precio)}
                            </p>
                            {ahorroDe(combo) && (
                              <span className="whitespace-nowrap rounded-full bg-marron px-2.5 py-1 text-[11px] tracking-wide text-crema">
                                {sitio.kit.ahorro} {formatearPrecio(ahorroDe(combo)!.ahorro)}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                      <div className="pt-4">
                        <AgregarAlCarrito producto={combo} acento="medio" />
                      </div>
                    </div>
                  </article>
                  {/* Tocar una de los costados la trae al medio. */}
                  {!enfocado && (
                    <button
                      type="button"
                      onClick={() => irA(p)}
                      tabIndex={copia ? -1 : undefined}
                      aria-label={`Ver ${combo.nombre}`}
                      className="absolute inset-0 z-10 cursor-pointer"
                    />
                  )}
                </li>
              );
            })}
          </ul>

          {/* Puntitos: cuántos hay y en cuál estás. */}
          <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
            {combos.map((c, i) => (
              <span key={c.id} className={`h-[3px] rounded-full transition-all duration-500 ${seVe(pos - activo + i) ? "w-6 bg-tinta" : "w-2.5 bg-tinta/25"}`} />
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
