"use client";

import { useEffect, useRef, useState } from "react";
import { sitio } from "@/data/products";
import { accesorios, filamentos, letrasNombre, orejas, peinados, perros, pieles, tresd } from "@/data/tresd";
import { colorMasCercano, colorEnFoto } from "@/lib/colorFoto";
import type { Escena } from "@/lib/escena3d";
import type { Figura, ParteColor } from "@/lib/figuras3d";
import { Campo, Colores, Opciones, Pestanas, useCerca } from "./Controles";

const t = tresd.estudio;
type Producto = "figura" | "nombre";
type Paso = "perro" | "vos" | "base";
const TODOS = [...filamentos, ...pieles];
const hex = (id: string) => TODOS.find((f) => f.id === id)?.hex ?? "#888";
const nombreColor = (id: string) => TODOS.find((f) => f.id === id)?.nombre ?? id;

const PARTES: Record<ParteColor, string> = {
  pelo: "Su pelo",
  detalle: "Pecho y hocico",
  accesorio: "Accesorio",
  piel: "Tu piel",
  cabello: "Tu pelo",
  remera: "Remera",
  pantalon: "Pantalón",
  zapatillas: "Zapatillas",
  base: "Base",
  letras: "Letras",
};

/** Prototipo de Sanzo 3D: la figura (o el nombre) en 3D, con colores de filamento y la foto al lado para copiarlos (Santi, 2026-12-22). */
export function Estudio3D() {
  const seccion = useRef<HTMLElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const cerca = useCerca(seccion);
  const [lista, setLista] = useState(false);
  const [puesta, setPuesta] = useState(false);
  const [sin3d, setSin3d] = useState(false);
  const [tocada, setTocada] = useState(false);

  const [producto, setProducto] = useState<Producto>("figura");
  const [paso, setPaso] = useState<Paso>("perro");
  const [quienes, setQuienes] = useState<Figura["quienes"]>("los-dos");
  const [perroId, setPerroId] = useState(perros[0].id);
  const [oreja, setOreja] = useState(perros[0].oreja);
  const [accesorio, setAccesorio] = useState<Figura["accesorio"]>("bandana");
  const [peinado, setPeinado] = useState<Figura["peinado"]>("rulos");
  const [barba, setBarba] = useState(true);
  const [nombre, setNombre] = useState("");
  const [letra, setLetra] = useState<string>("redonda");
  const [colores, setColores] = useState<Record<ParteColor, string>>({
    pelo: perros[0].pelo,
    detalle: perros[0].detalle,
    accesorio: "arena",
    piel: "piel-clara",
    cabello: "chocolate",
    remera: "verde",
    pantalon: "jean",
    zapatillas: "chocolate",
    base: "canela",
    letras: "marfil",
  });
  const [parte, setParte] = useState<ParteColor>("pelo");
  const [foto, setFoto] = useState<string | null>(null);
  const [tomado, setTomado] = useState<{ x: number; y: number; hex: string } | null>(null);

  useEffect(() => {
    if (!cerca || !caja.current) return;
    let vivo = true;
    import("@/lib/escena3d")
      .then(({ crearEscena }) => {
        if (!vivo || !caja.current) return;
        escena.current = crearEscena(caja.current, { luz: 1, casa: true, alTocar: () => setTocada(true) });
        escena.current.grupo.rotation.y = -0.12;
        setLista(true);
      })
      .catch(() => vivo && setSin3d(true));
    return () => {
      vivo = false;
      escena.current?.destruir();
      escena.current = null;
      setLista(false);
    };
  }, [cerca]);

  useEffect(() => {
    if (!lista) return;
    let vivo = true;
    const sigue = () => vivo && !!escena.current;
    import("@/lib/figuras3d")
      .then(async ({ ponerFigura, ponerCartel }) => {
        if (!sigue()) return;
        if (producto === "nombre") await ponerCartel(escena.current!, { nombre: nombre || "Kala", letra, colorLetras: hex(colores.letras), colorBase: hex(colores.base) }, sigue);
        else
          await ponerFigura(
            escena.current!,
            { quienes, perro: perroId, oreja, accesorio, peinado, barba, nombre: nombre || "Kala", colores: Object.fromEntries(Object.entries(colores).map(([k, v]) => [k, hex(v)])) as Record<ParteColor, string> },
            sigue,
          );
        if (vivo) setPuesta(true);
      })
      .catch(() => vivo && setSin3d(true));
    return () => {
      vivo = false;
    };
  }, [lista, producto, quienes, perroId, oreja, accesorio, peinado, barba, nombre, letra, colores]);

  useEffect(() => () => void (foto && URL.revokeObjectURL(foto)), [foto]);

  // Qué partes se pueden pintar según lo que se está armando.
  const partes: ParteColor[] =
    producto === "nombre"
      ? ["letras", "base"]
      : paso === "perro"
        ? ["pelo", "detalle", ...(accesorio === "nada" ? [] : (["accesorio"] as const))]
        : paso === "vos"
          ? ["piel", ...(peinado === "nada" && !barba ? [] : (["cabello"] as const)), "remera", "pantalon", "zapatillas"]
          : ["base", "letras"];
  const activa = partes.includes(parte) ? parte : partes[0];
  const paleta = activa === "piel" ? pieles : filamentos;
  const pintar = (id: string) => setColores((c) => ({ ...c, [activa]: id }));

  const elegirPerro = (id: string) => {
    const p = perros.find((x) => x.id === id)!;
    setPerroId(id);
    setOreja(p.oreja);
    setColores((c) => ({ ...c, pelo: p.pelo, detalle: p.detalle }));
  };

  const tocarFoto = (e: React.MouseEvent<HTMLImageElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    const visto = colorEnFoto(e.currentTarget, x, y);
    setTomado({ x, y, hex: visto });
    pintar(colorMasCercano(visto, paleta).id);
  };

  const usados: ParteColor[] =
    producto === "nombre"
      ? ["letras", "base"]
      : ["pelo", "detalle", ...(accesorio === "nada" ? [] : (["accesorio"] as const)), ...(quienes === "perro" ? [] : ([...["piel"], ...(peinado === "nada" && !barba ? [] : ["cabello"]), "remera", "pantalon", "zapatillas"] as ParteColor[])), "base", "letras"];
  const elegido = <T extends { id: string; nombre: string }>(l: readonly T[], id: string) => l.find((x) => x.id === id)?.nombre.toLowerCase();
  const mensaje = [
    `Hola sanzo! Quiero que me avisen cuando arranque Sanzo 3D.`,
    producto === "nombre"
      ? `Nombre en 3D: "${nombre || "a definir"}", letra ${elegido(letrasNombre, letra)}`
      : `Figura: ${elegido(t.quienes, quienes)}. Perro: ${elegido(perros, perroId)}, orejas ${elegido(orejas, oreja)}, accesorio: ${elegido(accesorios, accesorio)}.${quienes === "los-dos" ? ` Yo: pelo ${elegido(peinados, peinado)}${barba ? ", con barba" : ""}.` : ""} Nombre en la base: ${nombre || "a definir"}`,
    `Colores: ${usados.map((p) => `${PARTES[p].toLowerCase()} ${nombreColor(colores[p]).toLowerCase()}`).join(", ")}`,
  ].join("\n");
  const wa = `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(mensaje)}`;

  const campoNombre = (
    <div>
      <label htmlFor="nombre-3d" className="mb-2 flex items-baseline justify-between text-[14px]">
        {producto === "nombre" ? "Nombre" : "Nombre en la base"}
        <span className="text-[13px] text-tinta/60">
          {nombre.length}/{t.largoNombre}
        </span>
      </label>
      <input
        id="nombre-3d"
        value={nombre}
        maxLength={t.largoNombre}
        placeholder="Kala"
        autoComplete="off"
        onChange={(e) => setNombre(e.target.value.replace(/[^\p{Script=Latin}\d .\-'&!]/gu, ""))}
        className="block w-full rounded-xl border border-tinta/25 bg-transparent px-4 py-3 text-base outline-none placeholder:text-tinta/45 focus:border-tinta"
      />
    </div>
  );

  return (
    <section ref={seccion} id="como-te-quedaria" aria-labelledby="estudio3d-titulo" className="scroll-mt-16 border-t border-tinta/10 py-16 md:px-8 md:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 px-4 text-center md:mb-12">
          <h2 id="estudio3d-titulo" className="titulo-seccion">
            {t.titulo}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] text-tinta/75 md:text-base">{t.bajada}</p>
        </div>

        <div className="grid md:grid-cols-[1.25fr_1fr] md:gap-12">
          <div className="sticky top-0 z-10 h-[44svh] min-h-[300px] md:top-20 md:h-[640px]">
            <div className="flex h-full overflow-hidden bg-gradient-to-b from-lino to-[#dccbb3] md:rounded-[1.4rem]">
              {foto && (
                <div className="flex w-[42%] flex-none items-center justify-center bg-tinta/90 p-1.5">
                  <span className="relative block max-h-full">
                    {/* eslint-disable-next-line @next/next/no-img-element -- es la foto del cliente, local */}
                    <img src={foto} alt="Tu foto" onClick={tocarFoto} className="block max-h-[42svh] w-auto max-w-full cursor-crosshair rounded-md md:max-h-[620px]" />
                    {tomado && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-crema shadow-md"
                        style={{ left: `${tomado.x * 100}%`, top: `${tomado.y * 100}%`, backgroundColor: tomado.hex }}
                      />
                    )}
                  </span>
                </div>
              )}
              <div className="relative min-w-0 flex-1 bg-[url(/inicio/mesa.jpg)] bg-cover bg-bottom">
                <div ref={caja} role="img" aria-label="Vista en 3D de la figura" className={`absolute inset-0 transition-opacity duration-700 ${puesta ? "opacity-100" : "opacity-0"}`} />
                {sin3d && <p className="absolute inset-0 flex items-center justify-center px-8 text-center text-[15px] text-tinta/70">Tu navegador no puede mostrar la figura en 3D.</p>}
                {!tocada && !sin3d && (
                  <span className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-full bg-crema/85 px-3.5 py-1.5 text-[13px] text-tinta/75">{t.girar}</span>
                )}
                {!sin3d && <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-tinta/80 px-3.5 py-1.5 text-[13px] text-crema">{t.ilustrativo}</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-col px-4 pt-4 md:px-0 md:pt-0">
            <div role="radiogroup" aria-label="Qué querés ver" className="mb-4 flex rounded-full bg-lino p-1">
              {t.productos.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={producto === p.id} onClick={() => setProducto(p.id as Producto)} className={`min-h-[44px] flex-1 rounded-full text-[15px] transition-colors ${producto === p.id ? "bg-crema shadow-sm" : "text-tinta/70"}`}>
                  {p.texto}
                </button>
              ))}
            </div>

            {producto === "figura" && (
              <Pestanas
                label="Partes de la figura"
                valor={paso}
                onCambio={(p) => {
                  setPaso(p);
                  setTomado(null);
                }}
                opciones={[{ id: "perro", texto: "Tu perro" }, ...(quienes === "los-dos" ? [{ id: "vos" as const, texto: "Vos" }] : []), { id: "base", texto: "Base" }]}
              />
            )}

            <div className="space-y-6 py-6">
              {producto === "figura" && paso === "perro" && (
                <>
                  <Opciones label="Quiénes van" opciones={t.quienes as { id: Figura["quienes"]; nombre: string }[]} valor={quienes} onCambio={setQuienes} />
                  <Campo titulo="Se parece a">
                    <Opciones label="Tipo de perro" opciones={perros} valor={perroId} onCambio={elegirPerro} />
                  </Campo>
                  <Campo titulo="Orejas">
                    <Opciones label="Orejas" opciones={orejas} valor={oreja} onCambio={setOreja} />
                  </Campo>
                  <Campo titulo="Accesorio">
                    <Opciones label="Accesorio" opciones={[...accesorios]} valor={accesorio} onCambio={setAccesorio} />
                  </Campo>
                </>
              )}
              {producto === "figura" && paso === "vos" && (
                <Campo titulo="Tu pelo">
                  <Opciones label="Tu pelo" opciones={[...peinados]} valor={peinado} onCambio={setPeinado} />
                  <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px]">
                    <input type="checkbox" checked={barba} onChange={(e) => setBarba(e.target.checked)} className="h-5 w-5 accent-tinta" />
                    Con barba
                  </label>
                </Campo>
              )}
              {producto === "figura" && paso === "base" && campoNombre}
              {producto === "nombre" && (
                <>
                  {campoNombre}
                  <Campo titulo="Letra">
                    <Opciones label="Letra" opciones={[...letrasNombre]} valor={letra} onCambio={setLetra} />
                  </Campo>
                </>
              )}

              <div className="border-t border-tinta/10 pt-5">
                <div role="radiogroup" aria-label="Qué parte pintás" className="-mx-1 mb-3 flex flex-wrap">
                  {partes.map((p) => (
                    <button key={p} type="button" role="radio" aria-checked={activa === p} onClick={() => (setParte(p), setTomado(null))} className={`flex min-h-[44px] items-center gap-2 rounded-full px-3 text-[14px] ${activa === p ? "bg-lino" : "text-tinta/70"}`}>
                      <span aria-hidden="true" className="h-4 w-4 rounded-full border border-tinta/25" style={{ backgroundColor: hex(colores[p]) }} />
                      {PARTES[p]}
                    </button>
                  ))}
                </div>
                <Campo titulo="Color" extra={nombreColor(colores[activa])}>
                  <Colores label={`Color: ${PARTES[activa]}`} colores={paleta} valor={colores[activa]} onCambio={pintar} />
                </Campo>
              </div>

              {producto === "figura" && (
                <div className="border-t border-tinta/10 pt-5">
                  {foto ? (
                    <button type="button" onClick={() => (setFoto(null), setTomado(null))} className="min-h-[44px] text-[15px] underline underline-offset-4">
                      {t.fotoSacar}
                    </button>
                  ) : (
                    <label className="btn-borde w-full cursor-pointer px-4 py-3.5 text-[13px]">
                      {t.foto}
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          const a = e.target.files?.[0];
                          if (a) setFoto(URL.createObjectURL(a));
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                  <p className="mt-2 text-[13px] leading-snug text-tinta/65">{t.fotoAyuda}</p>
                </div>
              )}
            </div>

            <div className="mt-auto border-t border-tinta/15 pt-5">
              <a href={wa} target="_blank" rel="noopener noreferrer" data-no-tapar className="btn-primario w-full py-4 text-sm">
                {t.boton}
              </a>
              <p className="mt-3 text-[13px] leading-snug text-tinta/65">{t.aviso}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
