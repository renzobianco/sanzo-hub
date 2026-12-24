"use client";

import { Rollito } from "./Rollito";
import Image from "next/image";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { chapita, sigueViendo, vitrinaIndividuales, type Producto } from "@/data/products";
import { EfectivoChapita, GarantiaChapita } from "./GarantiaChapita";
import { formatearPrecio } from "@/lib/formato";
import { AgregarAlCarrito } from "./AgregarAlCarrito";
import { TallesPorRaza } from "./TallesPorRaza";
import { useCarrito } from "./carrito/CarritoProvider";
import { SelectorZona } from "./carrito/SelectorZona";
import { CuandoLlega } from "./CuandoLlega";
import { ConZoom } from "./ConZoom";
import { ComparacionCorta } from "./Comparacion";
import { comparacionDe } from "@/data/comparaciones";
import { Detalles } from "./Detalles";
import { FlechasGaleria } from "./FlechasGaleria";
import { IconoCerrar } from "./Iconos";
import { ResenasProducto, ValoracionProducto } from "./Valoraciones";
import { MiniPiezas } from "./MiniPiezas";
import { trabarScroll } from "@/lib/scroll";
import { fondoDe, viajar } from "@/lib/transicion";
import { verContenido } from "@/lib/meta/cliente";

const DURACION = 450;

/**
 * Ficha de un producto: en el celu, una hoja; en la compu, ancha, con la foto fija a la izquierda. Fotos grandes que se deslizan
 * (tocás una y se abre el zoom), descripción, pros y para agregarlo.
 * Al final están las demás piezas: se tocan y la ficha pasa a esa, sin cerrarse (como en Rimowa; Santi, 2026-12-23).
 * Se cierra con la X, tocando afuera, con Escape o arrastrándola hacia abajo.
 * Con un color elegido (`color` o el que elijan en la ficha) y `opcion.galeria`, muestra solo las fotos de ese color.
 */
