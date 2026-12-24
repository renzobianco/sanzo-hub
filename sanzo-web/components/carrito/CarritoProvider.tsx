"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { chapita, getProducto, ofertaChapita } from "@/data/products";
import { idRetiroVigente, retiro } from "@/data/envios";
import { llevaChapita, regaloKitVigente } from "@/lib/chapita";
import {
  armarCombos,
  calcularTotales,
  claveLinea,
  MAX_CANTIDAD,
  resolverLineas,
  type LineaCarrito,
  type Totales,
  type Ubicacion,
} from "@/lib/carrito";
import { esGrabado } from "@/lib/grabado";
import type { Personalizacion } from "@/lib/personalizacion";
import { trackMeta } from "@/lib/meta/cliente";
import { datosDeContenidos } from "@/lib/meta/datos";
import { OfertaChapita } from "./OfertaChapita";

const CLAVE_STORAGE = "sanzo-carrito-v1";

interface CarritoContexto {
  lineas: LineaCarrito[];
  ubicacion: Ubicacion;
  totales: Totales;
  abierto: boolean;
  /** true cuando ya se leyó localStorage (evita parpadeos en /checkout). */
  listo: boolean;
  /** Id del combo que se acaba de armar con piezas sueltas (unos segundos), para avisarlo. */
  armado: string | null;
  agregar: (
    productoId: string,
    opcion?: string,
    opts?: {
      abrir?: boolean;
      personalizacion?: Personalizacion;
      imagen?: string;
      imagenAtras?: string;
      guia?: string;
      originales?: string[];
      miniatura?: string;
      /** Precio que se le avisa a Meta si no es el de lista (la chapita del cartel sale `ofertaChapita.precio`). */
      precioMeta?: number;
    },
  ) => void;
  cambiarCantidad: (key: string, cantidad: number) => void;
  /** Pone, cambia o saca (undefined) la personalización de una línea. */
  personalizar: (key: string, personalizacion?: Personalizacion) => void;
  /** Corrige la opción de una línea (ej. el grabado de una chapita). Lo demás, imágenes incluidas, queda igual. */
  cambiarOpcion: (key: string, opcion: string) => void;
  /** Saca unidades de una o varias líneas a la vez; por unos segundos se puede deshacer. */
  quitar: (unidades: Record<string, number>) => void;
  /** Vuelve a poner lo último que se quitó. null = no hay nada para deshacer. */
  deshacer: (() => void) | null;
  vaciar: () => void;
  setUbicacion: (u: Ubicacion) => void;
  abrir: () => void;
  cerrar: () => void;
  /**
   * Muestra el cartel de la chapita (si corresponde) y después llama a `seguir`
   * (abrir el carrito o ir al checkout). Si ya tiene chapita o dijo que no, sigue directo.
   */
  ofrecerChapita: (seguir: () => void, conKit?: boolean) => void;
  /**
   * Combo que trae chapita (Combo Identidad): abre directo la personalización y, si la completa,
   * llama a `listo` con el texto del grabado ("Corazón · Coco"). Si cancela, no pasa nada.
   */
  /** Abre la personalización de la chapita; `titulo` reemplaza el de arriba (ej. "Chapita 2 de 3"). */
  pedirGrabado: (listo: (grabado: string, imagen?: string, imagenAtras?: string) => void, titulo?: string) => void;
}

const Ctx = createContext<CarritoContexto | null>(null);

const ubicacionVacia: Ubicacion = { provincia: "", cp: "", entrega: "domicilio" };

