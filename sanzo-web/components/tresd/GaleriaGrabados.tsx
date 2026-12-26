"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { chapitaEnCorto } from "@/data/comparaciones";
import { combosGrabados, estudioGrabados as t, piezasGrabables, precioSeparado, type ComboGrabado, type PiezaGrabable } from "@/data/grabados";
import { grabados } from "@/data/inicio";
import { chapita } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";
import { CabezaApartado } from "../CabezaApartado";
import { ComparacionSimple } from "../Comparacion";
import { hayResenas, ResenasProducto } from "../Valoraciones";
import { VideosPieza } from "../VideosPieza";
import { CombosGrabados, PasosCombo } from "./CombosGrabados";
import { EstudioGrabados, disenoVacio, type Diseno } from "./EstudioGrabados";

const vistaDe = (pieza?: string | null, cuantas?: string | null) => ({ pieza: piezasGrabables.find((p) => p.id === pieza) ?? null, cuantas: (cuantas === "3" ? 3 : 1) as 1 | 3 });
const deUrl = () => {
  const q = new URLSearchParams(location.search);
  return vistaDe(q.get("pieza"), q.get("cuantas"));
};
const tresVacios = (p: PiezaGrabable) => [0, 1, 2].map((n) => disenoVacio(p, n));

/** "Desde $X" y, en el combo, lo que saldría por separado. Sin precio cargado no muestra nada. */
function PrecioPieza({ pieza: p }: { pieza: PiezaGrabable }) {
  if (p.precio === null) return null;
  return (
    <span className="mt-1.5 block text-[16px]">
      {p.formas?.some((f) => f.precio !== undefined && f.precio !== p.precio) && <span className="text-[14px] text-tinta/65">Desde </span>}
      {formatearPrecio(p.precio)}
      {p.trae && <s className="ml-2 text-[14px] text-tinta/60">{formatearPrecio(precioSeparado(p, p.formas?.find((f) => f.precio === p.precio)?.id) ?? 0)}</s>}
    </span>
  );
}

/**
 * Grabados: primero todas las piezas en fotos (Renzo, 2026-12-26), después los combos. "Personalizar" muestra el video de la pieza y de ahí un botón lleva a armarla; en el celu, en una pantalla propia.
 * La pieza queda en la dirección (?pieza=termo): se puede compartir y el "atrás" del celu vuelve a la galería.
 */
