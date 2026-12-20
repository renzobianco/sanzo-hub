"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { piezas, iconos, textos, type IconoId, type Pieza } from "@/data/grabados";
import { grabados as datosGrabados, sitio, urlPets } from "@/data/marcas";
import { letras } from "@/app/fuentes";
import { Silueta, zonas, colores, giros } from "./Siluetas";
import { IconoGrabado } from "./Iconos";

type CaraId = "frente" | "dorso";
type Lineas = Record<CaraId, string[]>;

const GUARDADO = "sanzo-grabado";

const vacias = (p: Pieza): Lineas => ({
  frente: Array(p.caras.find((c) => c.id === "frente")?.lineas ?? 0).fill(""),
  dorso: Array(p.caras.find((c) => c.id === "dorso")?.lineas ?? 0).fill(""),
});

export function Personalizador() {
  const [pieza, setPieza] = useState<Pieza>(piezas[0]);
  const [cara, setCara] = useState<CaraId>("frente");
  const [lineas, setLineas] = useState<Lineas>(() => vacias(piezas[0]));
  const [letra, setLetra] = useState(datosGrabados.letras[0]);
  const [icono, setIcono] = useState<IconoId>("ninguno");
  const [conFoto, setConFoto] = useState(false);
  const [escala, setEscala] = useState(1);
  const [cargado, setCargado] = useState(false);
  // La barra de abajo (celu) aparece solo mientras el personalizador está en pantalla.
  const caja = useRef<HTMLDivElement>(null);
  const [enPantalla, setEnPantalla] = useState(false);
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setEnPantalla(e.isIntersecting), { rootMargin: "0px 0px -40% 0px" });
    o.observe(el);
    return () => o.disconnect();
  }, []);

  // Lo armado queda guardado en el navegador: si recarga o vuelve más tarde, sigue donde estaba.
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem(GUARDADO) || "null");
      const p = g && piezas.find((x) => x.id === g.pieza);
      if (p) {
        setPieza(p);
        setLineas({ ...vacias(p), ...g.lineas });
        const l = datosGrabados.letras.find((x) => x.nombre === g.letra);
        if (l) setLetra(l);
        if (iconos.some((i) => i.id === g.icono)) setIcono(g.icono);
        setConFoto(!!g.conFoto && p.aceptaFoto);
        if (typeof g.escala === "number") setEscala(g.escala);
      }
    } catch {}
    setCargado(true);
  }, []);
  useEffect(() => {
    if (!cargado) return;
    try {
      localStorage.setItem(GUARDADO, JSON.stringify({ pieza: pieza.id, lineas, letra: letra.nombre, icono, conFoto, escala }));
    } catch {}
  }, [cargado, pieza, lineas, letra, icono, conFoto, escala]);

  const caraActual = pieza.caras.find((c) => c.id === cara) ?? pieza.caras[0];
  const textoCara = lineas[caraActual.id].filter((l) => l.trim());
  const hayDorso = pieza.caras.some((c) => c.id === "dorso");
  const hayTexto = Object.values(lineas).some((ls) => ls.some((l) => l.trim())) || conFoto;
  const resumen = [pieza.nombre, ...pieza.caras.map((c) => { const t = lineas[c.id].filter((l) => l.trim()).join(" / "); return t && (hayDorso ? `${c.nombre}: ${t}` : t); }).filter(Boolean), letra.nombre].join(" · ");

  function borrar() {
    setLineas(vacias(pieza));
    setIcono("ninguno");
    setConFoto(false);
    setEscala(1);
    setCara("frente");
  }

  function elegirPieza(p: Pieza) {
    setPieza(p);
    setCara("frente");
    // Conserva lo escrito, recortado a lo que entra en la pieza nueva.
    setLineas((prev) => {
      const nuevas = vacias(p);
      (["frente", "dorso"] as CaraId[]).forEach((id) => {
        const max = p.caras.find((c) => c.id === id)?.maxLetras ?? 0;
        nuevas[id] = nuevas[id].map((_, i) => (prev[id][i] ?? "").slice(0, max));
      });
      return nuevas;
    });
    if (!p.aceptaFoto) setConFoto(false);
  }

  function escribir(i: number, valor: string) {
    setLineas((prev) => {
      const copia = { ...prev, [caraActual.id]: [...prev[caraActual.id]] };
      copia[caraActual.id][i] = valor.slice(0, caraActual.maxLetras);
      return copia;
    });
  }

  const mensaje = useMemo(() => {
    const partes = [textos.mensaje, `• Pieza: ${pieza.nombre}`];
    pieza.caras.forEach((c) => {
      const t = lineas[c.id].filter((l) => l.trim());
      if (t.length) partes.push(`• ${c.nombre}: ${t.join(" / ")}`);
    });
    partes.push(`• Letra: ${letra.nombre}`);
    if (icono !== "ninguno") partes.push(`• Ícono: ${iconos.find((i) => i.id === icono)?.nombre}`);
    if (conFoto) partes.push("• Con la cara de mi perro (ahora les mando la foto)");
    return partes.join("\n");
  }, [pieza, lineas, letra, icono, conFoto]);

  const linkWa = `https://wa.me/${sitio.whatsapp}?text=${encodeURIComponent(mensaje)}`;

  return (
    <div ref={caja} className="flex flex-col gap-8 md:grid md:grid-cols-[1fr_1.1fr] md:items-start md:gap-12">
      {/* Vista previa: queda arriba mientras bajás por las opciones. */}
      <div className="sticky top-14 z-10 -mx-5 min-w-0 bg-crema/95 px-5 pb-3 pt-3 backdrop-blur md:top-20 md:mx-0 md:rounded-[1.6rem] md:bg-lino/60 md:p-6">
        <Vista pieza={pieza} cara={caraActual.id} texto={textoCara} letra={letra.fuente} icono={icono} conFoto={conFoto} escala={escala} />
        {hayDorso && (
          <div className="mt-2 flex justify-center gap-2" role="tablist" aria-label="Cara de la pieza">
            {pieza.caras.map((c) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={cara === c.id}
                onClick={() => setCara(c.id)}
                className={`rounded-full px-5 py-2 text-[11px] uppercase tracking-marca transition-colors ${
                  cara === c.id ? "bg-tinta text-crema" : "border border-tinta/20 text-tinta/70"
                }`}
              >
                {c.nombre}
              </button>
            ))}
          </div>
        )}
        <p className="mt-2 text-center text-[11px] text-tinta/50">{textos.aviso}</p>
      </div>

      <div className="min-w-0 space-y-9">
        {/* 1 · Pieza */}
        <fieldset>
          <legend className="text-[11px] uppercase tracking-amplio text-topo">{textos.pasoPieza}</legend>
          <div className="mt-4 -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
            {piezas.map((p) => (
              <button
                key={p.id}
                onClick={() => elegirPieza(p)}
                aria-pressed={pieza.id === p.id}
                className={`w-32 shrink-0 snap-start rounded-2xl border p-3 text-left transition-colors md:w-auto ${
                  pieza.id === p.id ? "border-marron bg-lino" : "border-tinta/10 bg-lino/30"
                }`}
              >
                <svg viewBox="0 0 300 360" className="mx-auto h-16 w-16" aria-hidden>
                  <Silueta silueta={p.silueta} material={p.material} id={`mini-${p.id}`} />
                </svg>
                <span className="mt-2 block text-[13px]">{p.nombre}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-[14px] text-tinta/70">{pieza.bajada}</p>
        </fieldset>

        {/* 2 · Texto */}
        <fieldset>
          <legend className="text-[11px] uppercase tracking-amplio text-topo">
            {textos.pasoTexto}
            {hayDorso && <span className="normal-case tracking-normal text-tinta/50"> · {caraActual.nombre.toLowerCase()}</span>}
          </legend>
          <div className="mt-4 space-y-3">
            {lineas[caraActual.id].map((valor, i) => (
              <label key={`${caraActual.id}-${i}`} className="block">
                <span className="sr-only">Línea {i + 1}</span>
                <div className="flex items-center rounded-2xl border border-tinta/15 bg-crema focus-within:border-marron">
                  <input
                    value={valor}
                    onChange={(e) => escribir(i, e.target.value)}
                    placeholder={pieza.ejemplos[i] ? `Ej.: ${pieza.ejemplos[i]}` : "Otra línea (opcional)"}
                    className="w-full bg-transparent px-4 py-3.5 text-[16px] outline-none placeholder:text-tinta/30"
                  />
                  <span className="pr-4 text-[11px] tabular-nums text-tinta/40">
                    {valor.length}/{caraActual.maxLetras}
                  </span>
                </div>
              </label>
            ))}
            <label className="flex items-center gap-3 pt-1 text-[13px] text-tinta/70">
              <span className="shrink-0">Tamaño</span>
              <input
                type="range"
                min={0.7}
                max={1.2}
                step={0.05}
                value={escala}
                onChange={(e) => setEscala(Number(e.target.value))}
                className="w-full accent-[rgb(var(--marron))]"
              />
            </label>
            {pieza.aceptaFoto && (
              <label className="flex items-start gap-3 rounded-2xl border border-tinta/10 bg-lino/40 p-4 text-[14px]">
                <input type="checkbox" checked={conFoto} onChange={(e) => setConFoto(e.target.checked)} className="mt-1 accent-[rgb(var(--marron))]" />
                <span>{textos.foto}</span>
              </label>
            )}
          </div>
        </fieldset>

        {/* 3 · Letra */}
        <fieldset>
          <legend className="text-[11px] uppercase tracking-amplio text-topo">{textos.pasoLetra}</legend>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {datosGrabados.letras.map((l) => (
              <button
                key={l.nombre}
                onClick={() => setLetra(l)}
                aria-pressed={letra.nombre === l.nombre}
                className={`rounded-xl border px-2 py-3 transition-colors ${
                  letra.nombre === l.nombre ? "border-marron bg-lino" : "border-tinta/10"
                }`}
              >
                <span className={`${letras[l.fuente]} block text-[20px] leading-tight`}>{textoCara[0] || datosGrabados.ejemploLetra}</span>
                <span className="mt-1 block text-[10px] uppercase tracking-marca text-tinta/55">{l.nombre}</span>
              </button>
            ))}
          </div>
        </fieldset>

        {/* 4 · Ícono */}
        <fieldset>
          <legend className="text-[11px] uppercase tracking-amplio text-topo">{textos.pasoIcono}</legend>
          <div className="mt-4 flex flex-wrap gap-2">
            {iconos.map((i) => (
              <button
                key={i.id}
                onClick={() => setIcono(i.id)}
                aria-pressed={icono === i.id}
                className={`flex items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] transition-colors ${
                  icono === i.id ? "border-marron bg-lino" : "border-tinta/10"
                }`}
              >
                <IconoGrabado id={i.id} className="h-4 w-4 text-tinta" />
                {i.nombre}
              </button>
            ))}
          </div>
        </fieldset>

        {/* Pedir */}
        <div id="pedir" className="space-y-3 pb-4">
          <div className="rounded-2xl border border-tinta/10 bg-lino/40 p-4">
            <p className="text-[11px] uppercase tracking-amplio text-topo">{textos.resumen}</p>
            <p className="mt-1 text-[15px]">{resumen}</p>
            {icono !== "ninguno" && <p className="text-[13px] text-tinta/60">Con {iconos.find((i) => i.id === icono)?.nombre.toLowerCase()}</p>}
            {conFoto && <p className="text-[13px] text-tinta/60">Con la cara de tu perro</p>}
            {!hayTexto && <p className="mt-2 text-[13px] text-marron">{textos.faltaTexto}</p>}
          </div>
          {pieza.enTiendaPets ? (
            <a href={urlPets} className="flex w-full items-center justify-center gap-3 rounded-full bg-tinta px-6 py-4 text-[12px] uppercase tracking-marca text-crema">
              {textos.pedirPets} <span aria-hidden>→</span>
            </a>
          ) : null}
          <a
            href={linkWa}
            target="_blank"
            rel="noreferrer"
            className={`flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[12px] uppercase tracking-marca ${
              pieza.enTiendaPets ? "border border-tinta/20 text-tinta" : "bg-marron text-crema"
            }`}
          >
            {textos.pedir} <span aria-hidden>→</span>
          </a>
          <button onClick={borrar} className="mx-auto block py-2 text-[12px] text-tinta/50 underline underline-offset-4">
            {textos.borrar}
          </button>
        </div>
      </div>

      {/* En el celu: el botón para pedir siempre a mano, abajo. */}
      <div className={`fixed inset-x-0 bottom-0 z-30 transition-transform duration-300 ${enPantalla ? "translate-y-0" : "translate-y-full"} border-t border-tinta/10 bg-crema/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden`}>
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 truncate text-[13px] text-tinta/70">{hayTexto ? resumen : textos.faltaTexto}</p>
          {pieza.enTiendaPets ? (
            <a href={urlPets} className="shrink-0 rounded-full bg-tinta px-5 py-3 text-[11px] uppercase tracking-marca text-crema">
              Armarla →
            </a>
          ) : (
            <a
              href={hayTexto ? linkWa : "#armar"}
              target={hayTexto ? "_blank" : undefined}
              rel="noreferrer"
              className={`shrink-0 rounded-full px-5 py-3 text-[11px] uppercase tracking-marca ${hayTexto ? "bg-marron text-crema" : "border border-tinta/20 text-tinta/60"}`}
            >
              Pedir →
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function Vista({
  pieza,
  cara,
  texto,
  letra,
  icono,
  conFoto,
  escala,
}: {
  pieza: Pieza;
  cara: CaraId;
  texto: string[];
  letra: string;
  icono: IconoId;
  conFoto: boolean;
  escala: number;
}) {
  const z = zonas[pieza.silueta];
  const color = colores[pieza.material].grabado;
  const giro = giros[pieza.silueta] ?? 0;
  // En vertical, la zona se usa "acostada".
  const acostado = Math.abs(giro) === 90;
  const ancho = acostado ? z.h : z.w;
  const alto = acostado ? z.w : z.h;
  const muestra = texto.length ? texto : [textos.vacio];
  const hayIcono = icono !== "ninguno";
  const hayFoto = conFoto && cara === "frente";
  const filas = muestra.length + (hayIcono ? 1 : 0) + (hayFoto ? 1.6 : 0);
  const masLarga = Math.max(...muestra.map((t) => t.length), 4);
  const tam = Math.min(alto / (filas * 1.25), (ancho / (masLarga * 0.52)) * 1) * escala;
  const cx = z.x + z.w / 2;
  const cy = z.y + z.h / 2;
  const totalAlto = filas * tam * 1.2;
  let y = -totalAlto / 2;

  const elementos: React.ReactNode[] = [];
  if (hayFoto) {
    const lado = tam * 1.9;
    elementos.push(
      <g key="foto" transform={`translate(${-lado / 2} ${y})`} opacity={0.9}>
        <rect width={lado} height={lado} rx={lado / 2} fill="none" stroke={color} strokeDasharray="4 4" strokeWidth={1.5} />
        <IconoGrabado id="huella" x={lado * 0.28} y={lado * 0.28} width={lado * 0.44} height={lado * 0.44} color={color} opacity={0.7} />
      </g>,
    );
    y += lado + tam * 0.2;
  }
  if (hayIcono) {
    elementos.push(
      <IconoGrabado key="icono" id={icono} x={-tam * 0.45} y={y} width={tam * 0.9} height={tam * 0.9} color={color} />,
    );
    y += tam * 1.1;
  }
  muestra.forEach((t, i) => {
    y += tam;
    elementos.push(
      <text
        key={`t${i}`}
        x={0}
        y={y}
        textAnchor="middle"
        fontSize={i === 0 ? tam : tam * 0.82}
        fill={color}
        className={letras[letra]}
        opacity={texto.length ? 0.95 : 0.45}
      >
        {t}
      </text>,
    );
    y += tam * 0.2;
  });

  return (
    <svg viewBox="0 0 300 360" className="mx-auto h-[28vh] max-h-[420px] w-full md:h-[460px]" role="img" aria-label={`Vista de ${pieza.nombre}, ${cara}`}>
      <g key={`${pieza.id}-${cara}`} className="animate-entrada">
        <g transform={cara === "dorso" ? "translate(300 0) scale(-1 1)" : undefined}>
          <Silueta silueta={pieza.silueta} material={pieza.material} id={`vista-${pieza.id}`} />
        </g>
        <g transform={`translate(${cx} ${cy}) rotate(${giro})`}>{elementos}</g>
      </g>
    </svg>
  );
}
