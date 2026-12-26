"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { trabarScroll } from "@/lib/scroll";
import { chapita, ofertaChapita as oferta } from "@/data/products";
import { MAX_ATRAS, elementosDe, extraPorElementos, letrasChapita, tipoChapita, textoGrabado, validarGrabado, type ErroresGrabado } from "@/lib/chapita";
import { esTelefono } from "@/lib/telefono";
import { extraGrabado } from "@/data/grabados";
import { familia } from "@/lib/fuentes";
import { imagenParaSubir } from "@/lib/laser";
import { formatearPrecio } from "@/lib/formato";

import { IconoCerrar } from "../Iconos";
import { EfectivoChapita, GarantiaChapita } from "../GarantiaChapita";

const TAM_LETRA_CHAPITA = 1.2;

/** Pasos del grabado, como en el personalizador de los parches. */
const PASOS = ["Forma", "Adelante", "Atrás", "Letra"];
/** Paso de cada campo con error, para volver ahí. */
type Lado = "adelante" | "atras";
type ImagenTipo = "" | "carita" | "otra";
interface Cara {
  imagenTipo: ImagenTipo;
  imagen: { nombre: string; estado: "subiendo" | "ok" | "error"; url?: string } | null;
  nombre: string;
  telefono: string;
}
const caraVacia = (): Cara => ({ imagenTipo: "", imagen: null, nombre: "", telefono: "" });
const PASO_DE: Record<string, string> = { tipo: "Forma", nombre: "Adelante", telefono: "Adelante", atrasTexto: "Atrás", atrasTelefono: "Atrás" };

interface Props {
  abierta: boolean;
  /** Sumó la chapita: llega el texto del grabado ("Corazón · Coco · Tel. 11 2345 6789"). */
  /** `imagen`: link de la imagen que subió para grabar (si subió una). */
  onSumar: (texto: string, imagen?: string, imagenAtras?: string) => void;
  onNo: () => void;
  /** "oferta": cartel al comprar (con Agregar y precio). "combo": la chapita viene en el combo (o se compra suelta), directo a personalizar. */
  modo?: "oferta" | "combo";
  /** Título de arriba en vez del de siempre (ej. "Chapita 2 de 3" en el Combo Manada). */
  titulo?: string;
  /** Black Friday: viene con el kit, así que la chapita es de regalo (textos y precio de `oferta.regaloKit`). */
  regalo?: boolean;
}

/**
 * Cartel que aparece al comprar: primero la pieza con "Agregar"; al tocarlo, el grabado con el mismo formato
 * que el personalizador de los parches: pantalla completa, la chapita sin fondo sobre lino arriba y los pasos abajo.
 */
