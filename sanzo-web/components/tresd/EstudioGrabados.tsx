"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { estudioGrabados as t, extraGrabado, type PiezaGrabable } from "@/data/grabados";
import { sitio } from "@/data/products";
import { letrasChapita } from "@/lib/chapita";
import { formatearPrecio } from "@/lib/formato";
import { familia } from "@/lib/fuentes";
import type { Elemento, ponerPieza } from "@/lib/piezas3d";
import { Campo, Opciones, Pestanas } from "./Controles";
import { useEscena } from "./useEscena";

type Lado = "adelante" | "atras";
type Paso = "base" | Lado | "letra";
/** `miniatura` = la imagen ya pasada a grabado. */
export type Item = Elemento & { id: number; miniatura?: string };
export type Caras = Record<Lado, Item[]>;
let proximoId = 1;
const LADOS = ["adelante", "atras"] as const;
const lleno = (e: Item) => e.tipo === "imagen" || !!e.texto.trim();

/** El personalizador de una pieza: se gira con el dedo y lleva textos e imágenes adelante y atrás (Santi, 2026-12-22). */
export function EstudioGrabados({ pieza, caras, setCaras, onVolver }: { pieza: PiezaGrabable; caras: Caras; setCaras: (cambio: (antes: Caras) => Caras) => void; onVolver: () => void }) {
  const seccion = useRef<HTMLElement>(null);
  const { caja, escena, estado, tocada, fallo, prender } = useEscena(seccion, { giro: -0.35 });
  const grabar = useRef<ReturnType<typeof ponerPieza> | null>(null);
  const [version, setVersion] = useState(0);

  const [colorId, setColorId] = useState(pieza.colores[0].id);
  const color = pieza.colores.find((c) => c.id === colorId) ?? pieza.colores[0];
  const [formaId, setFormaId] = useState(pieza.formas?.[0].id ?? "");
  const forma = pieza.formas?.find((f) => f.id === formaId);
  // El primer paso es la forma o el color; si no hay nada para elegir, directo a escribir.
  const tieneBase = !!pieza.formas || pieza.colores.length > 1;
  const [paso, setPaso] = useState<Paso>(tieneBase ? "base" : "adelante");
  const [letra, setLetra] = useState(letrasChapita[0].id);
  const [tamano, setTamano] = useState(1);
  const [foto, setFoto] = useState<"" | "cargando" | "error">("");
  const campos = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (estado !== "3d") return;
    let vivo = true;
    import("@/lib/piezas3d")
      .then(({ ponerPieza }) => {
        if (!vivo || !escena.current) return;
        grabar.current = ponerPieza(escena.current, pieza, color, forma?.id);
        setVersion((v) => v + 1);
      })
      .catch(() => vivo && fallo());
    return () => {
      vivo = false;
      grabar.current = null;
    };
  }, [estado, escena, fallo, pieza, color, forma]);

  // El grabado: lo que escriben o, de entrada, el ejemplo.
  const cantidad = LADOS.reduce((n, l) => n + caras[l].filter(lleno).length, 0);
  const vacio = cantidad === 0;
  useEffect(() => {
    if (!version) return;
    let vivo = true;
    const f = familia(letra);
    // El canvas necesita el nombre de verdad de la fuente (Jost viene en una variable de CSS).
    const familiaReal = f.familia.replace(/var\((--[\w-]+)\)/, (_, v) => getComputedStyle(document.body).getPropertyValue(v) || getComputedStyle(document.documentElement).getPropertyValue(v) || "sans-serif");
    const ver = (l: Lado): Elemento[] => (vacio ? [{ tipo: "texto", texto: pieza.ejemplo[l] }] : caras[l]);
    const pintar = () => vivo && grabar.current?.({ adelante: ver("adelante"), atras: ver("atras") }, { familia: familiaReal, peso: f.peso }, tamano);
    document.fonts.load(`${f.peso} 60px ${familiaReal}`, "Aá").then(pintar, pintar);
    return () => {
      vivo = false;
    };
  }, [version, caras, letra, tamano, vacio, pieza]);

  const irA = (p: Paso) => {
    setPaso(p);
    setFoto("");
    if (p === "adelante") escena.current?.girarA(0);
    if (p === "atras") escena.current?.girarA(Math.PI);
    // Al entrar a un lado vacío ya hay un renglón para escribir.
    if (p === "adelante" || p === "atras") setCaras((v) => (v[p].length ? v : { ...v, [p]: [{ id: proximoId++, tipo: "texto", texto: "" }] }));
  };

  const cambiar = (l: Lado, f: (v: Item[]) => Item[]) => setCaras((v) => ({ ...v, [l]: f(v[l]) }));
  const sumarTexto = (l: Lado) => {
    cambiar(l, (v) => [...v, { id: proximoId++, tipo: "texto", texto: "" }]);
    window.setTimeout(() => campos.current?.querySelector<HTMLTextAreaElement>("li:last-child textarea")?.focus(), 30);
  };
  const mover = (l: Lado, i: number, d: number) =>
    cambiar(l, (v) => {
      const n = [...v];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  const elegirFoto = async (l: Lado, archivo?: File) => {
    if (!archivo) return;
    setFoto("cargando");
    try {
      const [{ aGrabadoLaser }, { nivelEquipo }] = await Promise.all([import("@/lib/laser"), import("@/lib/equipo")]);
      const { grabado } = await aGrabadoLaser(archivo, { lado: 720, sacarFondo: nivelEquipo() !== "bajo" });
      const img = document.createElement("img");
      img.src = grabado;
      await img.decode();
      const nueva: Item = { id: proximoId++, tipo: "imagen", imagen: img, miniatura: grabado };
      // El renglón vacío del comienzo deja su lugar a la imagen.
      cambiar(l, (v) => [...(v.length === 1 && !lleno(v[0]) ? [] : v), nueva]);
      setFoto("");
    } catch {
      setFoto("error");
    }
  };

  const deMas = Math.max(0, cantidad - extraGrabado.incluidos);
  const base = forma?.precio !== undefined ? forma.precio : pieza.precio;
  const extra = deMas * extraGrabado.precio;
  const nombrePieza = [pieza.nombre, forma?.nombre].filter(Boolean).join(" ");
  const detalle = (l: Lado) =>
    caras[l]
      .filter(lleno)
      .map((e) => (e.tipo === "imagen" ? "[imagen, te la mando por acá]" : `"${e.texto.trim().replace(/\s*\n\s*/g, " / ")}"`))
      .join(pieza.finita ? " + " : ", abajo ") || "sin grabar";
  const mensaje = [
    "Hola sanzo! Quiero un grabado:",
    `Pieza: ${nombrePieza} (${color.nombre})`,
    `Adelante: ${detalle("adelante")}`,
    `Atrás: ${detalle("atras")}`,
    `Letra: ${letrasChapita.find((f) => f.id === letra)?.nombre}, ${t.tamanos.find((x) => x.id === tamano)?.nombre.toLowerCase()}`,
    ...(base !== null ? [`Precio: ${formatearPrecio(base + extra)}`] : []),
    ...(deMas ? [`Son ${cantidad} elementos (${extraGrabado.incluidos} incluidos)`] : []),
  ].join("\n");
  const wa = `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(mensaje)}`;
  const tope = pieza.finita ? t.largoMaximoCorto : t.largoMaximo;
  const muestra = (LADOS.flatMap((l) => caras[l]).find((e) => e.tipo === "texto" && e.texto.trim()) as { texto: string } | undefined)?.texto.trim() ?? pieza.ejemplo.adelante;

  const lado = (l: Lado) => {
    const lista = caras[l];
    const completo = lista.length >= extraGrabado.maximoPorLado;
    // El que se sume ahora, ¿ya se cobra aparte?
    const proximoPaga = cantidad >= extraGrabado.incluidos;
    return (
      <>
        <p className="text-[15px] leading-snug text-tinta/75">{t.vacioLado[l]}</p>
        <ul ref={campos} className="space-y-3">
          {lista.map((e, i) => (
            <li key={e.id} className="flex items-center gap-1">
              {e.tipo === "texto" ? (
                <textarea
                  aria-label={`Texto ${i + 1}, ${t.pasos[l].toLowerCase()}`}
                  rows={pieza.finita ? 1 : Math.min(3, e.texto.split("\n").length)}
                  maxLength={tope}
                  value={e.texto}
                  placeholder={t.textoPlaceholder[l]}
                  onChange={(ev) => {
                    const texto = pieza.finita ? ev.target.value.replace(/\n/g, " ") : ev.target.value;
                    cambiar(l, (v) => v.map((x) => (x.id === e.id ? { ...x, tipo: "texto", texto } : x)));
                  }}
                  className="block min-w-0 flex-1 resize-none rounded-xl border border-tinta/25 bg-transparent px-4 py-3 text-base outline-none placeholder:text-tinta/45 focus:border-tinta"
                />
              ) : (
                <span className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-tinta/25 p-1.5 text-[15px]">
                  <span className="flex h-12 w-12 flex-none items-center justify-center rounded-lg bg-tinta p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element -- es la imagen del cliente, local */}
                    <img src={e.miniatura} alt="" className="max-h-full max-w-full" />
                  </span>
                  Tu imagen
                </span>
              )}
              {lista.length > 1 && (
                <button type="button" aria-label={i ? "Subir" : "Bajar"} onClick={() => (i ? mover(l, i, -1) : mover(l, 0, 1))} className="flex h-11 w-9 flex-none items-center justify-center text-tinta/70 hover:text-tinta">
                  <svg aria-hidden="true" viewBox="0 0 14 14" className={`h-4 w-4 fill-none stroke-current stroke-[1.4] ${i ? "" : "rotate-180"}`}>
                    <path d="M7 13V1.500M2 6.500l5-5 5 5" />
                  </svg>
                </button>
              )}
              <button type="button" aria-label="Sacar" onClick={() => cambiar(l, (v) => v.filter((x) => x.id !== e.id))} className="flex h-11 w-9 flex-none items-center justify-center text-tinta/70 hover:text-tinta">
                <svg aria-hidden="true" viewBox="0 0 14 14" className="h-3.5 w-3.5 stroke-current stroke-[1.4]">
                  <path d="m1.500 1.500 11 11m0-11-11 11" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
        {!completo && (
          <div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => sumarTexto(l)} className="btn-borde min-h-[48px] px-3 text-[13px]">
                {t.sumarTexto}
              </button>
              <label className={`btn-borde min-h-[48px] cursor-pointer px-3 text-center text-[13px] ${foto === "cargando" ? "pointer-events-none opacity-60" : ""}`}>
                {t.sumarImagen}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => (elegirFoto(l, e.target.files?.[0]), (e.target.value = ""))} />
              </label>
            </div>
            <p aria-live="polite" className="mt-2.5 text-[14px] leading-snug text-tinta/70">
              {foto === "cargando" ? t.fotoCargando : proximoPaga ? `Cada elemento de más suma ${formatearPrecio(extraGrabado.precio)}.` : `Incluye ${extraGrabado.incluidos} elementos entre los dos lados. Desde el tercero, ${formatearPrecio(extraGrabado.precio)} más cada uno.`}
            </p>
          </div>
        )}
        {foto === "error" && <p role="alert" className="text-[14px] text-marron">{t.fotoError}</p>}
      </>
    );
  };

  return (
    <section ref={seccion} aria-label={`Personalizar: ${pieza.nombre}`} className="animate-entrada pb-16 md:px-8 md:pb-24">
      <div className="mx-auto max-w-6xl">
        <div className="flex min-h-[64px] items-center justify-between gap-4 px-4 md:min-h-[88px] md:px-0">
          <button type="button" onClick={onVolver} className="-ml-2 flex min-h-[44px] items-center gap-2 px-2 text-[15px] text-tinta/75 hover:text-tinta">
            <svg aria-hidden="true" viewBox="0 0 8 14" className="h-3 w-2 fill-none stroke-current stroke-[1.4]">
              <path d="M7 1 1 7l6 6" />
            </svg>
            {t.volver}
          </button>
          <h1 className="text-xl md:text-3xl">{pieza.nombre}</h1>
        </div>
        <div className="grid md:grid-cols-[1.25fr_1fr] md:gap-12">
          {/* En el celu la pieza queda a la vista mientras se escribe. */}
          <div className="sticky top-0 z-10 h-[44svh] min-h-[300px] overflow-hidden bg-[url(/inicio/mesa.jpg)] bg-cover bg-bottom md:top-20 md:h-[620px] md:rounded-[1.4rem]">
            <div ref={caja} role="img" aria-label={`Vista en 3D: ${nombrePieza} ${color.nombre}`} className={`h-full w-full transition-opacity duration-700 ${version && estado === "3d" ? "opacity-100" : "opacity-0"}`} />
            {estado === "sin3d" && <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-[15px] text-tinta/70">Tu navegador no puede mostrar la pieza en 3D, pero podés armar el pedido igual.</p>}
            {estado === "boton" && (
              <div className="absolute inset-0 flex items-center justify-center pb-12">
                <button type="button" onClick={prender} className="btn-primario px-7 py-3.5 text-[13px]">
                  Ver en 3D
                </button>
              </div>
            )}
            {!tocada && estado === "3d" && (
              <span className="pointer-events-none absolute left-3 top-3 whitespace-nowrap rounded-full bg-crema/85 px-3.5 py-1.5 text-[13px] text-tinta/75">{t.girar}</span>
            )}
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 rounded-full bg-crema/90 p-1 shadow-sm">
              {LADOS.map((l) => (
                <button key={l} type="button" onClick={() => irA(l)} className={`min-h-[40px] rounded-full px-5 text-[14px] transition-colors ${paso === l ? "bg-tinta text-crema" : "text-tinta/80"}`}>
                  {t.pasos[l]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col px-4 pt-2 md:px-0 md:pt-0">
            <Pestanas
              label="Pasos"
              valor={paso}
              onCambio={irA}
              opciones={[
                ...(tieneBase ? [{ id: "base" as const, texto: pieza.formas ? t.pasos.forma : t.pasos.color }] : []),
                { id: "adelante", texto: t.pasos.adelante, hecho: caras.adelante.some(lleno) },
                { id: "atras", texto: t.pasos.atras, hecho: caras.atras.some(lleno) },
                { id: "letra", texto: t.pasos.letra },
              ]}
            />
            <div className="min-h-[19rem] space-y-6 py-6">
              {paso === "base" && pieza.formas && (
                <div role="radiogroup" aria-label="Forma" className="grid grid-cols-3 gap-2.5">
                  {pieza.formas.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      role="radio"
                      aria-checked={formaId === f.id}
                      onClick={() => setFormaId(f.id)}
                      className={`flex flex-col items-center rounded-2xl border px-1 pb-3 pt-4 transition-colors ${formaId === f.id ? "border-tinta bg-lino" : "border-tinta/15 hover:border-tinta/45"}`}
                    >
                      <span className="relative block h-24 w-full md:h-28">
                        <Image src={f.foto} alt="" fill sizes="140px" className="object-contain object-bottom" style={{ transform: `scale(${f.escala})`, transformOrigin: "50% 100%" }} />
                      </span>
                      <span className="mt-3 text-[15px] leading-tight">{f.nombre}</span>
                    </button>
                  ))}
                </div>
              )}
              {paso === "base" && pieza.colores.length > 1 && (
                <div role="radiogroup" aria-label="Color" className="grid grid-cols-3 gap-2.5">
                  {pieza.colores.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={color.id === c.id}
                      onClick={() => setColorId(c.id)}
                      className={`flex flex-col items-center gap-3 rounded-2xl border px-1 pb-3 pt-4 text-[15px] transition-colors ${color.id === c.id ? "border-tinta bg-lino" : "border-tinta/15 hover:border-tinta/45"}`}
                    >
                      <span aria-hidden="true" className="h-14 w-14 rounded-full border border-tinta/15" style={{ background: c.metal ? `linear-gradient(135deg, ${c.hex}, color-mix(in srgb, ${c.hex} 60%, white) 45%, ${c.hex} 70%)` : c.hex }} />
                      {c.nombre}
                    </button>
                  ))}
                </div>
              )}

              {(paso === "adelante" || paso === "atras") && lado(paso)}

              {paso === "letra" && (
                <>
                  <div role="radiogroup" aria-label="Letra" className="grid grid-cols-2 gap-2">
                    {letrasChapita.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        role="radio"
                        aria-checked={letra === f.id}
                        onClick={() => setLetra(f.id)}
                        className={`min-h-[52px] truncate rounded-xl border px-3 text-[19px] transition-colors ${letra === f.id ? "border-tinta" : "border-tinta/20 hover:border-tinta/50"}`}
                        style={{ fontFamily: familia(f.id).familia, fontWeight: familia(f.id).peso }}
                      >
                        {muestra.split("\n")[0].slice(0, 12)}
                      </button>
                    ))}
                  </div>
                  <Campo titulo="Tamaño">
                    <Opciones label="Tamaño de la letra" opciones={t.tamanos} valor={tamano} onCambio={setTamano} />
                  </Campo>
                </>
              )}
            </div>

            <div className="mt-auto border-t border-tinta/15 pt-5">
              <p className="flex justify-between gap-4 text-[16px]">
                <span>{pieza.colores.length > 1 ? `${nombrePieza} · ${color.nombre}` : nombrePieza}</span>
                {base !== null && <span className="whitespace-nowrap">{formatearPrecio(base + extra)}</span>}
              </p>
              {deMas > 0 && (
                <p className="mt-1 flex justify-between gap-4 text-[14px] text-tinta/70">
                  <span>
                    {deMas} {deMas === 1 ? "elemento" : "elementos"} de más
                  </span>
                  <span className="whitespace-nowrap">+ {formatearPrecio(extra)}</span>
                </p>
              )}
              {base === null && <p className="mt-1 text-[14px] text-tinta/70">{t.precioPendiente}</p>}
              {vacio ? (
                <button type="button" onClick={() => irA("adelante")} className="btn-primario mt-4 w-full py-4 text-sm">
                  Armar mi grabado
                </button>
              ) : (
                <a href={wa} target="_blank" rel="noopener noreferrer" data-no-tapar className="btn-primario mt-4 w-full py-4 text-sm">
                  {t.boton}
                </a>
              )}
              <p className="mt-3 text-[13px] leading-snug text-tinta/65">{t.aviso}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
