"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { estudioGrabados as t, extraGrabado, type PiezaGrabable } from "@/data/grabados";
import { chapita, ofertaChapita, resenasGoogle, sitio } from "@/data/products";
import { extraPorElementos, letrasChapita, textoGrabado, validarGrabado, type Grabado } from "@/lib/chapita";
import { formatearPrecio } from "@/lib/formato";
import { familia } from "@/lib/fuentes";
import type { Elemento, ponerPieza } from "@/lib/piezas3d";
import { useCarrito } from "../carrito/CarritoProvider";
import { CuandoLlega } from "../CuandoLlega";
import { Estrellas } from "../Estrellas";
import { ValoracionProducto } from "../Valoraciones";
import { Campo, Opciones, Pestanas } from "./Controles";
import { useEscena } from "./useEscena";

type Lado = "adelante" | "atras";
type Paso = "base" | Lado | "letra";
/** `miniatura` = la imagen ya pasada a grabado. `subida` = la original, que viaja con el pedido (solo lo que va al carrito). */
export type Item = Elemento & { id: number; miniatura?: string; subida?: Promise<string | undefined> };
export type Caras = Record<Lado, Item[]>;
/** Todo lo que se elige de una pieza. */
export interface Diseno {
  forma: string;
  color: string;
  letra: string;
  tamano: number;
  caras: Caras;
}
/** `n`: en el combo, cada chapita arranca con una forma distinta. */
export const disenoVacio = (p: PiezaGrabable, n = 0): Diseno => ({ forma: p.formas?.find((f) => f.id === t.cuantas.formas[n])?.id ?? p.formas?.[0].id ?? "", color: p.colores[0].id, letra: letrasChapita[0].id, tamano: 1, caras: { adelante: [], atras: [] } });
let proximoId = 1;
const LADOS = ["adelante", "atras"] as const;
const lleno = (e: Item) => e.tipo === "imagen" || !!e.texto.trim();
const cuantos = (d: Diseno) => LADOS.reduce((n, l) => n + d.caras[l].filter(lleno).length, 0);
const esTelefono = (x: string) => /^[\d +-]+$/.test(x) && x.replace(/\D/g, "").length >= 8 && x.replace(/\D/g, "").length <= 13;

/** El diseño de una chapita, como lo guarda el carrito (lib/chapita.ts). */
function aGrabado(d: Diseno): Grabado {
  const cara = (l: Lado) => {
    const items = d.caras[l].filter(lleno);
    return { textos: items.flatMap((e) => (e.tipo === "texto" ? [e.texto.trim()] : [])), en: items.findIndex((e) => e.tipo === "imagen") };
  };
  const ad = cara("adelante");
  const at = cara("atras");
  // Atrás, el último texto va como teléfono si lo es.
  const tel = esTelefono(at.textos[at.textos.length - 1] ?? "") ? at.textos.pop() : undefined;
  return {
    tipo: d.forma,
    foto: false,
    imagen: ad.en >= 0,
    imagenEn: Math.max(0, ad.en),
    nombre: ad.textos[0] ?? "",
    telefono: ad.textos[1] ?? "",
    atrasImagen: at.en >= 0,
    atrasImagenEn: Math.max(0, at.en),
    atrasTexto: at.textos[0],
    atrasTexto2: at.textos[1],
    atrasTelefono: tel,
    letra: d.letra,
    // La "mediana" es el 120 % de siempre.
    tamLetra: d.tamano * 1.2,
    libre: true,
  };
}

/** La imagen original, para grabar: se sube mientras siguen armando. */
async function subirOriginal(archivo: File) {
  try {
    const { imagenParaSubir } = await import("@/lib/laser");
    const datos = new FormData();
    datos.append("imagen", await imagenParaSubir(archivo));
    const json = (await (await fetch("/api/imagen", { method: "POST", body: datos })).json()) as { ok: boolean; url?: string };
    return json.ok ? json.url : undefined;
  } catch {
    // Sin imagen, /gracias la pide por WhatsApp.
    return undefined;
  }
}