export function OfertaChapita({ abierta, onSumar, onNo, modo = "oferta", titulo, regalo }: Props) {
  const bf = regalo ? oferta.regaloKit : null;
  const precioCartel = bf ? 0 : oferta.precio;
  const ref = useRef<HTMLDialogElement>(null);
  const liberar = useRef<(() => void) | null>(null);
  useEffect(() => () => liberar.current?.(), []);
  const id = useId();
  const [paso, setPaso] = useState<"cartel" | "personalizar">("cartel");
  const [tipo, setTipo] = useState((oferta.tipos.find((t) => !t.agotado) ?? oferta.tipos[0])?.id ?? "");
  // Cada cara (adelante y atrás) lleva lo mismo: imagen (ninguna, su carita u otra), nombre y teléfono
  // (Santino, 2026-12-12). La imagen que suben se guarda tal cual y llega al Hub con el pedido (en la vista solo se
  // ve un círculo con "Tu imagen"). Con imagen en una cara, el teléfono no entra bien: va en la otra.
  const [caras, setCaras] = useState<Record<Lado, Cara>>({ adelante: caraVacia(), atras: caraVacia() });
  const subidas = useRef<Partial<Record<Lado, Promise<string | undefined>>>>({});
  const [guardando, setGuardando] = useState(false);
  const ad = caras.adelante;
  const at = caras.atras;
  const cambiarCara = (lado: Lado, cambios: Partial<Cara>) => setCaras((c) => ({ ...c, [lado]: { ...c[lado], ...cambios } }));
  // Qué se ve en la vista: una cara, o las dos juntas (en el último paso, para ver cómo queda).
  const [caraVista, setCaraVista] = useState<Lado | "ambas">("adelante");
  const [letra, setLetra] = useState(letrasChapita[0]?.id ?? "jost");
  // Tamaño de letra fijo (Santino, 2026-12-03): 120 %, que queda bien en todas las formas. Solo se elige el tipo de letra.
  const tamLetra = TAM_LETRA_CHAPITA;
  const [pasoGrabado, setPasoGrabado] = useState(0);
  const [errores, setErrores] = useState<ErroresGrabado>({});
  // Si lo que compra ya trae la chapita (combo), el cartel no se muestra nunca: directo a personalizar.
  const verCartel = modo === "oferta" && paso === "cartel";

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) {
      setErrores({});
      setPasoGrabado(0);
      setCaraVista("adelante");
      // Black Friday con el kit: la chapita es gratis, así que va directo a grabarla (Renzo, 2026-11-27).
      setPaso(modo === "combo" || regalo ? "personalizar" : "cartel");
      liberar.current?.();
      liberar.current = trabarScroll();
      d.showModal();
    } else if (!abierta && d.open) d.close();
  }, [abierta, modo, regalo]);

  const grabado = () => ({
    tipo,
    foto: ad.imagenTipo === "carita",
    imagen: ad.imagenTipo === "otra",
    nombre: ad.nombre,
    telefono: ad.telefono,
    atrasFoto: at.imagenTipo === "carita",
    atrasImagen: at.imagenTipo === "otra",
    atrasTexto: at.nombre,
    atrasTelefono: at.telefono,
  });

  /** Revisa lo que hay que grabar; si falta algo, vuelve a ese paso y marca el campo. */
  function revisar() {
    const e = validarGrabado(grabado());
    setErrores(e);
    const campo = Object.keys(e)[0];
    if (!campo) return true;
    cambiarPaso(PASOS.indexOf(PASO_DE[campo] ?? "Adelante"));
    window.setTimeout(() => document.getElementById(`${id}-${campo}`)?.focus(), 50);
    return false;
  }

  /** Cambia de paso y da vuelta la vista: en "Atrás" se ve la parte de atrás y en "Letra" las dos. */
  function cambiarPaso(i: number) {
    setPasoGrabado(i);
    setCaraVista(PASOS[i] === "Atrás" ? "atras" : PASOS[i] === "Letra" ? "ambas" : "adelante");
  }

  /** Ir a un paso: para pasar a "Letra" lo de adelante y atrás tiene que estar completo. */
  function irAPaso(i: number) {
    if (i > PASOS.indexOf("Atrás") && !revisar()) return;
    cambiarPaso(i);
  }

  /** Elegir imagen en una cara: si ya había puesto teléfono ahí, se pasa solo a la otra (si la otra no tiene imagen). */
  function elegirImagen(lado: Lado, v: ImagenTipo) {
    setErrores({});
    const otro: Lado = lado === "adelante" ? "atras" : "adelante";
    setCaras((c) => {
      const n = { ...c, [lado]: { ...c[lado], imagenTipo: v } };
      if (v && c[lado].telefono.trim()) {
        // Adelante el segundo texto es libre: atrás va como teléfono solo si lo es; si no, como texto.
        const campo = lado === "atras" || c[lado].telefono.replace(/\D/g, "").length >= 8 ? "telefono" : "nombre";
        if (!c[otro].imagenTipo && !c[otro][campo].trim()) n[otro] = { ...c[otro], [campo]: c[lado].telefono };
        n[lado] = { ...n[lado], telefono: "" };
      }
      if (!v) n[lado] = { ...n[lado], imagen: null };
      return n;
    });
    if (!v) delete subidas.current[lado];
  }

  async function sumar() {
    if (!revisar()) return;
    // Si alguna imagen todavía se está subiendo, la esperamos (el botón dice "Guardando imagen…").
    setGuardando(true);
    const url = ad.imagenTipo ? await (subidas.current.adelante ?? Promise.resolve(ad.imagen?.url)) : undefined;
    const urlAtras = at.imagenTipo ? await (subidas.current.atras ?? Promise.resolve(at.imagen?.url)) : undefined;
    setGuardando(false);
    onSumar(textoGrabado({ ...grabado(), letra, tamLetra, telefonoModerna: true }), url, urlAtras);
  }

  /** La imagen se sube tal cual (sin vista previa): la pasamos a grabado nosotros. */
  function subirImagen(lado: Lado, archivo?: File) {
    if (!archivo) return;
    cambiarCara(lado, { imagen: { nombre: archivo.name, estado: "subiendo" } });
    subidas.current[lado] = (async () => {
      try {
        const datos = new FormData();
        datos.append("imagen", await imagenParaSubir(archivo));
        const res = await fetch("/api/imagen", { method: "POST", body: datos });
        const json = (await res.json()) as { ok: boolean; url?: string };
        if (!json.ok || !json.url) throw new Error("Sin link");
        cambiarCara(lado, { imagen: { nombre: archivo.name, estado: "ok", url: json.url } });
        return json.url;
      } catch {
        cambiarCara(lado, { imagen: { nombre: archivo.name, estado: "error" } });
        return undefined;
      }
    })();
  }

  /** El formulario de una cara: imagen, nombre y teléfono (el teléfono no va si esa cara lleva imagen). */
  function formCara(lado: Lado) {
    const c = caras[lado];
    const otra = caras[lado === "adelante" ? "atras" : "adelante"];
    const pre = lado === "adelante" ? "" : "atras";
    const campo = (n: "nombre" | "telefono") => (pre ? `${pre}${n === "nombre" ? "Texto" : "Telefono"}` : n) as keyof ErroresGrabado;
    const maxNombre = lado === "adelante" ? oferta.maxNombre : MAX_ATRAS;
    return (
      <>
        {lado === "atras" && <p className="text-[13px] leading-relaxed text-tinta/65">Opcional: grabá también la parte de atrás. Si la querés lisa, seguí.</p>}
        <fieldset>
          <legend className="eyebrow mb-3">¿Lleva imagen?</legend>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                ["", oferta.foto.opciones.ninguna],
                ["carita", oferta.foto.opciones.carita],
                ["otra", oferta.foto.opciones.otra],
              ] as const
            ).map(([v, texto]) => (
              <button
                key={v}
                type="button"
                onClick={() => elegirImagen(lado, v)}
                className={`h-11 border text-[10px] uppercase tracking-[0.12em] transition-colors ${c.imagenTipo === v ? "border-tinta bg-tinta text-crema" : "border-tinta/20"}`}
              >
                {texto}
              </button>
            ))}
          </div>
          {c.imagenTipo && (
            <div className="mt-3 animate-entrada">
              <p className="text-[12px] leading-relaxed text-tinta/70">{c.imagenTipo === "carita" ? oferta.foto.detalleCarita : oferta.foto.detalleOtra}</p>
              <label className="btn mt-3 flex w-full cursor-pointer items-center justify-center border border-dashed border-tinta/60 py-3 text-[11px] text-tinta">
                {c.imagen ? "Cambiar imagen" : oferta.foto.elegir}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    subirImagen(lado, e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {c.imagen && (
                <p className="mt-2 flex items-center gap-2 text-[12px] leading-relaxed text-tinta/70" aria-live="polite">
                  {c.imagen.estado === "subiendo" && (
                    <>
                      <span aria-hidden="true" className="h-3 w-3 shrink-0 animate-spin rounded-full border border-tinta/30 border-t-tinta" />
                      Subiendo {c.imagen.nombre}…
                    </>
                  )}
                  {c.imagen.estado === "ok" && (
                    <>
                      <span aria-hidden="true" className="text-marron">✓</span>
                      <span className="min-w-0 truncate">{c.imagen.nombre} cargada</span>
                    </>
                  )}
                  {c.imagen.estado === "error" && <span className="text-marron">{oferta.foto.sinSubir}</span>}
                </p>
              )}
            </div>
          )}
        </fieldset>

        <div>
          <p className="mb-3 text-[13px] text-tinta/65">{c.imagenTipo ? "Si querés, sumale un texto debajo." : "Grabá un texto, otro más abajo o los dos: nombre, teléfono, lo que quieras."}</p>
          <label htmlFor={`${id}-${campo("nombre")}`} className="etiqueta flex justify-between">
            <span>Texto</span>
            <span className="text-tinta/70">
              {c.nombre.length}/{maxNombre}
            </span>
          </label>
          <input
            id={`${id}-${campo("nombre")}`}
            className="campo mt-1.5"
            maxLength={maxNombre}
            autoComplete="off"
            autoCapitalize={lado === "adelante" ? "words" : "sentences"}
            enterKeyHint="next"
            placeholder={lado === "adelante" ? "Ej. Kala" : "Ej. Si me perdí, llamá"}
            value={c.nombre}
            onChange={(e) => {
              cambiarCara(lado, { nombre: e.target.value });
              setErrores((x) => ({ ...x, [campo("nombre")]: undefined, nombre: undefined }));
            }}
            aria-invalid={!!errores[campo("nombre")]}
          />
          {errores[campo("nombre")] && <p className="mt-1.5 text-sm text-marron">{errores[campo("nombre")]}</p>}
        </div>

        {c.imagenTipo ? (
          // Con imagen, el teléfono no entra bien en esa cara: va en la otra (Santino, 2026-12-12).
          <p className="border-l-2 border-marron/50 pl-3 text-[12px] leading-relaxed text-tinta/70">
            {otra.imagenTipo ? (
              "Con imagen de los dos lados no entra el teléfono. Si lo querés, sacale la imagen a uno de los lados."
            ) : (
              <>
                ¿Querés tu teléfono? Con imagen no entra bien, así que va <strong className="font-normal text-tinta">{lado === "adelante" ? "atrás" : "adelante"}</strong>
                {lado === "adelante" ? ": lo ponés en el paso siguiente." : "."}
              </>
            )}
          </p>
        ) : (
          <div>
            <label htmlFor={`${id}-${campo("telefono")}`} className="etiqueta flex justify-between">
              <span>{lado === "adelante" ? "Otro texto (opcional)" : "Tu teléfono (opcional)"}</span>
              <span className="text-tinta/70">
                {c.telefono.length}/{maxNombre}
              </span>
            </label>
            <input
              id={`${id}-${campo("telefono")}`}
              className="campo mt-1.5"
              maxLength={maxNombre}
              autoComplete="off"
              inputMode={lado === "adelante" ? undefined : "tel"}
              enterKeyHint="done"
              placeholder="Ej. 11 2345 6789"
              value={c.telefono}
              onChange={(e) => {
                cambiarCara(lado, { telefono: e.target.value });
                setErrores((x) => ({ ...x, [campo("telefono")]: undefined, nombre: undefined }));
              }}
              aria-invalid={!!errores[campo("telefono")]}
            />
            {errores[campo("telefono")] && <p className="mt-1.5 text-sm text-marron">{errores[campo("telefono")]}</p>}
          </div>
        )}
      </>
    );
  }

  const elegido = tipoChapita(tipo) ?? oferta.tipos[0];
  const ultimo = pasoGrabado === PASOS.length - 1;
  const extra = extraPorElementos(elementosDe(textoGrabado(grabado())));
  const textoBoton = modo === "combo" ? oferta.botonCombo : bf ? bf.boton : `${oferta.boton} · ${formatearPrecio(oferta.precio + extra)}`;

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${id}-titulo`}
      // Esc o cerrar = "No, gracias".
      onCancel={(e) => {
        e.preventDefault();
        onNo();
      }}
      onClose={() => {
        liberar.current?.();
        liberar.current = null;
      }}
      className={
        verCartel
          ? "m-0 mt-auto max-h-[94dvh] w-full max-w-none overflow-y-auto rounded-t-[1.4rem] bg-crema p-0 text-tinta backdrop:bg-tinta/55 sm:m-auto sm:max-w-md sm:rounded-[1.4rem]"
          : // Igual que el personalizador de los parches: pantalla completa en el celu, ventana grande en PC.
            "m-0 h-[100dvh] max-h-none w-full max-w-none overflow-hidden bg-crema p-0 text-tinta backdrop:bg-tinta/50 sm:m-auto sm:h-[min(92vh,760px)] sm:w-[min(92vw,980px)] sm:rounded-[1.25rem]"
      }
    >
      {verCartel ? (
        <>
          {/* Foto real de las chapitas grabadas sobre la sábana; los textos van en HTML (nada quemado en la imagen). */}
          <div className="relative aspect-[4/3] w-full overflow-hidden bg-lino">
            <Image
              src={oferta.cartelFoto}
              alt=""
              fill
              sizes="(min-width: 640px) 448px, 100vw"
              className="object-cover object-[50%_55%]"
            />
            <button type="button" onClick={onNo} aria-label="Cerrar" className="absolute right-3 top-3 z-10 rounded-full bg-crema/85 p-2 backdrop-blur-sm">
              <IconoCerrar />
            </button>
          </div>
          <div className="px-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
            <p className="eyebrow">{bf ? bf.cartelPrevia : oferta.cartelPrevia}</p>
            <h2 id={`${id}-titulo`} className="mt-2 text-[26px] font-light leading-[1.15] tracking-wide text-tinta">
              {bf ? bf.cartelTitulo : oferta.cartelTitulo}
            </h2>
            <p className="mt-2.5 text-[14px] leading-relaxed text-tinta/70">{bf ? bf.cartelTexto : oferta.cartelTexto}</p>

            <div className="mt-5 flex items-center gap-4 border-t border-tinta/10 pt-4">
              <p className="flex shrink-0 items-baseline gap-2">
                <span className="text-[26px] font-normal leading-none tracking-wide text-tinta">{bf ? "Gratis" : formatearPrecio(precioCartel)}</span>
                {chapita.precio !== null && chapita.precio > precioCartel && (
                  <s className="text-[14px] text-tinta/70">{formatearPrecio(chapita.precio)}</s>
                )}
              </p>
              {oferta.tresPorDos.activa && !bf && (
                // El 3x2 en un recuadro fino marrón, como el "Ahorrás" de los combos.
                <p className="flex flex-1 items-center gap-2.5 rounded-lg border border-marron/40 px-3 py-2 text-[12px] leading-snug text-marron">
                  <span className="text-[15px] font-normal tracking-wide">{oferta.tresPorDos.etiqueta}</span>
                  <span className="h-6 w-px bg-marron/30" aria-hidden="true" />
                  <span>{oferta.tresPorDos.aviso}</span>
                </p>
              )}
            </div>
            <GarantiaChapita className="mt-3" />
            <EfectivoChapita className="mt-2" />
            {oferta.comparacion && <p className="mt-3 text-center text-[12px] text-tinta/70">{oferta.comparacion}</p>}

            <button type="button" onClick={() => setPaso("personalizar")} className="btn-primario mt-5 w-full py-4 text-sm">
              {oferta.agregar}
            </button>
            <button type="button" onClick={onNo} className="mx-auto mt-1 block px-4 py-3 text-[12px] uppercase tracking-[0.16em] text-tinta/70">
              {oferta.no}
            </button>
          </div>
        </>
      ) : (
        // Celu: vista arriba y formulario abajo. PC: vista grande a la izquierda y formulario a la derecha.
        <div className="flex h-full flex-col sm:grid sm:grid-cols-[1.15fr_1fr] sm:grid-rows-[auto_1fr_auto]">
          <div className="flex items-center justify-between border-b border-tinta/10 px-4 py-3 sm:col-span-2 sm:px-6">
            <h2 id={`${id}-titulo`} className="text-sm uppercase tracking-marca">
              {titulo ?? (bf ? bf.tituloGrabado : oferta.titulo)}
            </h2>
            <button type="button" onClick={onNo} aria-label="Cerrar" className="-mr-2 p-2">
              <IconoCerrar />
            </button>
          </div>

          {/* La vista queda fija arriba para ver los cambios mientras elige. */}
          <div className="shrink-0 bg-lino px-4 pt-4 sm:row-span-2 sm:flex sm:flex-col sm:justify-center sm:px-8 sm:pt-6">
            <div className="flex h-[30dvh] items-center justify-center [--alto-vista:30dvh] sm:h-[52vh] sm:[--alto-vista:52vh]">
              {caraVista === "ambas" ? (
                // Las dos caras juntas, para ver cómo queda la chapita entera.
                <div className="flex h-full w-full items-center justify-center gap-3 [--alto-vista:26dvh] sm:[--alto-vista:44vh]">
                  {(["adelante", "atras"] as const).map((l) => (
                    <div key={l} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                      <VistaChapita atras={l === "atras"} tipo={tipo} imagenTipo={caras[l].imagenTipo} nombre={caras[l].nombre} telefono={caras[l].telefono} letra={letra} tamLetra={tamLetra} />
                      <span className="text-[9px] uppercase tracking-[0.16em] text-tinta/70">{l === "adelante" ? "Adelante" : "Atrás"}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <VistaChapita key={caraVista} atras={caraVista === "atras"} tipo={tipo} imagenTipo={caras[caraVista].imagenTipo} nombre={caras[caraVista].nombre} telefono={caras[caraVista].telefono} letra={letra} tamLetra={tamLetra} />
              )}
            </div>
            {/* Dar vuelta la chapita para ver la otra cara. */}
            <div className="mt-2 flex justify-center">
              <div className="inline-flex rounded-full border border-tinta/20 p-0.5" role="group" aria-label="Qué cara ver">
                {(
                  [
                    ["adelante", "Adelante"],
                    ["atras", "Atrás"],
                    ["ambas", "Las dos"],
                  ] as const
                ).map(([v, texto]) => (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={caraVista === v}
                    // Adelante / Atrás llevan a ese paso (con su formulario); "Las dos" solo muestra las dos caras.
                    onClick={() => (v === "ambas" ? setCaraVista(v) : cambiarPaso(PASOS.indexOf(v === "adelante" ? "Adelante" : "Atrás")))}
                    className={`rounded-full px-3.5 py-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${caraVista === v ? "bg-tinta text-crema" : "text-tinta/70"}`}
                  >
                    {texto}
                  </button>
                ))}
              </div>
            </div>
            <p className="pb-3 pt-2 text-center text-[11px] text-tinta/70">
              {elegido.texto} · grabado láser · {oferta.argolla}
            </p>
          </div>

          <div className="relative flex-1 overflow-y-auto px-4 py-6 sm:col-start-2 sm:row-start-2 sm:px-6">
            {/* Pasos: uno por pantalla, se tocan para ir a cualquiera. */}
            <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Pasos">
              {PASOS.map((p, i) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={pasoGrabado === i}
                  onClick={() => irAPaso(i)}
                  className="flex flex-col gap-1.5 text-left"
                >
                  <span className={`h-[3px] w-full rounded-full transition-colors duration-500 ${i <= pasoGrabado ? "bg-tinta" : "bg-tinta/15"}`} />
                  <span className={`text-[9px] uppercase leading-tight tracking-[0.1em] ${pasoGrabado === i ? "text-tinta" : "text-tinta/70"}`}>
                    {i + 1} · {p}
                  </span>
                </button>
              ))}
            </div>

            <div key={pasoGrabado} className="mt-7 animate-entrada space-y-7">
              {PASOS[pasoGrabado] === "Forma" && (
                <fieldset>
                  {/* Combo Manada ("Chapita 1 de 3"…): cada una arranca eligiendo su forma. */}
                  {titulo && <p className="mb-4 text-[13px] leading-relaxed text-marron">Elegí la forma de esta chapita. Pueden ser las tres iguales o todas distintas.</p>}
                  <legend className="eyebrow mb-3">
                    Forma <span className="ml-1 normal-case tracking-normal text-tinta/70">{elegido.texto}</span>
                  </legend>
                  <div className="grid grid-cols-4 gap-2">
                    {oferta.tipos.map((t, i) => (
                      <label key={t.id} className={t.agotado ? "cursor-not-allowed" : "cursor-pointer"}>
                        <input
                          id={i === 0 ? `${id}-tipo` : undefined}
                          type="radio"
                          name={`${id}-tipo`}
                          value={t.id}
                          checked={tipo === t.id}
                          disabled={t.agotado}
                          onChange={() => {
                            setTipo(t.id);
                            setErrores({});
                          }}
                          className="peer sr-only"
                        />
                        {/* Como las formas del parche: recuadro fino, la chapita sin fondo y el nombre abajo. */}
                        <span className="flex h-24 flex-col items-center justify-center gap-1.5 border border-tinta/20 px-1 transition-colors peer-checked:border-tinta peer-checked:bg-lino peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marron">
                          <span className={`relative block h-12 w-12 ${t.agotado ? "opacity-30 grayscale" : ""}`}>
                            <Image src={t.recorte.src} alt="" fill sizes="48px" className="object-contain" />
                          </span>
                          <span className={`text-[9px] uppercase tracking-[0.14em] ${t.agotado ? "text-tinta/40" : "text-tinta/70"}`}>{t.texto}</span>
                          {t.agotado && <span className="text-[9px] leading-none text-marron">{oferta.textoAgotado}</span>}
                        </span>
                      </label>
                    ))}
                  </div>
                  {errores.tipo && <p className="mt-2 text-sm text-marron">{errores.tipo}</p>}
                </fieldset>
              )}

              {PASOS[pasoGrabado] === "Adelante" && formCara("adelante")}
              {PASOS[pasoGrabado] === "Atrás" && formCara("atras")}

              {PASOS[pasoGrabado] === "Letra" && (
                <fieldset>
                  <legend className="eyebrow mb-3">
                    Letra <span className="ml-1 normal-case tracking-normal text-tinta/70">{letrasChapita.find((f) => f.id === letra)?.nombre}</span>
                  </legend>
                  {/* Cada letra muestra su nombre escrito con ella: se elige viendo. */}
                  <div className="grid grid-cols-3 gap-2">
                    {letrasChapita.map((f) => {
                      const { familia: fam, peso } = familia(f.id);
                      const muestra = ad.nombre.trim() || at.nombre.trim() || "Kala";
                      return (
                        <label key={f.id} className="min-w-0 cursor-pointer">
                          <input type="radio" name={`${id}-letra`} value={f.id} checked={letra === f.id} onChange={() => setLetra(f.id)} className="peer sr-only" />
                          <span className="flex h-16 w-full flex-col items-center justify-center gap-1 overflow-hidden border border-tinta/20 px-2 transition-colors peer-checked:border-tinta peer-checked:bg-lino peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marron">
                            <span
                              className="block w-full truncate text-center text-lg leading-none"
                              style={{ fontFamily: fam, fontWeight: peso, letterSpacing: f.mayusculas ? "0.06em" : undefined }}
                            >
                              {f.mayusculas ? muestra.toUpperCase() : muestra}
                            </span>
                            <span className="text-[9px] uppercase tracking-[0.14em] text-tinta/70">{f.nombre}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
            </div>
          </div>

          <div className="border-t border-tinta/10 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:col-start-2 sm:row-start-3 sm:px-6">
            {ultimo && modo === "oferta" && chapita.precio !== null && chapita.precio > precioCartel && (
              // Solo si hay precio especial con la compra: el de la oferta, con el suelto tachado al lado (lo pidió Renzo).
              <p className="mb-2.5 flex items-baseline justify-center gap-2 text-[12px] uppercase tracking-[0.14em] text-marron">
                {bf ? bf.cartelPrevia : oferta.soloAhora}
                <s className="normal-case tracking-normal text-tinta/70">{formatearPrecio(chapita.precio)}</s>
              </p>
            )}
            {extra > 0 && (
              <p className="mb-2.5 text-center text-[13px] text-tinta/75">
                Lleva más de {extraGrabado.incluidos} elementos: suma {formatearPrecio(extra)}.
              </p>
            )}
            <div className="flex gap-2">
              {pasoGrabado > 0 && (
                <button type="button" onClick={() => cambiarPaso(pasoGrabado - 1)} className="btn w-28 shrink-0 border border-tinta/30 py-4 text-tinta">
                  Atrás
                </button>
              )}
              {ultimo ? (
                <button type="button" onClick={sumar} disabled={guardando} className="btn-primario flex-1 py-4">
                  {guardando ? "Guardando imagen…" : textoBoton}
                </button>
              ) : (
                <button type="button" onClick={() => irAPaso(pasoGrabado + 1)} className="btn-primario flex-1 py-4">
                  Siguiente
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

/**
 * La argolla doble (split ring) con la que viene la chapita: foto real de acero (sin fondo), ocupa toda la caja.
 */
function Argolla() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/productos/chapitas/argolla.webp" alt="" aria-hidden="true" className="h-full w-full object-contain" draggable={false} />;
}

/**
 * La chapita elegida, sin fondo, con el grabado encima en vivo. El texto se ubica y se achica con `zonaRecorte`
 * (partes del ancho y alto del recorte; cqw = parte del ancho de la vista). Grabado láser sobre acero: gris
 * oscuro mate, apenas hundido. Arriba, la argolla doble que pasa por el pasador (así ven con qué les llega).
 * `atras`: la parte de atrás (la foto espejada); ahí el texto va chico arriba y el teléfono grande abajo.
 */
export function VistaChapita({
  tipo,
  imagenTipo,
  nombre,
  telefono,
  letra,
  tamLetra = 1,
  atras = false,
}: {
  tipo: string;
  imagenTipo: "" | "carita" | "otra";
  nombre: string;
  telefono: string;
  letra: string;
  tamLetra?: number;
  atras?: boolean;
}) {
  const t = tipoChapita(tipo) ?? oferta.tipos[0];
  const { familia: fam, peso } = familia(letra);
  const mayusculas = letrasChapita.find((f) => f.id === letra)?.mayusculas;
  const { ancho, alto } = t.recorte;
  const z = atras ? { ...t.zonaRecorte, x: 1 - t.zonaRecorte.x } : t.zonaRecorte;
  // Las fotos nuevas ya traen la argolla puesta; la dibujada solo va si la forma no la trae.
  const arg = t.argolla && (atras ? { ...t.argolla, x: 1 - t.argolla.x } : t.argolla);
  // Atrás con foto propia (acero satinado); si no, la de adelante espejada y más mate.
  const fotoAtras = atras ? t.recorteAtras : undefined;
  const n = nombre.trim().replace(/\s+/g, " ");
  const tel = telefono.trim().replace(/\s+/g, " ");
  // Con imagen, en la vista va un círculo con "Tu imagen" del tamaño que tendría (la imagen no se procesa acá).
  const foto = !!imagenTipo;
  const vacio = !foto && !n && !tel;
  // Sin nada elegido, un ejemplo apagado para que se entienda dónde va (atrás: un teléfono).
  const lineaNombre = vacio ? (atras ? "" : "Kala") : n;
  const lineaTel = vacio ? (atras ? "11 2345 6789" : "") : tel;
  const hayTexto = !!(lineaNombre || lineaTel);

  // Todo en partes del ancho del recorte (1 = todo el ancho).
  const zAlto = (z.alto * alto) / ancho;
  // Con imagen y texto (Santino, 2026-12-03): la imagen es lo principal, abajo el nombre y más chico el teléfono.
  // En las chapitas anchas (huesito) la imagen va a la izquierda y el texto a la derecha, así nada queda diminuto.
  // El corazón tiene poco lugar: un poco más grande todo.
  const conTexto = foto && hayTexto;
  // Lado a lado cuando la zona del grabado es bien apaisada (el huesito).
  const alLado = conTexto && z.ancho * ancho > 1.6 * z.alto * alto;
  const extra = t.id === "Corazón" ? 1.12 : 1;
  const altoFoto = !foto ? 0 : !hayTexto ? zAlto * 0.95 : alLado ? Math.min(zAlto * 0.9, z.ancho * 0.38) : zAlto * 0.58 * extra;
  const anchoFoto = foto ? Math.min(z.ancho * (alLado ? 0.45 : 0.95), altoFoto * (alLado ? 1 : 1.05)) : 0;
  const anchoTexto = alLado ? z.ancho - anchoFoto - 0.06 : z.ancho;
  const altoTexto = foto ? zAlto * 0.4 : zAlto;
  // El tamaño de siempre (fijo en 120 %), sin pasar los bordes de la chapita.
  let tamNombre = conTexto
    ? Math.min(zAlto * (alLado ? 0.42 : 0.22 * extra), anchoTexto / (Math.max(lineaNombre.length, 2) * 0.56))
    : Math.min(
    Math.min(altoTexto * (lineaTel ? 0.42 : 0.55), z.ancho / (Math.max(lineaNombre.length, 3) * 0.6)) * tamLetra,
    altoTexto * (lineaTel ? 0.6 : 0.9),
    z.ancho / (Math.max(lineaNombre.length, 2) * 0.56),
  );
  let tamTel = conTexto
    ? Math.min(zAlto * (alLado ? 0.2 : 0.11 * extra), anchoTexto / (Math.max(lineaTel.length, 6) * 0.55))
    : Math.min(
    Math.min(altoTexto * (lineaNombre ? 0.2 : 0.3), z.ancho / (Math.max(lineaTel.length, 6) * 0.56)) * tamLetra,
    altoTexto * (lineaNombre ? 0.3 : 0.5),
    z.ancho / (Math.max(lineaTel.length, 6) * 0.52),
  );
  if (atras && !foto) {
    // Atrás lo importante es el teléfono: grande, y el texto chico arriba.
    tamTel = Math.min(zAlto * (lineaNombre ? 0.3 : 0.42), z.ancho / (Math.max(lineaTel.length, 6) * 0.5));
    tamNombre = Math.min(zAlto * (lineaTel ? 0.2 : 0.4), z.ancho / (Math.max(lineaNombre.length, 4) * 0.55));
  }
  const cqw = (parte: number) => `${parte * 100}cqw`;
  /** Los números de teléfono van siempre en Jost; el resto, en la letra elegida. */
  const esNumero = (x: string) => /^[\d +-]+$/.test(x);
  const estilo = (numero: boolean) => (numero ? { fontFamily: familia("jost").familia, letterSpacing: "0.04em" } : { fontFamily: fam, fontWeight: peso, letterSpacing: mayusculas ? "0.06em" : undefined });
  const escrito = (x: string, numero: boolean) => (mayusculas && !numero ? x.toUpperCase() : x);
  // La argolla sobresale arriba de la foto: se suma ese lugar al alto de la vista.
  const sobra = arg ? Math.max(0, arg.d - (arg.y * alto) / ancho) : 0; // en partes del ancho
  const altoTotal = alto / ancho + sobra;

  const lineaN = lineaNombre && (
    <span
      key="n"
      className="whitespace-nowrap"
      style={{ fontSize: cqw(tamNombre), ...estilo(esTelefono(lineaNombre)) }}
    >
      {escrito(lineaNombre, esTelefono(lineaNombre))}
    </span>
  );
  const lineaT = lineaTel && (
    <span key="t" className="whitespace-nowrap" style={{ fontSize: cqw(tamTel), ...estilo(esNumero(lineaTel)) }}>
      {escrito(lineaTel, esNumero(lineaTel))}
    </span>
  );

  return (
    <div
      className="relative"
      // Entra entera en la vista (con la argolla): las altas (placa) por el alto, las anchas (huesito) por el ancho.
      style={{
        width: `min(100%, calc(var(--alto-vista) / ${altoTotal}))`,
        aspectRatio: `1 / ${altoTotal}`,
        filter: "drop-shadow(0 6px 10px rgb(37 29 22 / 0.18))",
      }}
      aria-live="polite"
    >
      {/* La argolla va entera detrás de la chapita: nada de la argolla por encima (Santino, 2026-12-12). */}
      {arg && (
        <div
          className="absolute"
          style={{ left: `${(arg.x - arg.d / 2) * 100}%`, top: 0, width: `${arg.d * 100}%`, aspectRatio: "1" }}
        >
          <Argolla />
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 [container-type:inline-size]" style={{ aspectRatio: `${ancho} / ${alto}` }}>
        <Image
          key={`${t.id}-${atras ? "atras" : "frente"}`}
          src={fotoAtras ?? t.recorte.src}
          alt={`Chapita ${t.texto}${atras ? ", parte de atrás" : ""}`}
          fill
          sizes="(min-width: 640px) 40vw, 70vw"
          className="object-contain"
          // Atrás es más mate (sin el pulido de adelante): menos contraste y los reflejos apagados.
          style={atras && !fotoAtras ? { transform: "scaleX(-1)", filter: "contrast(0.7) brightness(1.03)" } : undefined}
          priority
        />
        <div
          className={`absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center text-center leading-[1.1] ${alLado ? "flex-row" : "flex-col"}`}
          style={{
            left: `${z.x * 100}%`,
            top: `${z.y * 100}%`,
            width: cqw(z.ancho),
            gap: cqw(alLado ? 0.05 : conTexto ? zAlto * 0.02 : zAlto * 0.04),
            // Grabado láser sobre acero: gris casi negro, mate y nítido (como las chapitas reales).
            color: "rgba(30, 28, 27, 0.88)",
            textShadow: "0 0 0.4px rgba(30,28,27,0.6)",
            opacity: vacio ? (atras ? 0.3 : 0.7) : 1,
          }}
        >
          {foto && (
            <span
              className="flex aspect-square shrink-0 items-center justify-center rounded-full border border-dashed text-center leading-none"
              style={{ width: cqw(anchoFoto), borderColor: "rgba(30, 28, 27, 0.55)", fontSize: cqw(anchoFoto * 0.16) }}
            >
              Tu imagen
            </span>
          )}
          <span className="flex flex-col items-center" style={{ gap: cqw(zAlto * 0.03) }}>
            {lineaN}
            {lineaT}
          </span>
        </div>
      </div>
    </div>
  );
}
