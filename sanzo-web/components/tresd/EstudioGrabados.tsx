"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { estudioGrabados as t, piezasGrabables } from "@/data/grabados";
import { chapita, ofertaChapita, sitio } from "@/data/products";
import { letrasChapita } from "@/lib/chapita";
import type { Escena } from "@/lib/escena3d";
import { formatearPrecio } from "@/lib/formato";
import { familia } from "@/lib/fuentes";
import type { Cara, ponerPieza } from "@/lib/piezas3d";
import { useCarrito } from "../carrito/CarritoProvider";
import { Campo, Colores, Opciones, Pestanas, useCerca } from "./Controles";

type Lado = "adelante" | "atras";
type Paso = "pieza" | Lado | "letra";
type CaraWeb = Cara & { nombreImagen?: string };
const VACIA: CaraWeb = { texto: "" };

/** Personalizador de todos los grabados: la pieza en 3D, que se gira con el dedo y muestra adelante y atrás (Santi, 2026-12-22). */
export function EstudioGrabados() {
  const seccion = useRef<HTMLElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const grabar = useRef<ReturnType<typeof ponerPieza> | null>(null);
  const cerca = useCerca(seccion);
  const [lista, setLista] = useState(false);
  const [sin3d, setSin3d] = useState(false);
  const [tocada, setTocada] = useState(false);

  const [piezaId, setPiezaId] = useState(piezasGrabables[0].id);
  const pieza = piezasGrabables.find((p) => p.id === piezaId)!;
  const [colorId, setColorId] = useState(pieza.colores[0].id);
  const color = pieza.colores.find((c) => c.id === colorId) ?? pieza.colores[0];
  const [paso, setPaso] = useState<Paso>("pieza");
  const [caras, setCaras] = useState<Record<Lado, CaraWeb>>({ adelante: VACIA, atras: VACIA });
  const [letra, setLetra] = useState(letrasChapita[0].id);
  const [tamano, setTamano] = useState(1);
  const [foto, setFoto] = useState<"" | "cargando" | "error">("");
  const { pedirGrabado, agregar, abrir } = useCarrito();

  useEffect(() => {
    if (!cerca || !caja.current) return;
    let vivo = true;
    Promise.all([import("@/lib/escena3d"), import("@/lib/piezas3d")])
      .then(([{ crearEscena }]) => {
        if (!vivo || !caja.current) return;
        escena.current = crearEscena(caja.current, { alTocar: () => setTocada(true) });
        escena.current.grupo.rotation.y = -0.35;
        setLista(true);
      })
      .catch(() => vivo && setSin3d(true));
    return () => {
      vivo = false;
      escena.current?.destruir();
      escena.current = null;
      grabar.current = null;
      setLista(false);
    };
  }, [cerca]);

  useEffect(() => {
    if (!lista) return;
    let vivo = true;
    import("@/lib/piezas3d").then(({ ponerPieza }) => {
      if (!vivo || !escena.current) return;
      grabar.current = ponerPieza(escena.current, pieza, color);
      setVersion((v) => v + 1);
    });
    return () => {
      vivo = false;
    };
  }, [lista, pieza, color]);
  const [version, setVersion] = useState(0);

  // El grabado: lo que escriben o, de entrada, el ejemplo.
  const vacio = !caras.adelante.texto && !caras.atras.texto && !caras.adelante.imagen && !caras.atras.imagen;
  useEffect(() => {
    if (!version) return;
    let vivo = true;
    const f = familia(letra);
    // El canvas necesita el nombre de verdad de la fuente (Jost viene en una variable de CSS).
    const familiaReal = f.familia.replace(/var\((--[\w-]+)\)/, (_, v) => getComputedStyle(document.body).getPropertyValue(v) || getComputedStyle(document.documentElement).getPropertyValue(v) || "sans-serif");
    const verTexto = (l: Lado) => (vacio ? pieza.ejemplo[l] : caras[l].texto);
    const pintar = () =>
      vivo &&
      grabar.current?.(
        {
          adelante: { texto: verTexto("adelante"), imagen: pieza.soloTexto ? undefined : caras.adelante.imagen },
          atras: { texto: verTexto("atras"), imagen: pieza.soloTexto ? undefined : caras.atras.imagen },
        },
        { familia: familiaReal, peso: f.peso },
        tamano,
      );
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
  };

  const cambiar = (l: Lado, c: Partial<CaraWeb>) => setCaras((v) => ({ ...v, [l]: { ...v[l], ...c } }));

  const elegirFoto = async (l: Lado, archivo?: File) => {
    if (!archivo) return;
    setFoto("cargando");
    try {
      const { aGrabadoLaser } = await import("@/lib/laser");
      const { grabado } = await aGrabadoLaser(archivo, { lado: 720 });
      const img = document.createElement("img");
      img.src = grabado;
      await img.decode();
      cambiar(l, { imagen: img, nombreImagen: archivo.name });
      setFoto("");
    } catch {
      setFoto("error");
    }
  };

  const linea = (l: Lado) => {
    const c = caras[l];
    return [c.texto.trim().replace(/\s*\n\s*/g, " / "), c.imagen && !pieza.soloTexto ? "con una imagen (te la mando por acá)" : ""].filter(Boolean).join(", ") || "sin grabar";
  };
  const mensaje = [
    "Hola sanzo! Quiero un grabado:",
    `Pieza: ${pieza.nombre} (${color.nombre})`,
    `Adelante: ${linea("adelante")}`,
    `Atrás: ${linea("atras")}`,
    `Letra: ${letrasChapita.find((f) => f.id === letra)?.nombre}, ${t.tamanos.find((x) => x.id === tamano)?.nombre.toLowerCase()}`,
  ].join("\n");
  const wa = `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(mensaje)}`;
  const tope = pieza.soloTexto ? t.largoMaximoCorto : t.largoMaximo;

  const armarChapita = () =>
    pedirGrabado((grabado, imagen, imagenAtras) => {
      agregar(chapita.id, grabado, { abrir: false, imagen, imagenAtras });
      abrir();
    });

  return (
    <section ref={seccion} id="personalizar" aria-labelledby="estudio-titulo" className="scroll-mt-16 border-t border-tinta/10 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 px-4 text-center md:mb-12">
          <p className="eyebrow">{t.previa}</p>
          <h2 id="estudio-titulo" className="titulo-seccion mt-3">
            {t.titulo}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] text-tinta/75 md:text-base">{t.bajada}</p>
        </div>

        <div className="grid md:grid-cols-[1.25fr_1fr] md:gap-12">
          {/* En el celu la pieza queda a la vista mientras se escribe. */}
          <div className="sticky top-0 z-10 h-[44svh] min-h-[300px] overflow-hidden bg-gradient-to-b from-lino to-[#dccbb3] md:top-20 md:h-[620px] md:rounded-[1.4rem]">
            <div ref={caja} role="img" aria-label={`Vista en 3D: ${pieza.nombre} ${color.nombre}`} className={`h-full w-full transition-opacity duration-700 ${version ? "opacity-100" : "opacity-0"}`} />
            {sin3d && <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-[15px] text-tinta/70">Tu navegador no puede mostrar la pieza en 3D, pero podés armar el pedido igual.</p>}
            {!tocada && !sin3d && (
              <span className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-full bg-crema/85 px-3.5 py-1.5 text-[13px] text-tinta/75">{t.girar}</span>
            )}
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 rounded-full bg-crema/90 p-1 shadow-sm">
              {(["adelante", "atras"] as const).map((l) => (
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
                { id: "pieza", texto: t.pasos.pieza },
                { id: "adelante", texto: t.pasos.adelante, hecho: !!(caras.adelante.texto || caras.adelante.imagen) },
                { id: "atras", texto: t.pasos.atras, hecho: !!(caras.atras.texto || caras.atras.imagen) },
                { id: "letra", texto: t.pasos.letra },
              ]}
            />
            <div className="min-h-[19rem] space-y-6 py-6">
              {paso === "pieza" && (
                <>
                  <ul className="divide-y divide-tinta/10 border-y border-tinta/10">
                    {piezasGrabables.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          aria-pressed={p.id === piezaId}
                          onClick={() => {
                            setPiezaId(p.id);
                            setColorId(p.colores[0].id);
                            escena.current?.girarA(-0.35);
                          }}
                          className="flex min-h-[48px] w-full items-center gap-3 text-left"
                        >
                          <span aria-hidden="true" className={`flex h-[18px] w-[18px] items-center justify-center rounded-full border ${p.id === piezaId ? "border-tinta" : "border-tinta/35"}`}>
                            {p.id === piezaId && <span className="h-2.5 w-2.5 rounded-full bg-tinta" />}
                          </span>
                          <span className="text-[16px]">{p.nombre}</span>
                          <span className="ml-auto text-[13px] text-tinta/60">{p.detalle}</span>
                        </button>
                      </li>
                    ))}
                    <li>
                      <button type="button" onClick={armarChapita} className="flex min-h-[56px] w-full items-center gap-3 text-left">
                        <span className="relative -ml-1 block h-7 w-7">
                          <Image src={ofertaChapita.tipos[0].recorte.src} alt="" fill sizes="28px" className="object-contain" />
                        </span>
                        <span className="text-[16px]">Chapita</span>
                        <span className="ml-auto text-[13px] text-marron underline underline-offset-4">Armala acá</span>
                      </button>
                    </li>
                  </ul>
                  {pieza.colores.length > 1 && (
                    <Campo titulo="Color" extra={color.nombre}>
                      <Colores label="Color de la pieza" colores={pieza.colores} valor={color.id} onCambio={setColorId} />
                    </Campo>
                  )}
                </>
              )}

              {(paso === "adelante" || paso === "atras") && (
                <>
                  <div>
                    <label htmlFor="texto-grabado" className="mb-2 flex items-baseline justify-between text-[14px]">
                      Qué grabamos {paso === "adelante" ? "adelante" : "atrás"}
                      <span className="text-[13px] text-tinta/60">
                        {caras[paso].texto.length}/{tope}
                      </span>
                    </label>
                    <textarea
                      id="texto-grabado"
                      rows={pieza.soloTexto ? 1 : 3}
                      maxLength={tope}
                      value={caras[paso].texto}
                      placeholder={t.textoPlaceholder[paso]}
                      onChange={(e) => cambiar(paso, { texto: pieza.soloTexto ? e.target.value.replace(/\n/g, " ") : e.target.value })}
                      className="block w-full resize-none rounded-xl border border-tinta/25 bg-transparent px-4 py-3 text-base outline-none placeholder:text-tinta/45 focus:border-tinta"
                    />
                  </div>
                  {!pieza.soloTexto && (
                    <div>
                      {caras[paso].imagen ? (
                        <button type="button" onClick={() => cambiar(paso, { imagen: undefined, nombreImagen: undefined })} className="min-h-[44px] text-[15px] underline underline-offset-4">
                          {t.sacarFoto}
                        </button>
                      ) : (
                        <label className={`btn-borde w-full cursor-pointer px-4 py-3.5 text-[13px] ${foto === "cargando" ? "pointer-events-none opacity-60" : ""}`}>
                          {foto === "cargando" ? t.fotoCargando : t.foto}
                          <input type="file" accept="image/*" className="sr-only" onChange={(e) => (elegirFoto(paso, e.target.files?.[0]), (e.target.value = ""))} />
                        </label>
                      )}
                      {foto === "error" && <p role="alert" className="mt-2 text-[14px] text-marron">{t.fotoError}</p>}
                    </div>
                  )}
                </>
              )}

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
                        {(caras.adelante.texto || caras.atras.texto || pieza.ejemplo.adelante).split("\n")[0].slice(0, 12)}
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
              <p className="text-[15px]">
                {pieza.nombre} · {color.nombre}
                <span className="float-right">{pieza.precio !== null ? formatearPrecio(pieza.precio) : ""}</span>
              </p>
              {pieza.precio === null && <p className="mt-1 text-[14px] text-tinta/70">{t.precioPendiente}</p>}
              {vacio ? (
                <button type="button" onClick={() => irA("adelante")} className="btn-primario mt-4 w-full py-4 text-sm">
                  Escribir mi grabado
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
