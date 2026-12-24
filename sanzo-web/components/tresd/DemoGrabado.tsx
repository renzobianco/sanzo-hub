"use client";

import Image from "next/image";
import { Fragment, useEffect, useId, useMemo, useRef, useState } from "react";
import { estudioGrabados, type PiezaGrabable } from "@/data/grabados";
import { ofertaChapita, personalizacion } from "@/data/products";
import { familia } from "@/lib/fuentes";
import { CuandoLlega } from "../CuandoLlega";

const t = estudioGrabados.demo;
type Paso = keyof typeof t.pasos;
/** Cuánto dura cada paso, en segundos. */
const DURA: Record<Paso, number> = { escribir: 2.8, letra: 5, lugar: 2.8, ver: 4 };
const tramo = (v: number, desde: number, hasta: number) => Math.min(1, Math.max(0, (v - desde) / (hasta - desde)));
const suave = (v: number) => v * v * (3 - 2 * v);
const largo = (texto: string) => Math.max(...texto.split("\n").map((l) => l.length));
const nombreLetra = (id: string) => personalizacion.fuentes.find((f) => f.id === id)?.nombre ?? id;

function Numero({ n, hecho }: { n: number; hecho: boolean }) {
  return <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-[16px] leading-none transition-colors duration-500 md:h-10 md:w-10 md:text-[18px] ${hecho ? "border-tinta bg-tinta text-crema" : "border-tinta/40 text-tinta/70"}`}>{n}</span>;
}

/** El láser: el rayo azul que baja de la máquina, el punto que quema y las chispas. `x` e `y`, en % del texto. */
function Laser({ x, y, giro }: { x: number; y: number; giro: number }) {
  return (
    <span className="absolute block h-0 w-0" style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${-giro}deg)` }}>
      <span className="laser-rayo" />
      <span className="laser-punto" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span key={i} className="laser-chispa" style={{ "--a": `${-160 + i * 24}deg`, animationDelay: `${-i * 0.09}s` } as React.CSSProperties} />
      ))}
    </span>
  );
}

/**
 * Cómo se arma, antes del personalizador y con la pieza elegida: se escribe, se elige la letra adelante y atrás, se ubica y se graba
 * (Santi, 2026-12-23). Corre una sola vez al verse; tocando un paso se repite desde ahí. Con "menos movimiento" queda en el final.
 */
