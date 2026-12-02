"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import {
  cargarSucursales,
  centroAproximado,
  direccionLinda,
  distanciaKm,
  masCercanas,
  nombreLindo,
  textoDistancia,
  type ConDistancia,
  type Punto,
  type Sucursal,
} from "@/lib/sucursales";

export interface SucursalElegida {
  nombre: string;
  direccion: string;
  localidad: string;
  cp: string;
}

interface Props {
  provincia: string;
  localidad: string;
  codigoPostal: string;
  calle: string;
  altura: string;
  /** Nombre de la sucursal elegida (vacío si todavía no eligió). */
  elegida: string;
  onElegir: (s: SucursalElegida) => void;
  error?: string;
}

const VISIBLES = 4;
const MAXIMO = 8;
// Si la dirección cae a más de esto del centro de su CP, seguro Georef encontró una calle homónima en otro lado.
const KM_SOSPECHOSO = 40;

/**
 * Elegir la sucursal del Correo en un mapa, como el retiro de Mercado Libre: las más cercanas a su casa,
 * ordenadas por distancia, con un toque en la lista o en el mapa.
 */
export function ElegirSucursal({ provincia, localidad, codigoPostal, calle, altura, elegida, onElegir, error }: Props) {
  const [lista, setLista] = useState<Sucursal[] | null>(null);
  const [casa, setCasa] = useState<Punto | null>(null);
  const [exacta, setExacta] = useState(false);
  const [gps, setGps] = useState<Punto | null>(null);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [verMas, setVerMas] = useState(false);

  // 1. Sucursales de su provincia.
  useEffect(() => {
    setLista(null);
    if (!provincia) return;
    let vivo = true;
    cargarSucursales(provincia).then((l) => vivo && setLista(l));
    return () => {
      vivo = false;
    };
  }, [provincia]);

  const centroCp = useMemo(() => (lista ? centroAproximado(lista, codigoPostal, localidad) : null), [lista, codigoPostal, localidad]);

  // 2. Dónde vive: la dirección exacta (Georef) o, si no aparece, el centro de su código postal.
  useEffect(() => {
    setCasa(centroCp);
    setExacta(false);
    if (!provincia || calle.trim().length < 3 || !altura.trim()) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const p = new URLSearchParams({ calle, altura, provincia, localidad });
        const r = await fetch(`/api/ubicar?${p}`, { signal: ctrl.signal });
        const j = await r.json();
        if (j.ok && (!centroCp || distanciaKm(centroCp, j) < KM_SOSPECHOSO)) {
          setCasa({ lat: j.lat, lng: j.lng });
          setExacta(true);
        }
      } catch {
        // queda el centro del CP
      }
    }, 700);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [provincia, localidad, calle, altura, centroCp]);

  const desde = gps || casa;
  const cercanas = useMemo<ConDistancia[]>(() => (lista && desde ? masCercanas(lista, desde, MAXIMO) : []), [lista, desde]);
  // La elegida siempre a la vista, aunque al cambiar la dirección quede más lejos.
  const visibles = useMemo(() => {
    const base = cercanas.slice(0, verMas ? MAXIMO : VISIBLES);
    const sel = cercanas.find((s) => s.nombre === elegida);
    return sel && !base.includes(sel) ? [...base, sel] : base;
  }, [cercanas, verMas, elegida]);

  const elegidaInfo = useMemo(() => (elegida && lista ? lista.find((s) => s.nombre === elegida) : undefined), [elegida, lista]);

  function usarUbicacion() {
    if (!navigator.geolocation) return;
    setBuscandoGps(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setGps({ lat: p.coords.latitude, lng: p.coords.longitude });
        setBuscandoGps(false);
      },
      () => setBuscandoGps(false),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }

  const elegir = (s: Sucursal) => onElegir({ nombre: s.nombre, direccion: direccionLinda(s.direccion), localidad: nombreLindo(s.localidad), cp: s.cp });

  if (!provincia || (!codigoPostal.trim() && !localidad.trim() && !gps)) {
    return (
      <div id="f-sucursalNombre" tabIndex={-1} className="rounded-lg border border-dashed border-tinta/30 px-4 py-5 text-[14px] leading-relaxed text-tinta/75">
        Completá provincia, localidad y código postal y te mostramos en un mapa las sucursales del Correo más cerca tuyo.
        {error && <p className="mt-2 text-marron">{error}</p>}
      </div>
    );
  }

  return (
    <div id="f-sucursalNombre" tabIndex={-1} className="grid gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[14px] leading-snug text-tinta/75">
          {desde ? (gps ? "Cerca de donde estás ahora" : exacta ? "Cerca de tu casa" : `Cerca del CP ${codigoPostal.toUpperCase() || localidad}`) : "Buscando sucursales…"}
        </p>
        <button type="button" onClick={usarUbicacion} className="shrink-0 text-[13px] text-marron underline underline-offset-4">
          {buscandoGps ? "Ubicando…" : "Usar mi ubicación"}
        </button>
      </div>

      {error && !elegida && (
        <p role="alert" className="rounded-lg border border-marron px-3.5 py-2.5 text-[14px] text-marron">
          {error}
        </p>
      )}
      {elegidaInfo && (
        <p className="rounded-lg bg-lino/70 px-3.5 py-2.5 text-[14px] leading-snug">
          <span className="text-tinta/70">Lo retirás en </span>
          {nombreLindo(elegidaInfo.nombre)} · {direccionLinda(elegidaInfo.direccion)}, {nombreLindo(elegidaInfo.localidad)}
        </p>
      )}

      <Mapa desde={desde} sucursales={cercanas} elegida={elegida} onElegir={elegir} />

      {lista && desde && cercanas.length === 0 && (
        <p className="text-[14px] text-tinta/75">No encontramos sucursales en esa zona. Revisá el código postal.</p>
      )}

      <ul className="grid gap-2" role="radiogroup" aria-label="Sucursales cercanas">
        {visibles.map((s) => {
          const marcada = s.nombre === elegida;
          const n = cercanas.indexOf(s) + 1;
          return (
            <li key={s.nombre + s.direccion}>
              <button
                type="button"
                role="radio"
                aria-checked={marcada}
                onClick={() => elegir(s)}
                className={`flex w-full items-start gap-3 rounded-lg border px-3.5 py-3 text-left transition-colors ${
                  marcada ? "border-tinta bg-lino/60" : "border-tinta/25"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] ${
                    marcada ? "bg-tinta text-crema" : "border border-tinta/40 text-tinta/80"
                  }`}
                >
                  {n}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-snug">
                    {nombreLindo(s.nombre)}
                    {s.oficial && <span className="ml-2 rounded-full border border-tinta/30 px-2 py-px align-middle text-[11px] tracking-wide text-tinta/70">Correo</span>}
                  </span>
                  <span className="block text-[13.5px] leading-snug text-tinta/75">
                    {direccionLinda(s.direccion)}, {nombreLindo(s.localidad)}
                  </span>
                  {s.horario && <span className="mt-0.5 block text-[12.5px] leading-snug text-tinta/60">{horarioLindo(s.horario)}</span>}
                </span>
                <span className="shrink-0 pt-0.5 text-[13px] text-tinta/70">{textoDistancia(s.km)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!verMas && cercanas.length > VISIBLES && (
        <button type="button" onClick={() => setVerMas(true)} className="justify-self-start text-[14px] text-marron underline underline-offset-4">
          Ver más sucursales
        </button>
      )}
    </div>
  );
}

function horarioLindo(h: string) {
  return h
    .toLowerCase()
    .replace(/(\d{2})\.(\d{2})/g, "$1:$2")
    .replace(/\s*\/\s*/g, " · ")
    .replace(/(\d{2}:\d{2})\s+(?=(lun|mar|mie|jue|vie|sab|dom))/g, "$1 · ")
    .replace(/\bsab\b/g, "sáb")
    .replace(/\bmie\b/g, "mié")
    .replace(/^./, (c) => c.toUpperCase());
}

/** Mapa con su casa y las sucursales numeradas. Leaflet + mapa de CARTO (sin clave). */
function Mapa({ desde, sucursales, elegida, onElegir }: { desde: Punto | null; sucursales: ConDistancia[]; elegida: string; onElegir: (s: Sucursal) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<Leaflet.Map | null>(null);
  const capa = useRef<Leaflet.LayerGroup | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const [listo, setListo] = useState(false);
  const encuadre = useRef("");
  const elegirRef = useRef(onElegir);
  elegirRef.current = onElegir;

  useEffect(() => {
    let vivo = true;
    import("leaflet").then((mod) => {
      if (!vivo || !caja.current || mapa.current) return;
      const lib = (mod as unknown as { default?: typeof Leaflet }).default ?? (mod as unknown as typeof Leaflet);
      L.current = lib;
      const m = lib.map(caja.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false }).setView([-34.6, -58.44], 12);
      lib
        .tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>',
        })
        .addTo(m);
      m.attributionControl.setPrefix(false);
      lib.control.zoom({ position: "bottomright" }).addTo(m);
      capa.current = lib.layerGroup().addTo(m);
      mapa.current = m;
      setListo(true);
    });
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, []);

  useEffect(() => {
    const lib = L.current;
    const m = mapa.current;
    if (!listo || !lib || !m || !capa.current) return;
    capa.current.clearLayers();
    const puntos: [number, number][] = [];
    if (desde) {
      lib
        .marker([desde.lat, desde.lng], {
          icon: lib.divIcon({ className: "", html: '<div class="pin-casa"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
          interactive: false,
          keyboard: false,
        })
        .addTo(capa.current);
      puntos.push([desde.lat, desde.lng]);
    }
    sucursales.forEach((s, i) => {
      const marcada = s.nombre === elegida;
      lib
        .marker([s.lat, s.lng], {
          icon: lib.divIcon({
            className: "",
            html: `<div class="pin-sucursal${marcada ? " pin-elegida" : ""}">${i + 1}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          }),
          zIndexOffset: marcada ? 1000 : 0,
          title: s.nombre,
        })
        .on("click", () => elegirRef.current(s))
        .addTo(capa.current!);
      if (i < VISIBLES) puntos.push([s.lat, s.lng]);
    });
    // Reencuadrar solo si cambió desde dónde busca (no al tocar una sucursal).
    const clave = `${desde?.lat},${desde?.lng},${sucursales.map((s) => s.nombre).join("|")}`;
    if (clave === encuadre.current) return;
    encuadre.current = clave;
    if (puntos.length > 1) m.fitBounds(lib.latLngBounds(puntos), { padding: [28, 28], maxZoom: 16 });
    else if (puntos.length === 1) m.setView(puntos[0], 14);
  }, [listo, desde, sucursales, elegida]);

  return <div ref={caja} className="mapa-sucursales h-[260px] w-full overflow-hidden rounded-lg border border-tinta/20 bg-lino/40 md:h-[320px]" />;
}