export function GaleriaGrabados({ inicial, enPrueba }: { inicial?: { pieza?: string; cuantas?: string }; /** En la versión de prueba se ven los lugares de los videos que faltan. */ enPrueba?: boolean }) {
  // La pieza del link llega del servidor: así se abre directo en ella, sin mostrar antes la galería.
  const [{ pieza, cuantas }, setVista] = useState(() => vistaDe(inicial?.pieza, inicial?.cuantas));
  // Cada pieza guarda lo suyo aunque se vuelva a la galería.
  const [disenos, setDisenos] = useState<Record<string, Diseno[]>>({});
  // Cambia también al tocar "Grabados" en el menú estando adentro de una pieza.
  const busqueda = useSearchParams();
  /** El combo que está armando y por qué pieza va. */
  const [armando, setArmando] = useState<{ combo: ComboGrabado; van: number } | null>(null);
  const arriba = useRef<HTMLDivElement>(null);
  /** La que sigue de un combo: va derecho a armar, porque el video ya lo vieron con la primera. */
  const [directa, setDirecta] = useState<string | null>(null);
  /** Por dónde iban en la galería, para volver ahí. */
  const volverA = useRef<number | null>(null);

  useEffect(() => {
    const leer = () => setVista(deUrl());
    leer();
    const alVolver = () => {
      setDirecta(null);
      setArmando(null);
      leer();
    };
    window.addEventListener("popstate", alVolver);
    return () => window.removeEventListener("popstate", alVolver);
  }, [busqueda]);
  useEffect(() => {
    if (pieza || volverA.current === null) return;
    window.scrollTo({ top: volverA.current, behavior: "instant" });
    volverA.current = null;
    history.scrollRestoration = "auto";
  }, [pieza]);
  useEffect(() => () => void (history.scrollRestoration = "auto"), []);

  const direccion = (p: PiezaGrabable | null, n: 1 | 3) => {
    const url = new URL(location.href);
    url.hash = "";
    if (p) url.searchParams.set("pieza", p.id);
    else url.searchParams.delete("pieza");
    if (p && n === 3) url.searchParams.set("cuantas", "3");
    else url.searchParams.delete("cuantas");
    return url;
  };
  /** `enLugar`: la que sigue de un combo ocupa el lugar de la anterior, así al salir se vuelve a la galería. */
  const ir = (p: PiezaGrabable | null, n: 1 | 3 = 1, enLugar = false) => {
    // La galería vuelve sola a su lugar (abajo): si también lo hace el navegador, a veces se cruzan y queda a mitad de camino.
    if (p && !pieza) {
      volverA.current = window.scrollY;
      history.scrollRestoration = "manual";
    }
    if (enLugar) history.replaceState(null, "", direccion(p, n));
    else history.pushState(null, "", direccion(p, n));
    setDirecta(enLugar && p ? p.id : null);
    setVista({ pieza: p, cuantas: n });
    if (p || volverA.current === null) requestAnimationFrame(() => arriba.current?.scrollIntoView({ behavior: "instant", block: "start" }));
  };

  const piezaDe = (id: string) => piezasGrabables.find((p) => p.id === id)!;
  const armarCombo = (c: ComboGrabado) => {
    setArmando(c.arma.length > 1 ? { combo: c, van: 0 } : null);
    ir(piezaDe(c.arma[0]), c.veces ?? 1);
  };
  const personalizar = (p: PiezaGrabable) => (setArmando(null), ir(p));
  // Si se fue a otra pieza, deja de armar el combo.
  const enCombo = armando && pieza?.id === armando.combo.arma[armando.van] ? armando : null;
  const faltaOtra = !!enCombo && enCombo.van < enCombo.combo.arma.length - 1;
  /** Ya se sumó al carrito: se arranca de cero, o sigue la próxima pieza del combo. */
  const alListo = (p: PiezaGrabable) => {
    setDisenos((d) => ({ ...d, [p.id]: tresVacios(p) }));
    if (!enCombo) return;
    if (!faltaOtra) return setArmando(null);
    setArmando({ combo: enCombo.combo, van: enCombo.van + 1 });
    ir(piezaDe(enCombo.combo.arma[enCombo.van + 1]), 1, true);
  };

  // El mate con bombilla está con los combos.
  const resto = piezasGrabables.filter((p) => p !== pieza && !p.trae);
  /** En una pieza, los combos que la llevan. */
  const combos = pieza ? combosGrabados.filter((c) => c.arma.some((id) => id === pieza.id || piezaDe(id).trae?.includes(pieza.id) || piezaDe(id).formas?.some((f) => f.sola === pieza.id)) && !(c.arma.length === 1 && c.arma[0] === pieza.id)) : combosGrabados;

  return (
    <div ref={arriba} id="personalizar" className="scroll-mt-28">
      {pieza ? (
        <>
        {enCombo && <PasosCombo combo={enCombo.combo} van={enCombo.van} nombres={enCombo.combo.arma.map((id) => piezaDe(id).nombre)} onSalir={() => setArmando(null)} />}
        <EstudioGrabados
          key={pieza.id}
          pieza={pieza}
          disenos={(disenos[pieza.id] ?? tresVacios(pieza)).slice(0, cuantas)}
          cuantas={cuantas}
          onCuantas={(n) => {
            history.replaceState(null, "", direccion(pieza, n));
            setVista({ pieza, cuantas: n });
          }}
          onDiseno={(cual, f) => setDisenos((d) => ({ ...d, [pieza.id]: (d[pieza.id] ?? tresVacios(pieza)).map((x, i) => (i === cual ? f(x) : x)) }))}
          onListo={() => alListo(pieza)}
          onVolver={() => ir(null)}
          sigue={faltaOtra}
          directo={directa === pieza.id}
          titulo={enCombo ? `${enCombo.combo.nombre} · ${enCombo.van + 1} de ${enCombo.combo.arma.length}` : undefined}
        />
        </>
      ) : (
        <>
          <CabezaApartado titulo={grabados.titulo} bajada={grabados.bajada} grande />
          {/* Todo lo que se graba, de a dos y con su botón, en lugar de la demo (Renzo, 2026-12-26). */}
          <ul aria-label={grabados.titulo} className="mx-auto grid max-w-7xl grid-cols-2 gap-x-3 gap-y-7 px-4 md:gap-x-5 md:gap-y-10 md:px-8 lg:grid-cols-5">
            {piezasGrabables.map((p, i) => (
              <li key={p.id} className="flex flex-col">
                <button type="button" onClick={() => personalizar(p)} aria-hidden="true" tabIndex={-1} className="group relative block aspect-[4/3] w-full overflow-hidden rounded-[1.1rem] bg-lino">
                  <Image src={p.fotoInicio} alt="" fill priority={i < 4} sizes="(min-width: 1024px) 240px, 50vw" className="object-cover transition-transform duration-[1200ms] ease-suave md:group-hover:scale-[1.04]" />
                </button>
                <h2 className="mt-2.5 text-[17px] leading-tight md:text-[19px]">{p.nombre}</h2>
                <PrecioPieza pieza={p} />
                <div className="mt-auto pt-2.5">
                  <button type="button" onClick={() => personalizar(p)} aria-label={`${t.galeria.boton}: ${p.nombre}`} className="btn-primario min-h-[44px] w-full px-2 py-3 text-[12px]">
                    {t.galeria.boton}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {!enCombo && combos.length > 0 && <CombosGrabados combos={combos} onArmar={armarCombo} />}
      {pieza?.carrito && <ComparacionSimple {...chapitaEnCorto} />}
      {pieza && <VideosPieza id={pieza.id} nombre={pieza.nombre} enPrueba={enPrueba} />}
      {/* Las demás piezas, debajo del personalizador, para seguir bajando y verlas (como Rimowa; Santi, 2026-12-23). En el inicio ya están arriba. */}
      {pieza && (
        <section aria-labelledby="resto-titulo" className="mx-auto max-w-7xl px-4 pb-16 pt-14 md:px-8 md:pb-24 md:pt-20">
          <h2 id="resto-titulo" className="titulo-seccion mb-8 text-center md:mb-12">
            {t.galeria.otras}
          </h2>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-5 md:gap-y-10 xl:grid-cols-5">
            {resto.map((p, i) => (
              <li key={p.id} className={i === resto.length - 1 && resto.length % 2 ? "col-span-2 md:col-span-1" : ""}>
                <button type="button" onClick={() => personalizar(p)} aria-label={`${t.galeria.boton}: ${p.nombre}`} className="group block w-full text-left">
                  <span className={`relative block w-full overflow-hidden rounded-[1.1rem] bg-lino ${i === resto.length - 1 && resto.length % 2 ? "aspect-[7/4] md:aspect-[4/5]" : "aspect-[4/5]"}`}>
                    <Image src={p.foto} alt="" fill sizes="(min-width: 768px) 320px, 50vw" className="object-cover transition-transform duration-[1200ms] ease-suave md:group-hover:scale-[1.04]" />
                  </span>
                  <span className="mt-3 block text-[19px] leading-tight md:text-[21px]">{p.nombre}</span>
                  <span className="mt-0.5 block text-[14px] text-tinta/65">{p.detalle}</span>
                  <PrecioPieza pieza={p} />
                  <span className="mt-2 inline-block text-[14px] text-marron underline underline-offset-4">{t.galeria.boton}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* Las opiniones: de la chapita en la galería y en la chapita; en las piezas que todavía no tienen, las de la tienda. */}
      <section id="opiniones" className="mx-auto max-w-5xl scroll-mt-28 px-4 py-16 md:px-8 md:py-24">
        {!pieza || pieza.carrito ? <ResenasProducto key="chapita" id={chapita.id} titulo={grabados.resenas} grande /> : <ResenasProducto key={pieza.id} id={pieza.id} titulo={hayResenas(pieza.id) ? `Lo que dicen: ${pieza.nombre.toLowerCase()}` : grabados.resenasTienda} minimo={hayResenas(pieza.id) ? 0 : 6} grande />}
      </section>
    </div>
  );
}