export function DemoGrabado({ pieza, onArmar, boton = t.boton, onFin, className = "" }: { pieza: PiezaGrabable; onArmar: () => void; boton?: string; /** Al terminar (la galería pasa a otra pieza). */ onFin?: () => void; className?: string }) {
  const seccion = useRef<HTMLElement>(null);
  const idAro = useId();
  const pasos = useMemo(() => (Object.keys(t.pasos) as Paso[]).filter((p) => p !== "lugar" || !!pieza.demo), [pieza]);
  const inicios = useMemo(() => pasos.map((_, i) => pasos.slice(0, i).reduce((n, p) => n + DURA[p], 0)), [pasos]);
  const total = pasos.reduce((n, p) => n + DURA[p], 0);
  const [s, setS] = useState(0);
  const [corre, setCorre] = useState(false);
  const reloj = useRef(0);

  // Arranca cuando se ve y se frena si se va de la pantalla.
  useEffect(() => {
    const el = seccion.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setS(total);
    const o = new IntersectionObserver(([e]) => setCorre(e.isIntersecting && reloj.current < total), { threshold: 0.35 });
    o.observe(el);
    return () => o.disconnect();
  }, [total]);
  useEffect(() => {
    if (!corre) return;
    let cuadro = 0;
    let antes = performance.now();
    const paso = (ahora: number) => {
      // Mientras está la entrada de la web, espera.
      if (document.documentElement.classList.contains("cargando")) antes = ahora;
      reloj.current = Math.min(total, reloj.current + Math.min(0.1, (ahora - antes) / 1000));
      antes = ahora;
      setS(reloj.current);
      if (reloj.current < total) cuadro = requestAnimationFrame(paso);
      else setCorre(false);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [corre, total]);
  const fin = useRef(onFin);
  fin.current = onFin;
  const tocado = useRef(false);
  useEffect(() => {
    if (s < total || tocado.current || !reloj.current) return;
    const x = setTimeout(() => fin.current?.(), 2200);
    return () => clearTimeout(x);
  }, [s, total]);
  const desde = (i: number) => {
    tocado.current = true;
    reloj.current = inicios[i];
    setS(inicios[i]);
    setCorre(true);
  };

  const n = Math.max(0, inicios.findLastIndex((x) => s >= x));
  const paso = pasos[n];
  /** Qué tan avanzado va un paso, en segundos (0 = no empezó). */
  const en = (p: Paso) => Math.max(0, s - (inicios[pasos.indexOf(p)] ?? 0));

  const { adelante, atras } = pieza.ejemplo;
  const final = pieza.letra ?? "greatvibes";
  const letras = Math.round(tramo(en("escribir"), 0.5, 2) * adelante.length);
  const enLetra = en("letra");
  const pruebas = ["jost", "playfair", final];
  const letra = pruebas[enLetra < 0.7 ? 0 : enLetra < 1.4 ? 1 : 2];
  // Elegida la letra, se da vuelta, se escribe atrás y vuelve.
  const enOtro = paso === "letra" && enLetra > 2.2 && enLetra < 4.5;
  // En el combo no se da vuelta: lo segundo va en la bombilla, en la misma foto.
  // El aro del mate se ve entero desde arriba: gira, y los dos textos se siguen viendo (Santi, 2026-12-24).
  const giraAro = !!pieza.demo?.curva && !pieza.lados;
  const daVuelta = enOtro && !pieza.lados && !giraAro;
  const vuelta = giraAro ? 180 * (suave(tramo(enLetra, 2, 2.9)) - suave(tramo(enLetra, 4.1, 5))) : 0;
  const deAtras = atras.slice(0, Math.round(tramo(enLetra, 2.7, 3.7) * atras.length));
  const mueve = pieza.demo ? suave(tramo(en("lugar"), 0.4, 1.9)) : 1;
  const laser = tramo(en("ver"), 0.4, 3.2);
  /** Por dónde va el rayo, en % del texto: solo se ve arriba de las letras. */
  const punto = laser * 140 - 20;
  // Mientras graba, baja un poco la luz: así se nota el láser.
  const quema = laser > 0 && laser < 1 ? "brightness-[0.62]" : "";

  const d = pieza.demo;
  // El aro del mate, en tamaños de letra: el renglón es un arco de círculo achatado y la caja abarca lo que ocupa el texto.
  const aro = d?.curva && (() => {
    const r = (d.curva.radio * 100) / d.letra;
    const { aplasta: k } = d.curva;
    const abre = 0.85;
    const [ancho, arriba, abajo] = [2 * r * Math.sin(abre), r * Math.cos(abre) * k - 0.75, r * k + 0.35];
    /** A qué altura del arco está un punto, en % de la caja. */
    const alto = (x: number) => ((k * Math.sqrt(r * r - ((x / 100 - 0.5) * ancho) ** 2) - 0.2 - arriba) / (abajo - arriba)) * 100;
    return { r, k, ancho, arriba, alto: abajo - arriba, en: alto, centro: (((arriba + abajo) / 2) * d.letra) / 100 / d.alto };
  })();

  const planos = (texto: string) => texto.split("\n").map((l, i) => <span key={i} className="block">{l || "\u00a0"}</span>);
  const renglones = (texto: string, id: string, medida: number, corrido: number) =>
    aro && (
      <svg viewBox={`${-aro.ancho / 2} ${aro.arriba} ${aro.ancho} ${aro.alto}`} className="block h-full w-full overflow-visible">
        <g transform={`scale(1 ${aro.k}) rotate(${corrido})`}>
          <path id={`${idAro}-${id}`} d={`M ${-aro.r} 0 A ${aro.r} ${aro.r} 0 0 0 ${aro.r} 0`} fill="none" />
          <text fill="currentColor" fontSize={medida} textAnchor="middle">
            <textPath href={`#${idAro}-${id}`} startOffset="50%">
              {texto.replace("\n", " ")}
            </textPath>
          </text>
        </g>
      </svg>
    );
  /** El texto: apenas marcado hasta que pasa el láser. `medida` y `corrido` (grados) son para el aro del mate. */
  const grabado = (texto: string, id: string, tinta: string, conLaser: boolean, giro = 0, enAro?: { medida: number; corrido: number }) => {
    const f = familia(id);
    // Cada letra tiene su tamaño: así las tres ocupan parecido.
    const mide = id === "greatvibes" ? 1 : id === "playfair" ? 0.74 : 0.72;
    const enCurva = !!aro && !!enAro;
    const estilo = { fontFamily: f.familia, fontWeight: f.peso, color: tinta, ...(enCurva ? { width: `${aro.ancho}em`, height: `${aro.alto}em` } : { fontSize: `${mide}em` }) };
    const escrito = enCurva ? renglones(texto, id, mide * enAro.medida, enAro.corrido) : planos(texto);
    return (
      <span className="relative block whitespace-nowrap text-center leading-[1.05]" style={estilo}>
        <span className="block h-full" style={{ opacity: !conLaser ? 0.8 : laser > 0 && laser < 1 ? 0.32 : 0.85, clipPath: conLaser && laser > 0 ? `inset(-40% -20% -40% ${punto}%)` : undefined }}>{escrito}</span>
        {conLaser && laser > 0 && (
          <span className="absolute inset-0 block" style={{ clipPath: `inset(-40% ${100 - punto}% -40% -20%)` }}>
            {escrito}
          </span>
        )}
        {conLaser && laser > 0 && laser < 1 && (
          <>
            {/* Lo recién grabado, todavía al rojo. */}
            <span className="absolute inset-0 block" style={{ clipPath: `inset(-40% ${100 - punto}% -40% ${punto - 24}%)`, color: "#ff7a2f", textShadow: "0 0 0.12em #ff9a4a, 0 0 0.35em rgb(255 110 40 / 0.8)", maskImage: `linear-gradient(90deg, transparent ${punto - 24}%, #000 ${punto}%)` }}>
              {escrito}
            </span>
            {punto >= 0 && punto <= 100 && <Laser x={punto} y={enCurva ? aro.en(punto) + 14 * Math.sin(s * 34) : 50 + 46 * Math.sin(s * 34)} giro={giro} />}
          </>
        )}
      </span>
    );
  };

  /** El ancho de la foto: cubre siempre la caja. */
  const ancho = d ? `max(${d.zoom * 100}cqw, ${(d.zoom * 100) / d.alto}cqh)` : "";
  const explica = (p: Paso) => (pieza.lados && p === "letra" ? t.pasos.letra.combo : t.pasos[p].texto);
  const chapa = ofertaChapita.tipos[0];
  const z = chapa.zonaRecorte;
  const mostrado = adelante.slice(0, letras);

  return (
    <section ref={seccion} aria-labelledby="demo-titulo" className={`mx-auto mb-10 max-w-6xl px-4 md:mb-16 ${className}`}>
      <div data-entra="" className="overflow-hidden rounded-[1.4rem] bg-lino md:grid md:grid-cols-[1.1fr_1fr]">
        <div aria-hidden="true" className="relative aspect-[5/4] overflow-hidden [container-type:size] md:aspect-auto md:min-h-[540px]">
          {d ? (
            // La foto, acercada a donde se graba. Atrás es la misma pieza espejada.
            (giraAro ? [false] : [false, true]).map((detras) => (
              <div key={String(detras)} className="absolute inset-0 transition-opacity duration-500" style={{ opacity: detras === daVuelta ? 1 : 0, zIndex: detras === daVuelta ? 1 : 0 }}>
                <div
                  className="absolute [container-type:inline-size]"
                  style={{
                    width: ancho,
                    aspectRatio: `1 / ${d.alto}`,
                    // Centrada en el foco, pero sin que se vea nunca el borde de la foto.
                    left: `clamp(100cqw - ${ancho}, 50cqw - ${detras ? 1 - d.foco[0] : d.foco[0]} * ${ancho}, 0px)`,
                    top: `clamp(100cqh - ${d.alto} * ${ancho}, 50cqh - ${d.foco[1] * d.alto} * ${ancho}, 0px)`,
                  }}
                >
                  <Image src={d.lisa} alt="" fill sizes="(min-width: 768px) 700px, 110vw" className={`object-cover transition-[filter] duration-500 ${detras ? "-scale-x-100" : ""} ${quema}`} />
                  {(() => {
                    const [x, y] = detras ? [1 - d.lugar[0], d.lugar[1]] : [0, 1].map((i) => d.desde[i] + (d.lugar[i] - d.desde[i]) * mueve);
                    const giro = detras ? -(d.giro ?? 0) : (d.giro ?? 0);
                    const achicaAtras = Math.min(0.85, (0.95 * largo(adelante)) / largo(atras));
                    const achica = detras ? achicaAtras : 0.72 + 0.28 * mueve;
                    // En el aro del mate no cambia la caja: el texto se corre por la curva y crece.
                    const enAro = aro && { medida: achica, corrido: vuelta + 24 * (1 - mueve) };
                    return (
                      <div
                        className="absolute"
                        style={{ left: `${x * 100}%`, top: `${(y + (aro?.centro ?? 0)) * 100}%`, fontSize: `${d.letra * (aro ? 1 : achica)}cqw`, transform: `translate(-50%, -50%) rotate(${giro}deg)` }}
                      >
                        {giraAro && <div className="absolute inset-0">{grabado(deAtras, final, d.tinta, false, 0, { medida: achicaAtras, corrido: vuelta + 180 })}</div>}
                        {detras ? grabado(deAtras, final, d.tinta, false) : grabado(mostrado, s < inicios[1] ? "jost" : letra, d.tinta, true, giro, enAro)}
                        {!detras && paso === "lugar" && (
                          <>
                            {!aro && <span className="absolute -inset-x-3 -inset-y-1.5 rounded-md border border-dashed border-crema shadow-[0_0_0_1px_rgb(var(--tinta)/0.25)]" />}
                            <span style={aro && { left: `${50 - 38 * (1 - mueve)}%`, top: `${aro.en(50 - 38 * (1 - mueve))}%` }} className="absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-crema bg-crema/40 shadow-md" />
                          </>
                        )}
                      </div>
                    );
                  })()}
                  {d.otro && !detras && (
                    <div className="absolute" style={{ left: `${d.otro.lugar[0] * 100}%`, top: `${d.otro.lugar[1] * 100}%`, fontSize: `${d.otro.letra}cqw`, transform: `translate(-50%, -50%) rotate(${d.otro.giro}deg)` }}>
                      {grabado(deAtras, final, d.otro.tinta, false)}
                    </div>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="absolute inset-0 flex items-center justify-center pb-14 [perspective:1200px]">
              <div className={`absolute inset-0 bg-[url(/inicio/piedra.webp)] bg-cover transition-[filter] duration-500 ${quema}`} />
              <div className="relative h-[82%] transition-transform duration-700 ease-suave [container-type:size] [transform-style:preserve-3d] md:h-[62%]" style={{ aspectRatio: `${chapa.recorte.ancho} / ${chapa.recorte.alto}`, transform: `rotateY(${daVuelta ? 180 : 0}deg)` }}>
                {[false, true].map((detras) => (
                  <div key={String(detras)} className="absolute inset-0 [backface-visibility:hidden]" style={{ transform: detras ? "rotateY(180deg)" : undefined }}>
                    <Image src={detras ? (chapa.recorteAtras ?? chapa.recorte.src) : chapa.recorte.src} alt="" fill sizes="480px" className="object-contain brightness-110 drop-shadow-[0_14px_16px_rgb(var(--tinta)/0.25)]" />
                    <div className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center" style={{ left: `${z.x * 100}%`, top: `${z.y * 100}%`, width: `${z.ancho * 100}%`, height: `${z.alto * 100}%`, fontSize: detras ? "15cqw" : "23cqw" }}>
                      {detras ? grabado(atras.slice(0, Math.round(tramo(enLetra, 2.8, 3.8) * atras.length)), "jost", "#2b2623", false) : grabado(mostrado, s < inicios[1] ? "jost" : letra, "#2b2623", true)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Lo que se toca en cada paso, igual que en el personalizador. */}
          <div className="absolute inset-x-3 bottom-3 z-10 flex justify-center">
            <div key={paso} className="flex min-h-[48px] max-w-full animate-entrada items-center gap-1.5 rounded-full bg-crema/95 p-1.5 text-[14px] shadow-sm">
              {paso === "escribir" && (
                <>
                  <span className="min-w-[9.5rem] rounded-full border border-tinta/25 px-4 py-1.5 text-[15px]">
                    {mostrado.replace("\n", " ")}
                    <span className="ml-px inline-block h-[1.05em] w-px animate-pulse bg-tinta align-[-0.15em]" />
                  </span>
                  <span className="rounded-full bg-lino px-3.5 py-2">{t.foto}</span>
                </>
              )}
              {paso === "letra" &&
                (enLetra < 2 || enLetra > 4.6
                  ? pruebas.map((id) => (
                      <span key={id} className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-[16px] transition-colors ${id === letra ? "bg-tinta text-crema" : ""}`} style={{ fontFamily: familia(id).familia, fontWeight: familia(id).peso }}>
                        {nombreLetra(id)}
                      </span>
                    ))
                  : [false, true].map((detras) => (
                      <span key={String(detras)} className={`rounded-full px-5 py-2 transition-colors ${detras === enOtro ? "bg-tinta text-crema" : ""}`}>
                        {(pieza.lados ?? estudioGrabados.pasos)[detras ? "atras" : "adelante"]}
                      </span>
                    )))}
              {paso === "lugar" && (
                <>
                  <span className="pl-3 text-[13px]">A</span>
                  <span className="relative mx-1 h-px w-28 bg-tinta/40">
                    <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-tinta" style={{ left: `${25 + 50 * mueve}%` }} />
                  </span>
                  <span className="pr-3 text-[20px] leading-none">A</span>
                </>
              )}
              {paso === "ver" && <span className="px-4">{laser < 1 ? "Grabando…" : "Listo"}</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-center p-5 md:p-8 lg:p-12">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="demo-titulo" className="text-[1.7rem] font-light leading-none md:text-4xl">
              {t.titulo}
            </h2>
            <button type="button" onClick={() => desde(0)} className={`min-h-[44px] text-[14px] text-marron underline underline-offset-4 transition-opacity ${s >= total ? "" : "pointer-events-none opacity-0"}`} tabIndex={s >= total ? 0 : -1}>
              {t.otraVez}
            </button>
          </div>
          {/* En el celu, los números en fila y el texto del paso que se está viendo; en la compu, todos. */}
          <div className="mt-1 flex items-center gap-2 md:hidden">
            {pasos.map((p, i) => (
              <Fragment key={p}>
                {i > 0 && <span aria-hidden="true" className={`h-px flex-1 transition-colors duration-500 ${i <= n ? "bg-tinta" : "bg-tinta/25"}`} />}
                <button type="button" onClick={() => desde(i)} aria-label={`Paso ${i + 1}: ${t.pasos[p].titulo}`} aria-current={i === n ? "step" : undefined} className="-m-1 p-1">
                  <Numero n={i + 1} hecho={i <= n} />
                </button>
              </Fragment>
            ))}
          </div>
          <div className="mt-3 grid md:hidden">
            {pasos.map((p, i) => (
              <div key={p} aria-hidden={i !== n} className={`transition-opacity duration-500 [grid-area:1/1] ${i === n ? "" : "opacity-0"}`}>
                <h3 className="text-[19px] leading-tight">{t.pasos[p].titulo}</h3>
                <p className="mt-1 text-[15px] leading-snug text-tinta/80">{explica(p)}</p>
              </div>
            ))}
          </div>
          <ol className="mt-5 hidden md:block">
            {pasos.map((p, i) => (
              <li key={p}>
                <button type="button" onClick={() => desde(i)} aria-current={i === n ? "step" : undefined} className="flex w-full items-start gap-4 py-2.5 text-left">
                  <Numero n={i + 1} hecho={i <= n} />
                  <span className={`min-w-0 pt-1.5 transition-opacity duration-500 ${i === n || s >= total ? "" : "opacity-60"}`}>
                    <span className="block text-[21px] leading-tight">{t.pasos[p].titulo}</span>
                    <span className="mt-1 block text-[15px] leading-snug text-tinta/75">{explica(p)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <button type="button" onClick={onArmar} data-no-tapar="" className="btn-primario mt-4 w-full py-4 text-sm md:mt-6">
            {boton}
          </button>
          {/* En la galería ya está en la tarjeta de la chapita, justo abajo. */}
          {!onFin && <CuandoLlega className="mt-3" />}
        </div>
      </div>
    </section>
  );
}