export function FichaProducto({
  producto: tocado,
  abierta,
  enViaje = false,
  tarjeta,
  onCerrar,
  color: colorTocado,
}: {
  producto: Producto;
  abierta: boolean;
  /** Se abre con la foto viajando desde la tarjeta (lib/transicion.ts): la hoja aparece ya en su lugar. */
  enViaje?: boolean;
  /** La foto de la tarjeta, para que vuelva ahí al cerrar. */
  tarjeta?: React.RefObject<HTMLElement | null>;
  onCerrar: () => void;
  /** Color elegido en la tarjeta. */
  color?: string;
}) {
  // Otra pieza elegida en "Seguí viendo".
  const [otra, setOtra] = useState<Producto | null>(null);
  const producto = otra ?? tocado;
  const color = otra ? undefined : colorTocado;
  const comparacion = comparacionDe(producto);
  const ref = useRef<HTMLDialogElement>(null);
  const { abierto: carritoAbierto } = useCarrito();
  const [subio, setArriba] = useState(false); // la hoja ya subió
  const [bajando, setBajando] = useState(false);
  const arriba = subio || (enViaje && abierta && !bajando);
  const contenido = useRef<HTMLDivElement>(null);
  const [foto, setFoto] = useState(0);
  const [elegido, setElegido] = useState("");
  const pista = useRef<HTMLUListElement>(null);
  const [arrastre, setArrastre] = useState(0);
  const inicio = useRef<number | null>(null);
  const liberar = useRef<(() => void) | null>(null);
  useEffect(() => () => liberar.current?.(), []);

  // Abrir: se monta el dialog y en el cuadro siguiente sube (así se ve la transición). En layout, para que el viaje de la foto ya lo encuentre abierto.
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) {
      verContenido(tocado.id);
      d.showModal();
      // Que no arranque con la cruz recuadrada.
      d.focus();
      liberar.current?.();
      liberar.current = trabarScroll();
      requestAnimationFrame(() => requestAnimationFrame(() => setArriba(true)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierta]);

  const marco = () => ref.current?.querySelector<HTMLElement>("[data-foto-ficha]");

  /** Cerrar tocando: si se está viendo la primera foto, vuelve a su tarjeta. */
  function volver() {
    const t = tarjeta?.current;
    const a = t?.getBoundingClientRect();
    const seVe = !!a && a.bottom > 0 && a.top < window.innerHeight;
    if (!otra && foto === 0 && (contenido.current?.scrollTop ?? 0) < 80 && seVe && viajar(marco(), () => ref.current?.close(), () => t)) return;
    cerrar();
  }

  /** Pasar a otra pieza sin cerrar la ficha. */
  function pasarA(p: Producto, desde: HTMLElement) {
    const fondo = fondoDe(desde);
    const cambio = () => {
      setOtra(p);
      setElegido("");
      setFoto(0);
      contenido.current?.scrollTo({ top: 0, behavior: "instant" });
      pista.current?.scrollTo({ left: 0, behavior: "instant" });
    };
    const viaja = viajar(desde.querySelector("[data-foto]"), cambio, () => {
      const m = marco();
      if (m) m.style.backgroundImage = fondo;
      return m;
    });
    if (!viaja) cambio();
    verContenido(p.id);
  }

  function cerrar() {
    setBajando(true);
    setArriba(false);
    setArrastre(0);
    const reducir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => {
      ref.current?.close();
    }, reducir ? 0 : DURACION);
  }

  // Al agregar se abre el carrito: la hoja se va para dejarlo ver.
  useEffect(() => {
    if (carritoAbierto && abierta) cerrar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carritoAbierto]);

  const valor = elegido || color || "";
  const indices = valor ? producto.opcion?.galeria?.[valor] : undefined;
  const fotos = indices ? indices.map((i) => producto.imagenes[i]).filter(Boolean) : producto.imagenes;

  // Al cambiar de color, vuelve a la primera foto.
  useEffect(() => {
    pista.current?.scrollTo({ left: 0 });
    setFoto(0);
  }, [valor]);

  return (
    <dialog
      ref={ref}
      aria-label={producto.nombre}
      onCancel={(e) => {
        e.preventDefault();
        volver();
      }}
      onClose={() => {
        liberar.current?.();
        liberar.current = null;
        setFoto(0);
        setElegido("");
        setOtra(null);
        setArriba(false);
        setBajando(false);
        onCerrar();
      }}
      onClick={(e) => {
        // Toque en el fondo (fuera de la hoja).
        if (e.target === e.currentTarget) volver();
      }}
      className={`m-0 mt-auto h-auto max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-[1.4rem] bg-crema p-0 text-tinta backdrop:transition-colors backdrop:duration-500 md:mx-auto md:mb-8 md:max-w-lg md:rounded-[1.4rem] lg:mb-auto lg:max-w-[min(72rem,calc(100vw-4rem))] ${
        arriba ? "backdrop:bg-tinta/55" : "backdrop:bg-tinta/0"
      }`}
      style={{
        viewTransitionName: abierta ? "ficha" : undefined,
        transform: arriba ? `translateY(${arrastre}px)` : "translateY(100%)",
        transition: inicio.current !== null || (enViaje && !bajando && !subio && arrastre === 0) ? "none" : `transform ${DURACION}ms cubic-bezier(0.16, 1, 0.3, 1)`,
      }}
    >
      {abierta && (
        <div className="flex max-h-[92dvh] flex-col">
          {/* Agarradera: se arrastra hacia abajo para cerrar. */}
          <div
            className="relative flex h-11 shrink-0 touch-none justify-center pt-3"
            onPointerDown={(e) => {
              inicio.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (inicio.current === null) return;
              setArrastre(Math.max(0, e.clientY - inicio.current));
            }}
            onPointerUp={() => {
              const lejos = arrastre > 110;
              inicio.current = null;
              if (lejos) cerrar();
              else setArrastre(0);
            }}
          >
            <span aria-hidden="true" className="h-1 w-10 rounded-full bg-tinta/20" />
            <button type="button" onClick={volver} aria-label="Cerrar" className="absolute right-2 top-0.5 p-2.5">
              <IconoCerrar width={20} height={20} />
            </button>
          </div>

          <div ref={contenido} className="overflow-y-auto overscroll-contain pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="lg:grid lg:grid-cols-[min(56%,calc(92dvh-6rem))_1fr] lg:items-start lg:pb-4">
            {/* Fotos que se deslizan, con puntitos. */}
            {fotos.length > 0 && (
              <div className="relative lg:sticky lg:top-0">
                <ul
                  key={producto.id}
                  ref={pista}
                  className="sin-scrollbar flex snap-x snap-mandatory overflow-x-auto"
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    setFoto(Math.round(el.scrollLeft / el.clientWidth));
                  }}
                >
                  {fotos.map((src, i) => (
                    <li key={src} className="w-full shrink-0 snap-center px-4">
                      <ConZoom fotos={fotos} nombre={producto.nombre} inicial={i}>
                        <div data-foto-ficha={i === 0 ? "" : undefined} className="relative aspect-square overflow-hidden rounded-[1rem] bg-lino bg-cover bg-center">
                          <Image
                            src={src}
                            alt={`${producto.nombre}, foto ${i + 1}`}
                            fill
                            sizes="(min-width: 1024px) 40rem, (min-width: 768px) 32rem, 100vw"
                            className={`object-cover transition-transform duration-[1.2s] ease-suave ${arriba ? "scale-100" : "scale-[1.06]"}`}
                          />
                          {/* Detalles señalados en la primera foto (se dibujan al abrir y al volver a ella). */}
                          {i === 0 && src === producto.imagenes[0] && <Detalles id={producto.id} visible={arriba && foto === 0} />}
                        </div>
                      </ConZoom>
                    </li>
                  ))}
                </ul>
                <div className="pointer-events-none absolute inset-x-4 top-0 aspect-square [&>button]:pointer-events-auto">
                  <FlechasGaleria
                    activa={foto}
                    total={fotos.length}
                    ir={(i) => pista.current?.scrollTo({ left: i * pista.current.clientWidth, behavior: "smooth" })}
                  />
                </div>
                {fotos.length > 1 && (
                  <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
                    {fotos.map((src, i) => (
                      <span key={src} className={`h-[3px] rounded-full transition-all duration-500 ${i === foto ? "w-6 bg-tinta" : "w-2.5 bg-tinta/25"}`} />
                    ))}
                  </div>
                )}
              </div>
            )}

            <div
              className={`px-5 pt-5 lg:pl-6 lg:pr-10 lg:pt-2 transition-[opacity,transform] delay-150 duration-700 ease-suave ${
                arriba ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
              }`}
            >
              <div className="flex items-center gap-3">
                <h2 className="text-2xl font-light uppercase tracking-marca">{producto.nombre}</h2>
                {producto.incluyeExtra && <Rollito texto={producto.incluyeExtra} foto={producto.incluyeExtraFoto} />}
              </div>
              <ValoracionProducto id={producto.id} className="mt-2" />
              {producto.precio !== null && <p className="mt-1.5 text-xl font-light tracking-wide">{formatearPrecio(producto.precio)}</p>}
              {producto.descripcion && <p className="mt-3 text-[15px] text-tinta/75">{producto.descripcion}</p>}
              {producto.id === chapita.id && <GarantiaChapita className="mt-4" />}
              {producto.id === chapita.id && <EfectivoChapita className="mt-2" />}

              {producto.incluye.length > 0 && (
                <div className="mt-5">
                  <MiniPiezas incluye={producto.incluye} columnas="grid-cols-3" />
                </div>
              )}

              {producto.pros && producto.pros.length > 0 && (
                <ul className="mt-5 space-y-2.5">
                  {producto.pros.map((pro) => (
                    <li key={pro} className="flex gap-3 text-[14px] text-tinta/85">
                      <span aria-hidden="true" className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-marron" />
                      {pro}
                    </li>
                  ))}
                </ul>
              )}

              {producto.medidas && producto.medidas.length > 0 && (
                <div className="mt-6">
                  <p className="eyebrow">Medidas</p>
                  <ul className="mt-2 divide-y divide-tinta/10 border-y border-tinta/10">
                    {producto.medidas.map((m, i) => (
                      <li
                        key={m.talle ?? m.texto}
                        className={`flex items-baseline gap-3 py-2.5 text-[14px] text-tinta/85 transition-[opacity,transform] duration-700 ease-suave ${
                          arriba ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
                        }`}
                        style={{ transitionDelay: `${300 + i * 90}ms` }}
                      >
                        {m.talle && (
                          <span className="flex h-6 min-w-[1.5rem] shrink-0 items-center justify-center border border-tinta/30 px-1.5 text-[11px] uppercase">
                            {m.talle}
                          </span>
                        )}
                        {/* Cada medida entera en su renglón ("Tira de 2 cm" no se corta). */}
                        <span>
                          {m.texto.split(" · ").map((parte, j, todas) => (
                            <Fragment key={parte}>
                              {j > 0 && " "}
                              <span className="whitespace-nowrap">
                                {parte}
                                {j < todas.length - 1 && <span className="text-tinta/35"> ·</span>}
                              </span>
                            </Fragment>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {producto.guiaTalle && (
                    <div className="mt-3 flex gap-3 rounded-[0.8rem] bg-lino p-3.5 text-[13px] leading-relaxed text-tinta/80">
                      <svg aria-hidden="true" viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" className="mt-0.5 shrink-0 text-marron">
                        <rect x="2.5" y="8" width="19" height="8" rx="1.5" />
                        <path d="M6.5 8v3M10 8v2M13.5 8v3M17 8v2" />
                      </svg>
                      <p>{producto.guiaTalle}</p>
                    </div>
                  )}
                  {/* Arnés: qué talle le suele ir según la raza, sin tener que medir. */}
                  {producto.guiaTalle && (
                    <div className="mt-3">
                      <TallesPorRaza />
                    </div>
                  )}
                </div>
              )}

              <div className="mt-6">
                <AgregarAlCarrito key={producto.id} producto={producto} grande onSeleccion={setElegido} />
                {/* En kits y combos ya la muestra el cálculo de envío de abajo. */}
                {producto.tipo === "individual" && <CuandoLlega className="mt-4" />}
              </div>

              {comparacion && <ComparacionCorta datos={comparacion} abierta={producto.id === "arnes"} className="mt-7" />}

              <ResenasProducto id={producto.id} minimo={3} className="mt-8" />

              {/* En los individuales no va el cálculo de envío (Santino, 2026-10-30): se ve en el carrito. */}
              {producto.tipo !== "individual" && (
                <div className="mt-6 border-t border-tinta/10 pt-5">
                  {producto.envioGratis ? <p className="text-[14px] text-marron">Envío gratis a todo el país.</p> : <SelectorZona elegir={false} />}
                </div>
              )}
            </div>
            </div>
            <SigueViendo actual={producto} onElegir={pasarA} />
          </div>
        </div>
      )}
    </dialog>
  );
}

/** Las demás piezas, al final de la ficha: se sigue bajando y se ven todas. */
function SigueViendo({ actual, onElegir }: { actual: Producto; onElegir: (p: Producto, desde: HTMLElement) => void }) {
  return (
    <section aria-labelledby={`sigue-${actual.id}`} className="mx-5 mt-10 border-t border-tinta/15 pt-8 lg:mx-4 lg:pt-10">
      <h2 id={`sigue-${actual.id}`} className="text-xl font-light uppercase tracking-marca">
        {sigueViendo}
      </h2>
      <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 lg:grid-cols-4 lg:gap-x-4">
        {vitrinaIndividuales
          .filter((p) => p.id !== actual.id)
          .map((p) => (
            <li key={p.id}>
              <button type="button" onClick={(e) => onElegir(p, e.currentTarget)} className="group block w-full text-left">
                <span data-foto="" className="relative block aspect-square overflow-hidden rounded-[0.9rem] bg-lino">
                  <Image
                    src={p.imagenes[0]}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 17rem, 45vw"
                    className="object-cover transition-transform duration-[1.2s] ease-suave md:group-hover:scale-[1.04]"
                  />
                </span>
                <span className="mt-2.5 block text-[14px] uppercase tracking-[0.14em]">{p.nombre}</span>
                {p.precio !== null && <span className="mt-0.5 block text-[14px] text-tinta/70">{formatearPrecio(p.precio)}</span>}
              </button>
            </li>
          ))}
      </ul>
    </section>
  );
}