export function CarritoProvider({ children }: { children: React.ReactNode }) {
  const [lineas, setLineas] = useState<LineaCarrito[]>([]);
  const [ubicacion, setUbicacion] = useState<Ubicacion>(ubicacionVacia);
  const [abierto, setAbierto] = useState(false);
  const [listo, setListo] = useState(false);
  const [armado, setArmado] = useState<string | null>(null);
  const [seguirTrasOferta, setSeguirTrasOferta] = useState<(() => void) | null>(null);
  const [alGrabar, setAlGrabar] = useState<((grabado: string, imagen?: string, imagenAtras?: string) => void) | null>(null);
  const [tituloGrabado, setTituloGrabado] = useState<string>();
  // Cada pedido de grabado arranca el cartel de cero (en el Combo Manada se piden tres seguidos).
  const [vezGrabado, setVezGrabado] = useState(0);
  const dijoQueNo = useRef(false);
  // Black Friday: la chapita se ofrece de regalo porque acaba de sumar el kit.
  const [regaloEnCartel, setRegaloEnCartel] = useState(false);
  // Lo último que se quitó: cómo estaba el carrito y cómo quedó (si después cambia otra cosa, ya no se ofrece).
  const [quitado, setQuitado] = useState<{ antes: LineaCarrito[]; despues: LineaCarrito[] } | null>(null);
  const lineasRef = useRef(lineas);
  lineasRef.current = lineas;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CLAVE_STORAGE);
      if (raw) {
        const data = JSON.parse(raw);
        if (Array.isArray(data?.lineas)) setLineas(data.lineas);
        if (data?.ubicacion && typeof data.ubicacion.provincia === "string")
          setUbicacion({
            provincia: data.ubicacion.provincia,
            cp: typeof data.ubicacion.cp === "string" ? data.ubicacion.cp : "",
            entrega: data.ubicacion.entrega === "sucursal" || (data.ubicacion.entrega === "retiro" && retiro.activo) ? data.ubicacion.entrega : "domicilio",
            puntoRetiro: typeof data.ubicacion.puntoRetiro === "string" ? idRetiroVigente(data.ubicacion.puntoRetiro) : undefined,
          });
      }
    } catch {
      // localStorage bloqueado o datos viejos: arrancamos vacío.
    }
    setListo(true);
  }, []);

  // Si las piezas sueltas completan un combo, quedan reemplazadas por el combo (y se avisa unos segundos).
  useEffect(() => {
    const { lineas: nuevas, armados } = armarCombos(lineas);
    if (armados.length === 0) return;
    setLineas(nuevas);
    setArmado(armados[armados.length - 1]);
  }, [lineas]);

  useEffect(() => {
    if (!armado) return;
    const t = window.setTimeout(() => setArmado(null), 5000);
    return () => window.clearTimeout(t);
  }, [armado]);

  useEffect(() => {
    if (!listo) return;
    try {
      window.localStorage.setItem(CLAVE_STORAGE, JSON.stringify({ lineas, ubicacion }));
    } catch {
      // Sin almacenamiento disponible: el carrito vive solo en memoria.
    }
  }, [lineas, ubicacion, listo]);

  const agregar = useCallback<CarritoContexto["agregar"]>((productoId, opcion, opts) => {
    const personalizacion = opts?.personalizacion;
    const imagen = opts?.imagen;
    const imagenAtras = opts?.imagenAtras;
    const { guia, originales, miniatura } = opts ?? {};
    // Dos termos con el mismo texto pueden tenerlo en otro lugar: cada diseño es su línea.
    const key = claveLinea(productoId, opcion, personalizacion, imagen, imagenAtras) + (esGrabado(productoId) ? `__${Date.now()}` : "");
    setLineas((prev) => {
      const existe = prev.find((l) => l.key === key);
      if (existe) {
        return prev.map((l) => (l.key === key ? { ...l, cantidad: Math.min(MAX_CANTIDAD, l.cantidad + 1) } : l));
      }
      return [...prev, { key, productoId, opcion, personalizacion, imagen, imagenAtras, guia, originales, miniatura, cantidad: 1 }];
    });
    // AddToCart para Meta, con el precio real de la unidad (personalización incluida).
    const [linea] = resolverLineas([{ key, productoId, opcion, personalizacion, imagen, cantidad: 1 }]);
    if (linea) {
      const precio = opts?.precioMeta ?? linea.unitario;
      trackMeta("AddToCart", {
        ...datosDeContenidos([{ id: productoId, quantity: 1, item_price: precio }], precio, !!personalizacion),
        content_name: linea.producto.nombre,
      });
    }
    if (opts?.abrir !== false) setAbierto(true);
  }, []);

  const cambiarCantidad = useCallback((key: string, cantidad: number) => {
    setLineas((prev) =>
      cantidad <= 0
        ? prev.filter((l) => l.key !== key)
        : prev.map((l) => (l.key === key ? { ...l, cantidad: Math.min(MAX_CANTIDAD, cantidad) } : l)),
    );
  }, []);

  // Cambia la clave de la línea; si ya había otra igual (mismo producto, opción y personalización), se juntan.
  const personalizar = useCallback((key: string, personalizacion?: Personalizacion) => {
    setLineas((prev) => {
      const linea = prev.find((l) => l.key === key);
      if (!linea) return prev;
      const nueva = claveLinea(linea.productoId, linea.opcion, personalizacion);
      if (nueva === key) return prev.map((l) => (l.key === key ? { ...l, personalizacion } : l));
      const igual = prev.find((l) => l.key === nueva);
      if (igual) {
        return prev
          .filter((l) => l.key !== key)
          .map((l) => (l.key === nueva ? { ...l, cantidad: Math.min(MAX_CANTIDAD, l.cantidad + linea.cantidad) } : l));
      }
      return prev.map((l) => (l.key === key ? { ...l, key: nueva, personalizacion } : l));
    });
  }, []);

  const cambiarOpcion = useCallback((key: string, opcion: string) => {
    setLineas((prev) => {
      const linea = prev.find((l) => l.key === key);
      if (!linea) return prev;
      const nueva = claveLinea(linea.productoId, opcion, linea.personalizacion, linea.imagen, linea.imagenAtras);
      if (nueva === key) return prev;
      const igual = prev.find((l) => l.key === nueva);
      if (igual) {
        return prev
          .filter((l) => l.key !== key)
          .map((l) => (l.key === nueva ? { ...l, cantidad: Math.min(MAX_CANTIDAD, l.cantidad + linea.cantidad) } : l));
      }
      return prev.map((l) => (l.key === key ? { ...l, key: nueva, opcion, miniatura: undefined } : l));
    });
  }, []);

  const quitar = useCallback((unidades: Record<string, number>) => {
    const antes = lineasRef.current;
    const despues = antes.map((l) => ({ ...l, cantidad: l.cantidad - (unidades[l.key] ?? 0) })).filter((l) => l.cantidad > 0);
    setLineas(despues);
    setQuitado({ antes, despues });
  }, []);
  useEffect(() => {
    if (!quitado) return;
    const t = window.setTimeout(() => setQuitado(null), 8000);
    return () => window.clearTimeout(t);
  }, [quitado]);
  const deshacer = useMemo(
    () =>
      quitado && quitado.despues === lineas
        ? () => {
            setLineas(quitado.antes);
            setQuitado(null);
          }
        : null,
    [quitado, lineas],
  );
  const vaciar = useCallback(() => setLineas([]), []);
  const abrir = useCallback(() => setAbierto(true), []);
  const cerrar = useCallback(() => setAbierto(false), []);

  const ofrecerChapita = useCallback((seguir: () => void, conKit?: boolean) => {
    // Con el kit en Black Friday la chapita es de regalo: se ofrece aunque antes haya dicho que no.
    const regalo = !!conKit && chapita.disponible && regaloKitVigente();
    const yaTiene = lineasRef.current.some((l) => {
      const p = getProducto(l.productoId);
      return !!p && llevaChapita(p);
    });
    setRegaloEnCartel(regalo);
    if (regalo) setSeguirTrasOferta(() => seguir);
    else if (!ofertaChapita.activa || !chapita.disponible || dijoQueNo.current || yaTiene) seguir();
    else setSeguirTrasOferta(() => seguir);
  }, []);

  const pedirGrabado = useCallback((listo: (grabado: string, imagen?: string, imagenAtras?: string) => void, titulo?: string) => {
    setAlGrabar(() => listo);
    setTituloGrabado(titulo);
    setVezGrabado((v) => v + 1);
  }, []);

  function cerrarOferta(sumar?: string, imagen?: string, imagenAtras?: string) {
    const seguir = seguirTrasOferta;
    if (sumar) agregar(chapita.id, sumar, { abrir: false, imagen, imagenAtras, precioMeta: regaloEnCartel ? 0 : ofertaChapita.precio });
    else dijoQueNo.current = true; // no se la volvemos a ofrecer en esta visita
    setSeguirTrasOferta(null);
    seguir?.();
  }

  const totales = useMemo(() => calcularTotales(lineas, ubicacion), [lineas, ubicacion]);

  const valor = useMemo(
    () => ({
      lineas,
      ubicacion,
      totales,
      abierto,
      listo,
      armado,
      agregar,
      cambiarCantidad,
      personalizar,
      cambiarOpcion,
      quitar,
      deshacer,
      vaciar,
      setUbicacion,
      abrir,
      cerrar,
      ofrecerChapita,
      pedirGrabado,
    }),
    [lineas, ubicacion, totales, abierto, listo, armado, agregar, cambiarCantidad, personalizar, cambiarOpcion, quitar, deshacer, vaciar, abrir, cerrar, ofrecerChapita, pedirGrabado],
  );

  return (
    <Ctx.Provider value={valor}>
      {children}
      {/* Un solo cartel: la oferta al comprar, o la personalización de la chapita de un combo. */}
      <OfertaChapita
        key={vezGrabado}
        abierta={seguirTrasOferta !== null || alGrabar !== null}
        modo={alGrabar ? "combo" : "oferta"}
        regalo={!alGrabar && regaloEnCartel}
        titulo={alGrabar ? tituloGrabado : undefined}
        onSumar={(texto, imagen, imagenAtras) => {
          if (alGrabar) {
            // Primero se cierra este pedido: el que sigue (si hay) puede pedir otro grabado.
            setAlGrabar(null);
            alGrabar(texto, imagen, imagenAtras);
          } else cerrarOferta(texto, imagen, imagenAtras);
        }}
        onNo={() => (alGrabar ? setAlGrabar(null) : cerrarOferta())}
      />
    </Ctx.Provider>
  );
}

export function useCarrito() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCarrito tiene que usarse dentro de <CarritoProvider>");
  return ctx;
}