/** El personalizador de una pieza: se gira con el dedo y lleva textos e imágenes adelante y atrás (Santi, 2026-12-22). */
export function EstudioGrabados({
  pieza,
  disenos,
  cuantas,
  onCuantas,
  onDiseno,
  onListo,
  onVolver,
}: {
  pieza: PiezaGrabable;
  /** Uno, o tres con el combo de chapitas. */
  disenos: Diseno[];
  cuantas: 1 | 3;
  onCuantas: (n: 1 | 3) => void;
  onDiseno: (cual: number, cambio: (antes: Diseno) => Diseno) => void;
  /** Ya se sumó al carrito: se arranca de cero. */
  onListo: () => void;
  onVolver: () => void;
}) {
  const seccion = useRef<HTMLElement>(null);
  const { caja, escena, estado, tocada, fallo, prender } = useEscena(seccion, { giro: pieza.formas ? -0.14 : -0.18, tela: !!pieza.carrito });
  const puesta = useRef<ReturnType<typeof ponerPieza> | null>(null);
  const [version, setVersion] = useState(0);
  const { agregar, abrir } = useCarrito();

  const [cual, setCual] = useState(0);
  const actual = Math.min(cual, cuantas - 1);
  const diseno = disenos[actual];
  const { caras, letra, tamano } = diseno;
  const cambiarDiseno = (c: Partial<Diseno>) => onDiseno(actual, (d) => ({ ...d, ...c }));
  const color = pieza.colores.find((c) => c.id === diseno.color) ?? pieza.colores[0];
  const forma = pieza.formas?.find((f) => f.id === diseno.forma);
  // El primer paso es la forma o el color; si no hay nada para elegir, directo a escribir.
  const tieneBase = !!pieza.formas || pieza.colores.length > 1;
  const [paso, setPaso] = useState<Paso>(tieneBase ? "base" : "adelante");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [foto, setFoto] = useState<"" | "cargando" | "error">("");
  const campos = useRef<HTMLUListElement>(null);

  // Con el combo se ven las tres juntas, cada una con su forma y su grabado (Santi, 2026-12-22).
  const formas = disenos.map((d) => d.forma).join("|");
  useEffect(() => {
    if (estado !== "3d") return;
    let vivo = true;
    import("@/lib/piezas3d")
      .then(({ ponerPieza }) => {
        if (!vivo || !escena.current) return;
        puesta.current = ponerPieza(escena.current, pieza, color, formas.split("|"), (n) => {
          setCual(n);
          setAviso("");
        });
        setVersion((v) => v + 1);
      })
      .catch(() => vivo && fallo());
    return () => {
      vivo = false;
      puesta.current = null;
    };
  }, [estado, escena, fallo, pieza, color, formas]);

  useEffect(() => puesta.current?.elegir(actual), [version, actual]);

  const cantidad = cuantos(diseno);
  const vacio = cantidad === 0;
  // El grabado de cada una: lo que escriben o, de entrada, el ejemplo. Solo se rehace la que cambió.
  const pintadas = useRef<{ version: number; de: Diseno[] }>({ version: 0, de: [] });
  useEffect(() => {
    if (!version) return;
    let vivo = true;
    disenos.forEach((d, n) => {
      if (pintadas.current.version === version && pintadas.current.de[n] === d) return;
      const f = familia(d.letra);
      // El canvas necesita el nombre de verdad de la fuente (Jost viene en una variable de CSS).
      const familiaReal = f.familia.replace(/var\((--[\w-]+)\)/, (_, v) => getComputedStyle(document.body).getPropertyValue(v) || getComputedStyle(document.documentElement).getPropertyValue(v) || "sans-serif");
      const ejemplo = { ...pieza.ejemplo, ...(n ? { adelante: t.cuantas.ejemplos[n] } : {}) };
      const ver = (l: Lado): Elemento[] => (cuantos(d) === 0 ? [{ tipo: "texto", texto: ejemplo[l] }] : d.caras[l]);
      const pintar = () => {
        if (!vivo || !puesta.current) return;
        puesta.current.grabar(n, { adelante: ver("adelante"), atras: ver("atras") }, { familia: familiaReal, peso: f.peso }, d.tamano);
        const p = pintadas.current;
        if (p.version !== version) pintadas.current = { version, de: [] };
        pintadas.current.de[n] = d;
      };
      document.fonts.load(`${f.peso} 60px ${familiaReal}`, "Aá").then(pintar, pintar);
    });
    return () => {
      vivo = false;
    };
  }, [version, disenos, pieza]);

  /** `sinTocar`: al cambiar de chapita no se le agrega nada. */
  const irA = (p: Paso, sinTocar?: number) => {
    setPaso(p);
    setFoto("");
    if (p === "adelante") escena.current?.girarA(0);
    if (p === "atras") escena.current?.girarA(Math.PI);
    // Al entrar a un lado vacío ya hay un renglón para escribir.
    if (sinTocar === undefined && (p === "adelante" || p === "atras")) cambiar(p, (v) => (v.length ? v : [{ id: proximoId++, tipo: "texto", texto: "" }]));
  };

  function cambiar(l: Lado, f: (v: Item[]) => Item[]) {
    setAviso("");
    onDiseno(actual, (d) => ({ ...d, caras: { ...d.caras, [l]: f(d.caras[l]) } }));
  }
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
      const nueva: Item = { id: proximoId++, tipo: "imagen", imagen: img, miniatura: grabado, subida: pieza.carrito ? subirOriginal(archivo) : undefined };
      // El renglón vacío del comienzo deja su lugar a la imagen.
      cambiar(l, (v) => [...(v.length === 1 && !lleno(v[0]) ? [] : v), nueva]);
      setFoto("");
    } catch {
      setFoto("error");
    }
  };

  const deMas = Math.max(0, cantidad - extraGrabado.incluidos);
  const extra = extraPorElementos(cantidad);
  const precioDe = (d: Diseno) => {
    const p = pieza.formas?.find((f) => f.id === d.forma)?.precio;
    return p !== undefined ? p : pieza.precio;
  };
  // Con el combo, la tercera chapita va de regalo (los elementos de más se pagan siempre).
  const base = disenos.some((d) => precioDe(d) === null) || pieza.precio === null ? null : pieza.precio * (cuantas === 3 ? 2 : 1);
  const extraTotal = disenos.reduce((n, d) => n + extraPorElementos(cuantos(d)), 0);
  const total = base === null ? null : base + extraTotal;
  const porCarrito = !!pieza.carrito && base !== null;
  const faltaGrabar = disenos.findIndex((d) => cuantos(d) === 0);
  const nombrePieza = [pieza.nombre, forma?.nombre].filter(Boolean).join(" ");
  const describir = (d: Diseno) => {
    const lado = (l: Lado) =>
      d.caras[l]
        .filter(lleno)
        .map((e) => (e.tipo === "imagen" ? "[imagen, te la mando por acá]" : `"${e.texto.trim().replace(/\s*\n\s*/g, " / ")}"`))
        .join(pieza.finita ? " + " : ", abajo ") || "sin grabar";
    return [
      `Pieza: ${[pieza.nombre, pieza.formas?.find((f) => f.id === d.forma)?.nombre].filter(Boolean).join(" ")} (${pieza.colores.find((c) => c.id === d.color)?.nombre})`,
      `Adelante: ${lado("adelante")}`,
      `Atrás: ${lado("atras")}`,
      `Letra: ${letrasChapita.find((f) => f.id === d.letra)?.nombre}, ${t.tamanos.find((x) => x.id === d.tamano)?.nombre.toLowerCase()}`,
    ].join("\n");
  };
  const mensaje = [cuantas === 3 ? "Hola sanzo! Quiero el combo de tres chapitas:" : "Hola sanzo! Quiero un grabado:", ...disenos.map(describir)].join("\n\n");
  const wa = `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(mensaje)}`;
  const unRenglon = pieza.finita || !!pieza.carrito;
  // Lo que el láser no graba en una chapita no se puede escribir.
  const limpiar = (x: string, l: Lado) => {
    const y = unRenglon ? x.replace(/\n/g, " ") : x;
    return pieza.carrito ? y.replace(l === "adelante" ? /[^\p{L}\p{N} .'-]/gu : /[^\p{L}\p{N} .,:;'¿?¡!+-]/gu, "") : y;
  };

  /** Suma la chapita (o las tres) al carrito; si falta grabar alguna, va a esa. */
  async function comprar() {
    const grabados = disenos.map(aGrabado);
    const mal = grabados.findIndex((g, i) => cuantos(disenos[i]) === 0 || Object.keys(validarGrabado(g)).length > 0);
    if (mal >= 0) {
      setCual(mal);
      setPaso("adelante");
      const error = Object.values(validarGrabado(grabados[mal]))[0];
      return setAviso(cuantas === 3 ? `Chapita ${mal + 1}: ${error}` : (error ?? ""));
    }
    setGuardando(true);
    const subida = (d: Diseno, l: Lado) => d.caras[l].find((e) => e.tipo === "imagen")?.subida;
    const urls = await Promise.all(disenos.map((d) => Promise.all([subida(d, "adelante"), subida(d, "atras")])));
    setGuardando(false);
    grabados.forEach((g, i) => agregar(chapita.id, textoGrabado(g), { abrir: false, imagen: urls[i][0], imagenAtras: urls[i][1] }));
    abrir();
    onListo();
  }
  const muestra = (LADOS.flatMap((l) => caras[l]).find((e) => e.tipo === "texto" && e.texto.trim()) as { texto: string } | undefined)?.texto.trim() ?? pieza.ejemplo.adelante;

  const lado = (l: Lado) => {
    const lista = caras[l];
    const tope = pieza.tope?.[l] ?? (pieza.finita ? t.largoMaximoCorto : t.largoMaximo);
    const imagenes = lista.filter((e) => e.tipo === "imagen").length;
    const entraTexto = lista.length < extraGrabado.maximoPorLado && (!pieza.carrito || lista.length - imagenes < 2);
    const entraImagen = lista.length < extraGrabado.maximoPorLado && (!pieza.carrito || imagenes < 1);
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
                  rows={unRenglon ? 1 : Math.min(3, e.texto.split("\n").length)}
                  maxLength={tope}
                  value={e.texto}
                  placeholder={t.textoPlaceholder[l]}
                  onChange={(ev) => {
                    const texto = limpiar(ev.target.value, l);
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
        {(entraTexto || entraImagen) && (
          <div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={!entraTexto} onClick={() => sumarTexto(l)} className="btn-borde min-h-[48px] px-3 text-[13px] disabled:pointer-events-none disabled:opacity-35">
                {t.sumarTexto}
              </button>
              <label className={`btn-borde min-h-[48px] cursor-pointer px-3 text-center text-[13px] ${foto === "cargando" ? "pointer-events-none opacity-60" : !entraImagen ? "pointer-events-none opacity-35" : ""}`}>
                {t.sumarImagen}
                <input type="file" accept="image/*" disabled={!entraImagen} className="sr-only" onChange={(e) => (elegirFoto(l, e.target.files?.[0]), (e.target.value = ""))} />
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
          <div className="flex flex-col items-end gap-1">
            <h1 className="text-xl leading-none md:text-3xl">{pieza.nombre}</h1>
            {pieza.carrito ? (
              <a href="#opiniones" aria-label="Ver las opiniones">
                <ValoracionProducto id={chapita.id} />
              </a>
            ) : (
              <a href="#opiniones" className="flex items-center gap-2 text-[12px] text-tinta/65">
                <Estrellas valor={resenasGoogle.respaldo.promedio} tamano={13} />
                sanzo en Google
              </a>
            )}
          </div>
        </div>
        <div className="grid md:grid-cols-[1.25fr_1fr] md:gap-12">
          {/* En el celu la pieza queda a la vista mientras se escribe. */}
          <div className={`sticky top-0 z-10 h-[44svh] min-h-[300px] overflow-hidden bg-cover ${pieza.carrito ? "bg-[url(/inicio/sabana.jpg)] bg-center" : "bg-[url(/inicio/repisa.jpg)] bg-bottom"} md:top-20 md:h-[620px] md:rounded-[1.4rem]`}>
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

          <div className="flex flex-col px-4 pt-4 md:px-0 md:pt-0">
            {pieza.carrito && ofertaChapita.tresPorDos.activa && pieza.precio !== null && (
              <div className="mb-3">
                <div role="radiogroup" aria-label="Cuántas" className="grid grid-cols-2 gap-2.5">
                  {([1, 3] as const).map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={cuantas === n} onClick={() => (onCuantas(n), setCual(0), setAviso(""))} className={`rounded-2xl border px-4 py-3 text-left transition-colors ${cuantas === n ? "border-tinta bg-lino" : "border-tinta/15 hover:border-tinta/45"}`}>
                      <span className="block text-[15px] leading-tight">{n === 1 ? t.cuantas.una : t.cuantas.tres}</span>
                      <span className="mt-1 block text-[18px]">
                        {formatearPrecio(pieza.precio! * (n === 1 ? 1 : 2))}
                        {n === 3 && <s className="ml-2 text-[14px] text-tinta/55">{formatearPrecio(pieza.precio! * 3)}</s>}
                      </span>
                      {n === 3 && <span className="mt-0.5 block text-[13px] leading-tight text-marron">{t.cuantas.tresDetalle}</span>}
                    </button>
                  ))}
                </div>
                {cuantas === 3 && (
                  <div role="tablist" aria-label="Cuál estás armando" className="mt-2.5 grid grid-cols-3 gap-2.5">
                    {disenos.map((d, n) => {
                      const f = pieza.formas?.find((x) => x.id === d.forma);
                      return (
                        <button key={n} type="button" role="tab" aria-selected={actual === n} onClick={() => (setCual(n), setAviso(""), irA("base", n))} className={`flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border text-[15px] transition-colors ${actual === n ? "border-tinta" : "border-tinta/15 text-tinta/70"}`}>
                          {f && (
                            <span className="relative block h-10 w-9">
                              <Image src={f.foto} alt="" fill sizes="40px" className="object-contain" />
                            </span>
                          )}
                          {n + 1}
                          {cuantos(d) > 0 && <span aria-label="lista" className="h-1.5 w-1.5 rounded-full bg-marron" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            <Pestanas
              label="Pasos"
              valor={paso}
              onCambio={(p) => irA(p)}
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
                      aria-checked={diseno.forma === f.id}
                      onClick={() => cambiarDiseno({ forma: f.id })}
                      className={`flex flex-col items-center rounded-2xl border px-1 pb-3 pt-4 transition-colors ${diseno.forma === f.id ? "border-tinta bg-lino" : "border-tinta/15 hover:border-tinta/45"}`}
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
                      onClick={() => cambiarDiseno({ color: c.id })}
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
                        onClick={() => cambiarDiseno({ letra: f.id })}
                        className={`min-h-[52px] truncate rounded-xl border px-3 text-[19px] transition-colors ${letra === f.id ? "border-tinta" : "border-tinta/20 hover:border-tinta/50"}`}
                        style={{ fontFamily: familia(f.id).familia, fontWeight: familia(f.id).peso }}
                      >
                        {muestra.split("\n")[0].slice(0, 12)}
                      </button>
                    ))}
                  </div>
                  <Campo titulo="Tamaño">
                    <Opciones label="Tamaño de la letra" opciones={t.tamanos} valor={tamano} onCambio={(x) => cambiarDiseno({ tamano: x })} />
                  </Campo>
                </>
              )}
            </div>

            <div className="mt-auto border-t border-tinta/15 pt-5">
              <p className="flex justify-between gap-4 text-[16px]">
                <span>{cuantas === 3 ? t.cuantas.tres : pieza.colores.length > 1 ? `${nombrePieza} · ${color.nombre}` : nombrePieza}</span>
                {total !== null && <span className="whitespace-nowrap">{formatearPrecio(total)}</span>}
              </p>
              {aviso && <p role="alert" className="mt-2 text-[14px] text-marron">{aviso}</p>}
              {deMas > 0 && (
                <p className="mt-1 flex justify-between gap-4 text-[14px] text-tinta/70">
                  <span>
                    {deMas} {deMas === 1 ? "elemento" : "elementos"} de más{cuantas === 3 && ` en la chapita ${actual + 1}`}
                  </span>
                  <span className="whitespace-nowrap">+ {formatearPrecio(extra)}</span>
                </p>
              )}
              {vacio ? (
                <button type="button" onClick={() => irA("adelante")} className="btn-primario mt-4 w-full py-4 text-sm">
                  {cuantas === 3 ? `Grabar la chapita ${actual + 1}` : "Armar mi grabado"}
                </button>
              ) : faltaGrabar >= 0 ? (
                <button type="button" onClick={() => (setCual(faltaGrabar), irA("base", faltaGrabar))} data-no-tapar className="btn-primario mt-4 w-full py-4 text-sm">
                  {t.siguiente} {faltaGrabar + 1}
                </button>
              ) : porCarrito ? (
                <button type="button" onClick={comprar} disabled={guardando} data-no-tapar className="btn-primario mt-4 w-full py-4 text-sm">
                  {guardando ? t.subiendo : cuantas === 3 ? t.agregarTres : t.agregar}
                </button>
              ) : (
                <a href={wa} target="_blank" rel="noopener noreferrer" data-no-tapar className="btn-primario mt-4 w-full py-4 text-sm">
                  {t.boton}
                </a>
              )}
              {porCarrito ? <CuandoLlega className="mt-3" /> : <p className="mt-3 rounded-[0.8rem] border border-marron/35 px-4 py-3 text-[14px] leading-snug text-tinta/80">{t.plazoPendiente}</p>}
              <p className="mt-3 text-[13px] leading-snug text-tinta/65">{t.aviso}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
