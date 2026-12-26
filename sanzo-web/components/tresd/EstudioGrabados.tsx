"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { estudioGrabados as t, extraGrabado, coloresDe, precioPieza, precioSeparado, type PiezaGrabable } from "@/data/grabados";
import { chapita, clientes, ofertaChapita } from "@/data/products";
import { EMOJIS, idGrabado, nombreLado as ladoDe, textoGrabadoPieza, topeDe } from "@/lib/grabado";
import { extraPorElementos, letrasChapita, TEL_MODERNA, textoGrabado, validarGrabado, type Grabado } from "@/lib/chapita";
import { formatearPrecio } from "@/lib/formato";
import { CODIGO_EJEMPLO, lugarQr, textosQr } from "@/data/qr";
import { cuadraditos, datosQrVacios, guardarQr, revisarQr, type CampoQr, type DatosQr } from "@/lib/qr";
import { familia } from "@/lib/fuentes";
import { fuenteDeCanvas, subirImagen } from "@/lib/subirImagen";
import { esTelefono } from "@/lib/telefono";
import type { Encuadre } from "@/lib/laser";
import type { Caja, Elemento, ponerPieza } from "@/lib/piezas3d";
import { useCarrito } from "../carrito/CarritoProvider";
import { CuandoLlega } from "../CuandoLlega";
import { Pestanas } from "./Controles";
import { FormularioQr, QueVaAtras } from "./DatosQr";
import { DemoGrabado } from "./DemoGrabado";
import { EncuadrarCara } from "./EncuadrarCara";
import { useEscena } from "./useEscena";
import { useGuiado } from "./useGuiado";

type Lado = "adelante" | "atras";
type Paso = "base" | Lado | "letra";
/** `miniatura` = la imagen ya pasada a grabado. `subida` = la original, que viaja con el pedido (solo lo que va al carrito). */
export type Item = Elemento & { id: number; miniatura?: string; subida?: Promise<string | undefined>; /** Lo sumaron con "+ Teléfono": solo números, y siempre en Jost. */ telefono?: boolean; /** Es el QR de atrás: los datos que se ven al escanearlo. */ qr?: DatosQr; /** Lo que había antes de poner el QR, por si lo sacan. */ antes?: Item[] };
export type Caras = Record<Lado, Item[]>;
/** Todo lo que se elige de una pieza. */
export interface Diseno {
  forma: string;
  color: string;
  letra: string;
  caras: Caras;
}
/** `n`: en el combo, cada chapita arranca con una forma distinta. */
export const disenoVacio = (p: PiezaGrabable, n = 0): Diseno => ({ forma: p.formas?.find((f) => f.id === t.cuantas.formas[n])?.id ?? p.formas?.[0].id ?? "", color: p.colores[0].id, letra: p.letra ?? letrasChapita[0].id, caras: { adelante: [], atras: [] } });
let proximoId = 1;
const LADOS = ["adelante", "atras"] as const;
/** ¿Hay dos cosas una arriba de la otra? */
const encimados = (cajas: Caja[]) => cajas.some((a, i) => cajas.slice(i + 1).some((b) => Math.abs(a.x - b.x) < (a.ancho + b.ancho) * 0.46 && Math.abs(a.y - b.y) < (a.alto + b.alto) * 0.36));
/** Entre qué tamaños se puede elegir (1 = lo que mide un renglón solo). */
const ESCALA = { min: 0.25, max: 1.9 };
/** El círculo que dice "Tu imagen", en blanco como cualquier grabado: para cuando la foto no da para mostrar un buen dibujo. */
async function marcaTuImagen(texto: string) {
  const c = document.createElement("canvas");
  c.width = c.height = 480;
  const x = c.getContext("2d");
  if (!x) throw new Error("Sin canvas");
  const jost = getComputedStyle(document.documentElement).getPropertyValue("--font-jost") || getComputedStyle(document.body).fontFamily;
  const letra = `500 82px ${jost.split(",")[0]}`;
  await document.fonts.load(letra, texto).catch(() => {});
  x.strokeStyle = x.fillStyle = "#fff";
  x.lineWidth = 12;
  x.beginPath();
  x.arc(240, 240, 226, 0, Math.PI * 2);
  x.stroke();
  x.font = letra;
  x.textAlign = "center";
  x.textBaseline = "middle";
  texto.split(" ").forEach((p, i, todas) => x.fillText(p, 240, 240 + (i - (todas.length - 1) / 2) * 92));
  return c.toDataURL("image/png");
}

/** El QR en blanco, como cualquier grabado. El de la vista previa abre una página de muestra: el definitivo se arma al comprar. */
async function dibujarQr() {
  const m = cuadraditos(CODIGO_EJEMPLO);
  const lado = 24;
  const c = document.createElement("canvas");
  c.width = c.height = m.length * lado;
  const x = c.getContext("2d");
  if (!x) throw new Error("Sin canvas");
  x.fillStyle = "#fff";
  m.forEach((fila, y) => fila.forEach((v, n) => v && x.fillRect(n * lado, y * lado, lado, lado)));
  const img = document.createElement("img");
  img.src = c.toDataURL("image/png");
  await img.decode();
  return img;
}
/** Guarda los datos y devuelve el código que se graba. */
async function pedirQr(datos: DatosQr): Promise<string> {
  const res = await fetch("/api/qr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(datos), signal: AbortSignal.timeout(15000) }).catch(() => null);
  const j = (await res?.json().catch(() => null)) as { ok?: boolean; codigo?: string; clave?: string; error?: string } | null;
  if (!j?.ok || !j.codigo || !j.clave) throw new Error(j?.error ?? textosQr.error);
  guardarQr({ codigo: j.codigo, clave: j.clave, mascota: datos.mascota, fecha: Date.now() });
  return j.codigo;
}

const lleno = (e: Item) => e.tipo === "imagen" || !!e.texto.trim();
const cuantos = (d: Diseno) => LADOS.reduce((n, l) => n + d.caras[l].filter(lleno).length, 0);

/** El diseño de una chapita, como lo guarda el carrito (lib/chapita.ts). */
function aGrabado(d: Diseno): Grabado {
  const cara = (l: Lado) => {
    const items = d.caras[l].filter(lleno);
    return { textos: items.flatMap((e) => (e.tipo === "texto" ? [e.texto.trim()] : [])), en: items.findIndex((e) => e.tipo === "imagen" && !e.qr) };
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
    atrasQr: d.caras.atras.some((e) => e.qr) ? CODIGO_EJEMPLO : undefined,
    // La letra es la del frente; atrás va siempre la de la marca (Renzo, 2026-12-26).
    letra: ad.textos.some((x) => !esTelefono(x)) ? d.letra : undefined,
    atrasModerna: true,
    telefonoModerna: true,
    // El 120 % de siempre.
    tamLetra: 1.2,
    libre: true,
  };
}

/** La imagen original, para grabar: se sube mientras siguen armando. */
const subirOriginal = (archivo: File) =>
  import("@/lib/laser")
    .then(({ imagenParaSubir }) => imagenParaSubir(archivo))
    .then(subirImagen)
    .catch(() => undefined);

/** La letra de atrás de la chapita. */
const LETRA_ATRAS = letrasChapita[0].id;
const fuenteDe = (letra: string) => fuenteDeCanvas(familia(letra));

/** El personalizador de una pieza: se gira con el dedo y lleva textos e imágenes adelante y atrás (Santi, 2026-12-22). */
export function EstudioGrabados({
  pieza,
  disenos,
  cuantas,
  onCuantas,
  onDiseno,
  onListo,
  onVolver,
  sigue,
  directo,
  titulo,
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
  /** Es parte de un combo y falta otra pieza: suma esta y sigue, sin abrir el carrito. */
  sigue?: boolean;
  /** Va derecho a armar, sin la demo: la que sigue de un combo. */
  directo?: boolean;
  /** Arriba del armado en el celu, si no es el nombre de la pieza (los combos). */
  titulo?: string;
}) {
  const seccion = useRef<HTMLElement>(null);
  const armar = useRef<HTMLDivElement>(null);
  const pasos = useRef<HTMLDivElement>(null);
  const { caja, escena, estado, tocada, fallo, prender } = useEscena(seccion, { giro: pieza.formas ? -0.14 : -0.18, tela: pieza.apoyo === "acostada" });
  const puesta = useRef<ReturnType<typeof ponerPieza> | null>(null);
  const [version, setVersion] = useState(0);
  const { agregar, abrir } = useCarrito();

  const [cual, setCual] = useState(0);
  const actual = Math.min(cual, cuantas - 1);
  const diseno = disenos[actual];
  const { caras, letra } = diseno;
  const cambiarDiseno = (c: Partial<Diseno>) => onDiseno(actual, (d) => ({ ...d, ...c }));
  const forma = pieza.formas?.find((f) => f.id === diseno.forma);
  const colores = coloresDe(pieza, diseno.forma);
  const color = colores.find((c) => c.id === diseno.color) ?? colores[0];
  // El primer paso es la forma o el color; si no hay nada para elegir, directo a escribir.
  const tieneBase = !!pieza.formas || pieza.colores.length > 1;
  const [paso, setPaso] = useState<Paso>(tieneBase ? "base" : "adelante");
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [foto, setFoto] = useState<"" | "cargando" | "error" | "tuImagen">("");
  /** La foto recién elegida, mientras marcan la cara. */
  const [encuadrando, setEncuadrando] = useState<{ lado: Lado; archivo: File } | null>(null);
  const campos = useRef<HTMLUListElement>(null);
  /** El texto o la imagen que están acomodando. */
  const [elegido, setElegido] = useState<number | null>(null);
  const [arrastra, setArrastra] = useState(false);
  /** Dónde y de qué tamaño quedó cada elemento de la que se está armando. */
  const [cajas, setCajas] = useState<Record<Lado, Caja[]>>({ adelante: [], atras: [] });
  const cajasDe = useRef<Record<Lado, Caja[]>[]>([]);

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
        }, pieza.carrito ? undefined : (...a) => moverEn.current?.(...a));
        setVersion((v) => v + 1);
      })
      .catch(() => vivo && fallo());
    return () => {
      vivo = false;
      puesta.current = null;
    };
  }, [estado, escena, fallo, pieza, color, formas]);

  useEffect(() => puesta.current?.elegir(actual), [version, actual]);
  // Las que arrancan escribiendo se acercan apenas carga el 3D.
  useEffect(() => {
    if (paso === "adelante" || paso === "atras") puesta.current?.mirar(paso);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- al cambiar de paso lo hace `irA`
  }, [version]);

  // En el celu todas las piezas se arman en su propia pantalla, paso a paso y sin la página atrás (Renzo, 2026-12-26).
  // Volver con el "atrás" del celu trae la dirección de antes: se repone cuántas eran.
  const guia = useGuiado(armar, () => onCuantas(cuantas));
  const guiado = guia.abierto;

  const cantidad = cuantos(diseno);
  const vacio = cantidad === 0;
  // El grabado de cada una: lo que escriben o, de entrada, el ejemplo. 
  const mostrada = useRef(-1);
  useEffect(() => {
    if (!version) return;
    let vivo = true;
    const marcado = !pieza.carrito && elegido !== null && (paso === "adelante" || paso === "atras") ? { id: elegido, arrastra } : undefined;
    disenos.forEach((d, n) => {
      const fuente = fuenteDe(d.letra);
      const deAtras = pieza.carrito ? fuenteDe(LETRA_ATRAS) : fuente;
      const ejemplo = { ...pieza.ejemplo, ...(n ? { adelante: t.cuantas.ejemplos[n] } : {}) };
      const ver = (l: Lado): Elemento[] => {
        if (cuantos(d) > 0) return d.caras[l].map((e) => (e.qr ? { ...e, ...lugarQr[d.forma] } : e));
        const abajo = l === "adelante" && ejemplo.abajo;
        return [{ tipo: "texto", texto: ejemplo[l] }, ...(abajo ? [{ tipo: "texto" as const, texto: abajo, escala: 0.5 }] : [])];
      };
      const pintar = () => {
        if (!vivo || !puesta.current) return;
        const nuevas = { ...puesta.current.grabar(n, { adelante: ver("adelante"), atras: ver("atras") }, fuente, n === actual ? marcado : undefined, deAtras) };
        const antes = cajasDe.current[n];
        cajasDe.current[n] = nuevas;
        if (n === actual && (!antes || antes.adelante !== nuevas.adelante || antes.atras !== nuevas.atras || n !== mostrada.current)) {
          mostrada.current = n;
          setCajas(nuevas);
        }
      };
      // Con la letra ya cargada se dibuja en el momento: al arrastrar no se puede esperar.
      // Solo la primera familia: la de reemplazo ("... Fallback") falla en los celulares que no traen Times o Arial, y se dibujaba con otra letra.
      const css = [fuente, deAtras, fuenteDe("jost")].map((f) => `${f.peso} 60px ${f.familia.split(",")[0]}`);
      if (css.every((c) => document.fonts.check(c, "Aá"))) pintar();
      else Promise.all(css.map((c) => document.fonts.load(c, "Aá"))).then(pintar, pintar);
    });
    return () => {
      vivo = false;
    };
  }, [version, disenos, pieza, actual, elegido, arrastra, paso]);

  /** `sinTocar`: al cambiar de chapita no se le agrega nada. */
  const irA = (p: Paso, sinTocar?: number) => {
    setPaso(p);
    setFoto("");
    if (p !== "letra") puesta.current?.mirar(p === "base" ? undefined : p);
    // En la chapita la letra es solo la de adelante: se elige mirando el frente. En las demás también, si atrás no va nada.
    if (p === "adelante" || (p === "letra" && (pieza.carrito || !caras.atras.some(lleno)))) escena.current?.girarA(0);
    if (p === "atras") escena.current?.girarA(pieza.lados ? 0 : Math.PI);
    // Al entrar a un lado vacío ya hay un renglón para escribir.
    if (sinTocar === undefined && (p === "adelante" || p === "atras")) cambiar(p, (v) => (v.length ? v : [{ id: proximoId++, tipo: "texto", texto: "" }]));
  };

  /** Desde el botón de abajo: el paso puede haber quedado arriba, fuera de la pantalla. */
  const llevarA = (p: Paso, sinTocar?: number) => {
    irA(p, sinTocar);
    window.setTimeout(() => {
      if (p === "adelante" && !guiado) campos.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus({ preventScroll: true });
      if (!guiado) pasos.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 40);
  };
  function cambiar(l: Lado, f: (v: Item[]) => Item[]) {
    setAviso("");
    onDiseno(actual, (d) => ({ ...d, caras: { ...d.caras, [l]: f(d.caras[l]) } }));
  }
  const sumarTexto = (l: Lado, telefono?: boolean) => {
    cambiar(l, (v) => [...v, { id: proximoId++, tipo: "texto", texto: "", telefono }]);
    window.setTimeout(() => campos.current?.querySelector<HTMLTextAreaElement>("li:last-child textarea")?.focus(), 30);
  };
  /** En la chapita, el orden de los textos. */
  const mover = (l: Lado, i: number, d: number) =>
    cambiar(l, (v) => {
      const n = [...v];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  /** Antes de mover una cosa, las demás de ese lado quedan fijas donde están. */
  const fijar = (v: Item[], donde: Caja[]) =>
    v.map((e) => {
      const c = donde.find((x) => x.id === e.id);
      return c && e.x === undefined ? { ...e, x: c.x, y: c.y, escala: c.escala } : e;
    });
  const moverEn = useRef<((n: number, l: Lado, id: number, x: number, y: number, fase: "empieza" | "sigue" | "termina") => void) | null>(null);
  moverEn.current = (n, l, id, x, y, fase) => {
    if (fase === "empieza") {
      setCual(n);
      setPaso(l);
      setElegido(id);
      setAviso("");
    }
    setArrastra(fase === "sigue");
    if (fase === "sigue") onDiseno(n, (d) => ({ ...d, caras: { ...d.caras, [l]: fijar(d.caras[l], cajasDe.current[n]?.[l] ?? []).map((e) => (e.id === id ? { ...e, x, y } : e)) } }));
  };
  /** Las flechas: de a poquito, para dejarlo justo. */
  const correr = (l: Lado, id: number, dx: number, dy: number) =>
    cambiar(l, (v) => {
      const c = cajas[l].find((x) => x.id === id);
      return !c ? v : fijar(v, cajas[l]).map((e) => (e.id === id ? { ...e, x: Math.min(1, Math.max(0, c.x + dx)), y: Math.min(1, Math.max(0, c.y + dy)) } : e));
    });
  const agrandar = (l: Lado, id: number, escala: number) => (setElegido(id), cambiar(l, (v) => v.map((e) => (e.id === id ? { ...e, escala } : e))));
  const acomodarSolo = (l: Lado) => cambiar(l, (v) => v.map((e) => ({ ...e, x: undefined, y: undefined, escala: undefined })));

  const qrDe = (d: Diseno) => d.caras.atras.find((e) => e.qr)?.qr;
  const qr = qrDe(diseno);
  /** El QR se ofrece solo si la base ya puede guardar los datos. */
  const [hayQr, setHayQr] = useState(false);
  useEffect(() => {
    if (!pieza.carrito) return;
    let vivo = true;
    fetch("/api/qr").then((r) => r.json()).then((j: { listo?: boolean }) => vivo && setHayQr(j.listo === true)).catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [pieza.carrito]);
  /** Los errores del formulario del QR se muestran recién cuando quisieron comprar. */
  const [erroresQr, setErroresQr] = useState<Partial<Record<CampoQr, string>>>({});
  const ponerQr = async (si: boolean) => {
    setErroresQr({});
    if (!si) return cambiar("atras", (v) => v.find((e) => e.qr)?.antes ?? []);
    try {
      const imagen = await dibujarQr();
      cambiar("atras", (v) => (v.some((e) => e.qr) ? v : [{ id: proximoId++, tipo: "imagen", imagen, qr: datosQrVacios(), antes: v }]));
    } catch {
      setAviso(textosQr.error);
    }
  };

  const elegirFoto = async (l: Lado, archivo: File, encuadre?: Encuadre) => {
    setEncuadrando(null);
    setFoto("cargando");
    try {
      const [{ aGrabadoLaser }, { nivelEquipo }] = await Promise.all([import("@/lib/laser"), import("@/lib/equipo")]);
      const { grabado, flojo } = await aGrabadoLaser(archivo, { lado: 720, sacarFondo: nivelEquipo() !== "bajo", encuadre });
      const vista = flojo ? await marcaTuImagen(t.tuImagen) : grabado;
      const img = document.createElement("img");
      img.src = vista;
      await img.decode();
      const nueva: Item = { id: proximoId++, tipo: "imagen", imagen: img, redonda: !!encuadre, miniatura: vista, subida: porCarrito ? subirOriginal(archivo) : undefined };
      // El renglón vacío del comienzo deja su lugar a la imagen.
      cambiar(l, (v) => [...(v.length === 1 && !lleno(v[0]) ? [] : v), nueva]);
      setFoto(flojo ? "tuImagen" : "");
    } catch {
      setFoto("error");
    }
  };

  const deMas = Math.max(0, cantidad - extraGrabado.incluidos);
  const extra = extraPorElementos(cantidad);
  const precios = disenos.map((d) => precioPieza(pieza, d.forma));
  const separado = precioSeparado(pieza, diseno.forma);
  // Con el combo, la tercera chapita va de regalo (los elementos de más se pagan siempre).
  const base = precios.includes(null) ? null : precios.reduce<number>((a, b) => a + b!, 0) - (cuantas === 3 ? Math.min(...(precios as number[])) : 0);
  const extraTotal = disenos.reduce((n, d) => n + extraPorElementos(cuantos(d)), 0);
  const total = base === null ? null : base + extraTotal;
  // Todo se pide por la web, nada por WhatsApp (Santi, 2026-12-24). Sin precio cargado todavía no se puede pedir.
  const porCarrito = base !== null;
  const faltaGrabar = disenos.findIndex((d) => cuantos(d) === 0);
  const nombrePieza = [pieza.nombre, forma?.nombre].filter(Boolean).join(" ");
  const unRenglon = (l: Lado) => pieza.finita || !!pieza.carrito || (!!pieza.lados && l === "atras");
  const nombreLado = (l: Lado) => ladoDe(pieza, l);
  // Lo que el láser no graba en una chapita no se puede escribir.
  const limpiar = (x: string, l: Lado) => {
    const y = unRenglon(l) ? x.replace(/\n/g, " ") : x;
    return pieza.carrito ? y.replace(l === "adelante" ? /[^\p{L}\p{N} .'-]/gu : /[^\p{L}\p{N} .,:;'¿?¡!+-]/gu, "") : y.replace(EMOJIS, "");
  };

  /** La imagen "Así queda" de cada una, con el tamaño y el lugar que eligieron: es lo que se copia al grabar. */
  async function subirGuia(n: number) {
    const d = disenos[n];
    const lienzo = puesta.current?.guia(n, d.caras, fuenteDe(d.letra), [pieza.nombre, pieza.formas?.find((f) => f.id === d.forma)?.nombre, `Letra ${letrasChapita.find((f) => f.id === d.letra)?.nombre}${LADOS.some((l) => d.caras[l].some((e) => e.tipo === "texto" && e.texto.split("\n").some(esTelefono))) ? TEL_MODERNA : ""}`].filter(Boolean).join(" · "));
    const png = lienzo && (await new Promise<Blob | null>((listo) => lienzo.toBlob(listo, "image/png")));
    return png ? subirImagen(png) : undefined;
  }

  /** La fotito del carrito: la pieza en 3D como la armó, sobre su fondo. */
  async function fotito(n = actual) {
    if (!escena.current || !puesta.current) return undefined;
    try {
      const pieza3d = puesta.current.foto(n, !pieza.lados && !disenos[n].caras.adelante.some(lleno));
      const fondo = document.createElement("img");
      fondo.src = pieza.apoyo ? "/inicio/piedra.webp" : "/inicio/pared.webp";
      await fondo.decode();
      const c = document.createElement("canvas");
      [c.width, c.height] = [240, 300];
      const x = c.getContext("2d")!;
      for (const [de, w, h] of [[fondo, fondo.naturalWidth, fondo.naturalHeight], [pieza3d, pieza3d.width, pieza3d.height]] as const) {
        const k = Math.max(c.width / w, c.height / h) * (pieza.carrito ? 1.45 : 1);
        x.drawImage(de, (c.width - w * k) / 2, (c.height - h * k) / 2, w * k, h * k);
      }
      return c.toDataURL("image/jpeg", 0.82);
    } catch {
      return undefined; // Queda la foto de la pieza.
    }
  }

  /** Termo, mates, tabla…: el diseño va escrito en la línea y dibujado en la guía "Así queda". */
  async function comprarPieza() {
    setGuardando(true);
    const llenas = { adelante: caras.adelante.filter(lleno), atras: caras.atras.filter(lleno) };
    const texto = (l: Lado) => llenas[l].map((e) => (e.tipo === "imagen" ? null : e.texto));
    const subidas = [...llenas.adelante, ...llenas.atras].flatMap((e) => (e.tipo === "imagen" ? [e.subida] : []));
    // Con mala señal no se queda esperando: dos intentos de 9 segundos y sigue sin la guía (el texto ya dice qué va).
    const intento = () => Promise.race([subirGuia(actual).catch(() => undefined), new Promise<undefined>((listo) => setTimeout(() => listo(undefined), 9000))]);
    const conGuia = async () => (await intento()) ?? intento();
    const [asiQueda, miniatura, ...originales] = await Promise.all([conGuia(), fotito(), ...subidas]);
    setGuardando(false);
    agregar(idGrabado(pieza), textoGrabadoPieza(pieza, { ...diseno, color: color.id, caras: { adelante: texto("adelante"), atras: texto("atras") } }), {
      guia: asiQueda,
      originales: originales.map((u) => u ?? ""),
      miniatura,
      abrir: !sigue,
    });
    guia.terminar(!!sigue);
    onListo();
  }

  /** Suma la chapita (o las tres) al carrito; si falta grabar alguna, va a esa. */
  async function comprar() {
    const grabados = disenos.map(aGrabado);
    // Un teléfono a medias no sirve de nada en la chapita.
    const incompleto = disenos.findIndex((d) => LADOS.some((l) => d.caras[l].some((e) => e.tipo === "texto" && e.telefono && !!e.texto.trim() && !esTelefono(e.texto))));
    if (incompleto >= 0) {
      setCual(incompleto);
      llevarA(disenos[incompleto].caras.adelante.some((e) => e.tipo === "texto" && e.telefono && !esTelefono(e.texto)) ? "adelante" : "atras", incompleto);
      return setAviso(`${cuantas === 3 ? `Chapita ${incompleto + 1}: ` : ""}${t.telefonoMal}`);
    }
    const mal = grabados.findIndex((g, i) => cuantos(disenos[i]) === 0 || Object.keys(validarGrabado(g)).length > 0);
    if (mal >= 0) {
      setCual(mal);
      llevarA("adelante", mal);
      const error = Object.values(validarGrabado(grabados[mal]))[0];
      return setAviso(cuantas === 3 ? `Chapita ${mal + 1}: ${error}` : (error ?? ""));
    }
    const sinDatos = disenos.findIndex((d) => qrDe(d) && Object.keys(revisarQr(qrDe(d)!).errores).length);
    if (sinDatos >= 0) {
      const { errores } = revisarQr(qrDe(disenos[sinDatos])!);
      setCual(sinDatos);
      irA("atras", sinDatos);
      setErroresQr(errores);
      setAviso(`${cuantas === 3 ? `Chapita ${sinDatos + 1}: ` : ""}${textosQr.faltan}`);
      window.setTimeout(() => armar.current?.querySelector<HTMLInputElement>(`[data-qr="${Object.keys(errores)[0]}"]`)?.focus(), 40);
      return;
    }
    setGuardando(true);
    try {
      // De a uno y recién ahora: sin comprar no se guarda ningún dato.
      for (const [i, d] of disenos.entries()) if (qrDe(d)) grabados[i].atrasQr = await pedirQr(revisarQr(qrDe(d)!).datos);
    } catch (err) {
      setGuardando(false);
      return setAviso(err instanceof Error ? err.message : textosQr.error);
    }
    const subida = (d: Diseno, l: Lado) => d.caras[l].find((e) => e.tipo === "imagen")?.subida;
    const urls = await Promise.all(disenos.map((d) => Promise.all([subida(d, "adelante"), subida(d, "atras")])));
    const fotitos: (string | undefined)[] = [];
    for (const n of disenos.keys()) fotitos.push(await fotito(n)); // de a una: comparten la escena
    setGuardando(false);
    grabados.forEach((g, i) => agregar(chapita.id, textoGrabado(g), { abrir: false, imagen: urls[i][0], imagenAtras: urls[i][1], miniatura: fotitos[i] }));
    guia.terminar(!!sigue);
    abrir();
    onListo();
  }

  const PASOS: Paso[] = [...(tieneBase ? (["base"] as const) : []), "adelante", "atras", "letra"];
  // Antes de que se vea nada, así no aparece un instante la página de atrás.
  useLayoutEffect(() => {
    if (!directo) return;
    if (guia.abrir(true)) window.scrollTo({ top: 0, behavior: "instant" });
    irA(PASOS[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al entrar
  }, []);
  const armarMio = () => {
    if (guia.abrir()) return irA(vacio ? PASOS[0] : paso, vacio ? undefined : actual);
    irA(PASOS[0]);
    armar.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  /** Un paso para atrás; en el primero, vuelve a la chapita anterior o sale. */
  const anterior = () => {
    setAviso("");
    const i = PASOS.indexOf(paso);
    if (i > 0) return irA(PASOS[i - 1]);
    if (actual === 0) return guia.cerrar();
    setCual(actual - 1);
    irA("letra", actual - 1);
  };
  const seguir = () => {
    setAviso("");
    if (paso === "adelante" && vacio) return setAviso(t.guiado.falta);
    if (paso !== "letra") return irA(PASOS[PASOS.indexOf(paso) + 1]);
    if (vacio) return irA("adelante"), setAviso(t.guiado.falta);
    if (faltaGrabar >= 0) return setCual(faltaGrabar), irA("base", faltaGrabar);
    void (pieza.carrito ? comprar() : comprarPieza());
  };
  const textoSeguir =
    paso === "base" ? t.guiado.base
    : paso === "adelante" ? (pieza.lados ? t.guiado.bombilla : t.guiado.adelante)
    : paso === "atras" ? (caras.atras.some(lleno) ? t.guiado.atras : pieza.lados ? t.guiado.bombillaLisa : pieza.carrito ? t.guiado.atrasLisa : t.guiado.atrasVacio)
    : guardando ? (!pieza.carrito || disenos.some(qrDe) ? t.guardando : t.subiendo)
    : faltaGrabar >= 0 && !vacio ? `${t.siguiente} ${faltaGrabar + 1}`
    : cuantas === 3 ? t.agregarTres : sigue ? t.combos.seguir : t.agregar;
  const conTelefono = LADOS.some((l) => caras[l].some((e) => e.tipo === "texto" && (e.telefono || e.texto.split("\n").some(esTelefono))));
  const tituloGuiado = titulo ?? (pieza.carrito ? t.guiado.titulo : pieza.nombre);
  const muestra = ((pieza.carrito ? caras.adelante : LADOS.flatMap((l) => caras[l])).find((e) => e.tipo === "texto" && e.texto.trim() && !e.telefono && !esTelefono(e.texto)) as { texto: string } | undefined)?.texto.trim() ?? pieza.ejemplo.adelante;

  /** Tamaño y lugar de un texto o una imagen. */
  const acomodo = (l: Lado, e: Item) => {
    // En la chapita se acomoda todo solo (Santi, 2026-12-23: "el sistema de las chapitas estaba perfecto").
    const c = !pieza.carrito && cajas[l].find((x) => x.id === e.id);
    // En la pantalla del celu entra uno por vez, y el lugar se cambia arrastrándolo sobre la pieza.
    if (!c || (guiado && caras[l].filter(lleno).length > 1 && elegido !== e.id)) return null;
    // La barra llega justo hasta lo más grande que entra.
    const maximo = Math.max(ESCALA.min + 0.1, Math.min(ESCALA.max, c.maxima));
    const valor = Math.min(maximo, Math.max(ESCALA.min, e.escala === undefined || c.tope ? Math.min(e.escala ?? Infinity, c.escala) : e.escala));
    const boton = "flex h-11 w-11 flex-none items-center justify-center rounded-full border border-tinta/25 text-tinta hover:border-tinta/60 disabled:opacity-30";
    const flechas = [
      { nombre: "Izquierda", giro: "-rotate-90", d: [-0.03, 0] },
      { nombre: "Arriba", giro: "", d: [0, -0.04] },
      { nombre: "Abajo", giro: "rotate-180", d: [0, 0.04] },
      { nombre: "Derecha", giro: "rotate-90", d: [0.03, 0] },
    ];
    return (
      <div data-no-tapar className="mt-2.5 space-y-2.5 px-1">
        <div className="flex items-center gap-3">
          <span className="w-[56px] flex-none text-[14px] text-tinta/75">{t.acomodo.tamano}</span>
          <button type="button" aria-label="Más chico" disabled={valor <= ESCALA.min} onClick={() => agrandar(l, e.id, Math.max(ESCALA.min, valor / 1.1))} className={boton}>
            <span aria-hidden="true" className="text-[14px] leading-none">A</span>
          </button>
          <input type="range" aria-label={t.acomodo.tamano} min={ESCALA.min} max={maximo} step={0.01} value={valor} onChange={(ev) => agrandar(l, e.id, Number(ev.target.value))} className="h-11 min-w-0 flex-1 accent-tinta" />
          <button type="button" aria-label="Más grande" disabled={c.tope || valor >= maximo} onClick={() => agrandar(l, e.id, Math.min(maximo, valor * 1.1))} className={boton}>
            <span aria-hidden="true" className="text-[22px] leading-none">A</span>
          </button>
        </div>
        <div className={`flex items-center gap-2 ${guiado ? "hidden" : ""}`}>
          <span className="w-[56px] flex-none text-[14px] text-tinta/75">{t.acomodo.lugar}</span>
          {flechas.map((f) => (
            <button key={f.nombre} type="button" aria-label={f.nombre} onClick={() => (setElegido(e.id), correr(l, e.id, f.d[0], f.d[1]))} className={boton}>
              <svg aria-hidden="true" viewBox="0 0 14 14" className={`h-4 w-4 fill-none stroke-current stroke-[1.4] ${f.giro}`}>
                <path d="M7 13V1.500M2 6.500l5-5 5 5" />
              </svg>
            </button>
          ))}
        </div>
        {c.tope && <p className="text-[13px] text-tinta/65">{t.acomodo.tope}</p>}
      </div>
    );
  };

  const lado = (l: Lado) => {
    const lista = caras[l];
    if (l === "atras" && pieza.carrito && qr)
      return (
        <>
          <QueVaAtras corto={guiado} conQr onCambio={ponerQr} />
          <FormularioQr
            datos={qr}
            errores={erroresQr}
            onCambio={(datos) => {
              setErroresQr({});
              cambiar("atras", (v) => v.map((e) => (e.qr ? { ...e, qr: datos } : e)));
            }}
          />
        </>
      );
    const tope = topeDe(pieza, l);
    const imagenes = lista.filter((e) => e.tipo === "imagen").length;
    const entraTexto = lista.length < extraGrabado.maximoPorLado && (!pieza.carrito || lista.length - imagenes < 2);
    /** Ya hay un texto y ningún teléfono: lo que sigue es el teléfono. */
    const faltaTelefono = !!pieza.carrito && imagenes < lista.length && !lista.some((e) => e.tipo === "texto" && (e.telefono || esTelefono(e.texto)));
    const entraImagen = lista.length < extraGrabado.maximoPorLado && (!pieza.carrito || imagenes < 1);
    // El que se sume ahora, ¿ya se cobra aparte?
    const proximoPaga = cantidad >= extraGrabado.incluidos;
    return (
      <>
        {l === "atras" && pieza.carrito && hayQr && <QueVaAtras corto={guiado} conQr={false} onCambio={ponerQr} />}
        <p className={`text-[15px] leading-snug text-tinta/75 ${guiado ? "hidden" : ""}`}>{t.vacioLado[pieza.lados && l === "atras" ? "bombilla" : l]}</p>
        <ul ref={campos} className="space-y-3">
          {lista.map((e, i) => (
            <li key={e.id} onFocus={() => setElegido(e.id)} className={lista.length > 1 && !pieza.carrito ? "rounded-2xl border border-tinta/15 p-2.5" : ""}>
              <div className="flex items-center gap-1">
              {e.tipo === "texto" ? (
                <textarea
                  aria-label={`Texto ${i + 1}, ${nombreLado(l).toLowerCase()}`}
                  enterKeyHint={guiado && unRenglon(l) ? "done" : undefined}
                  onKeyDown={(ev) => guiado && unRenglon(l) && ev.key === "Enter" && (ev.preventDefault(), ev.currentTarget.blur())}
                  rows={unRenglon(l) ? 1 : Math.min(3, e.texto.split("\n").length)}
                  maxLength={tope}
                  value={e.texto}
                  inputMode={e.telefono ? "tel" : undefined}
                  placeholder={e.telefono ? t.telefonoPlaceholder : t.textoPlaceholder[l]}
                  onChange={(ev) => {
                    const texto = e.telefono ? limpiar(ev.target.value, l).replace(/[^\d +-]/g, "") : limpiar(ev.target.value, l);
                    cambiar(l, (v) => v.map((x) => (x.id === e.id ? { ...x, tipo: "texto", texto } : x)));
                  }}
                  className="block min-w-0 flex-1 resize-none rounded-xl border border-tinta/25 bg-transparent px-4 py-3 text-base outline-none placeholder:text-tinta/60 focus:border-tinta"
                />
              ) : (
                <span className="flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-tinta/25 p-1.5 text-[15px]">
                  <span className="flex h-12 w-12 flex-none items-center justify-center rounded-lg bg-tinta p-1">
                    {/* eslint-disable-next-line @next/next/no-img-element -- es la imagen del cliente, local */}
                    <img src={e.miniatura} alt="" className="max-h-full max-w-full" />
                  </span>
                  {t.tuImagen}
                </span>
              )}
              {pieza.carrito && lista.length > 1 && (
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
              </div>
              {lleno(e) && acomodo(l, e)}
            </li>
          ))}
        </ul>
        {!pieza.carrito && lista.some(lleno) && (
          <p className="text-[14px] leading-snug text-tinta/70">
            {t.acomodo.ayuda}
            {lista.some((e) => e.x !== undefined || e.escala !== undefined) && (
              <button type="button" onClick={() => acomodarSolo(l)} className="block min-h-[36px] text-marron underline underline-offset-4">
                {t.acomodo.solo}
              </button>
            )}
          </p>
        )}
        {!pieza.carrito && encimados(cajas[l]) && <p className="text-[14px] leading-snug text-marron">{t.acomodo.encimados}</p>}
        {(entraTexto || entraImagen) && (
          <div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={!entraTexto} onClick={() => sumarTexto(l, faltaTelefono)} className="btn-borde min-h-[48px] px-3 text-[13px] disabled:pointer-events-none disabled:opacity-35">
                {faltaTelefono || (pieza.carrito && !entraTexto) ? t.sumarTelefono : t.sumarTexto}
              </button>
              <label className={`btn-borde min-h-[48px] min-w-0 cursor-pointer px-3 text-center text-[13px] ${foto === "cargando" ? "pointer-events-none opacity-60" : !entraImagen ? "pointer-events-none opacity-35" : ""}`}>
                {t.sumarImagen}
                <input type="file" accept="image/*" disabled={!entraImagen} className="sr-only" onChange={(e) => (e.target.files?.[0] && setEncuadrando({ lado: l, archivo: e.target.files[0] }), setFoto(""), (e.target.value = ""))} />
              </label>
            </div>
            <p aria-live="polite" className="mt-2.5 text-[14px] leading-snug text-tinta/70">
              {foto === "cargando" ? t.fotoCargando : proximoPaga ? `Cada elemento de más suma ${formatearPrecio(extraGrabado.precio)}.` : `Incluye ${extraGrabado.incluidos} elementos entre los dos lados. Desde el tercero, ${formatearPrecio(extraGrabado.precio)} más cada uno.`}
            </p>
          </div>
        )}
        {foto === "" && lista.some((e) => e.tipo === "imagen") && <p className="rounded-xl bg-lino px-4 py-3 text-[14px] leading-snug text-tinta/80">{t.avisoFoto}</p>}
        {foto === "tuImagen" && <p role="status" className="text-[14px] leading-snug text-marron">{t.fotoTuImagen}</p>}
        {foto === "error" && <p role="alert" className="text-[14px] text-marron">{t.fotoError}</p>}
      </>
    );
  };

  return (
    <section ref={seccion} aria-label={`Personalizar: ${pieza.nombre}`} className={`${guia.usado ? "" : "animate-entrada"} pb-16 md:px-8 md:pb-24 max-md:pb-2`}>
      {encuadrando && (
        <EncuadrarCara
          archivo={encuadrando.archivo}
          onListo={(encuadre) => elegirFoto(encuadrando.lado, encuadrando.archivo, encuadre)}
          onCerrar={() => setEncuadrando(null)}
          onError={() => (setEncuadrando(null), setFoto("error"))}
        />
      )}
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
            {pieza.carrito && clientes.pedidos[chapita.id] && <span className="text-[13px] text-marron">{clientes.pedidos[chapita.id]}</span>}
          </div>
        </div>
        {/* Primero cómo se arma, con esta pieza; después, el personalizador (Santi, 2026-12-23). */}
        {!directo && <DemoGrabado className="md:px-0" pieza={pieza} onArmar={armarMio} />}
        <div
          ref={armar}
          id="armar"
          tabIndex={-1}
          {...(guiado ? { role: "dialog", "aria-modal": true, "aria-label": tituloGuiado } : {})}
          className={
            guiado
              ? "fixed inset-x-0 top-[var(--corre,0px)] z-[45] flex h-[var(--alto,100dvh)] animate-fundido flex-col overflow-hidden overscroll-none bg-crema shadow-[0_0_0_100vmax_rgb(var(--crema))] outline-none"
              : "grid grid-cols-[minmax(0,1fr)] outline-none max-md:hidden md:scroll-mt-28 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] md:gap-12"
          }
        >
          {guiado && !guia.teclado && (
            <div className="flex h-[52px] flex-none items-center justify-between px-1.5">
              <button type="button" aria-label={t.guiado.anterior} onClick={anterior} disabled={guardando} className="flex h-11 w-11 items-center justify-center">
                <svg aria-hidden="true" viewBox="0 0 8 14" className="h-4 w-2.5 fill-none stroke-current stroke-[1.4]">
                  <path d="M7 1 1 7l6 6" />
                </svg>
              </button>
              {cuantas === 3 ? (
                <div role="tablist" aria-label="Cuál estás armando" className="flex">
                  {disenos.map((d, n) => (
                    <button key={n} type="button" role="tab" aria-selected={actual === n} aria-label={`Chapita ${n + 1}${cuantos(d) ? ", lista" : ""}`} onClick={() => (setCual(n), setAviso(""), irA("base", n))} className="flex h-11 w-12 items-center justify-center">
                      <span className={`relative flex h-8 w-8 items-center justify-center rounded-full border text-[15px] leading-none transition-colors ${actual === n ? "border-tinta bg-tinta text-crema" : "border-tinta/30 text-tinta/75"}`}>
                        {n + 1}
                        {cuantos(d) > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-crema bg-marron" />}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="min-w-0 truncate text-[17px]">{tituloGuiado}</p>
              )}
              <button type="button" aria-label={t.guiado.cerrar} onClick={guia.cerrar} disabled={guardando} className="flex h-11 w-11 items-center justify-center">
                <svg aria-hidden="true" viewBox="0 0 14 14" className="h-4 w-4 stroke-current stroke-[1.2]">
                  <path d="m1.500 1.500 11 11m0-11-11 11" />
                </svg>
              </button>
            </div>
          )}
          {/* En el celu la pieza queda a la vista mientras se escribe. */}
          <div data-fija="" className={`${guiado ? "relative min-h-0 flex-1" : "sticky top-0 z-10 h-[44svh] min-h-[300px]"} overflow-hidden bg-cover ${pieza.apoyo ? "bg-[url(/inicio/piedra.webp)] bg-center" : "bg-[url(/inicio/pared.webp)] bg-bottom"} md:top-20 md:h-[min(620px,calc(100svh-6rem))] md:min-h-[280px] md:rounded-[1.4rem]`}>
            {/* Mientras carga, o si el celu no puede con el 3D, se ve la foto. Detrás queda el mismo fondo, vacío. */}
            <Image src={pieza.foto} alt="" fill priority sizes="(min-width: 768px) 640px, 100vw" className={`pointer-events-none object-cover transition-opacity duration-300 ${version && estado === "3d" ? "opacity-0" : "opacity-100"}`} />
            <div ref={caja} role="img" aria-label={`Vista en 3D: ${nombrePieza} ${color.nombre}`} className={`relative h-full w-full transition-opacity duration-500 ${version && estado === "3d" ? "opacity-100 delay-200" : "opacity-0"}`} />
            {estado === "sin3d" && <p className="absolute inset-x-3 top-3 rounded-2xl bg-crema/90 px-4 py-2.5 text-center text-[14px] leading-snug text-tinta/80">Tu navegador no puede mostrar la pieza en 3D, pero podés armar el pedido igual.</p>}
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
            <div className={`absolute bottom-3 left-1/2 flex ${guiado ? "hidden" : ""} -translate-x-1/2 rounded-full bg-crema/90 p-1 shadow-sm`}>
              {LADOS.map((l) => (
                <button key={l} type="button" onClick={() => irA(l)} className={`min-h-[40px] rounded-full px-5 text-[14px] transition-colors ${paso === l ? "bg-tinta text-crema" : "text-tinta/80"}`}>
                  {nombreLado(l)}
                </button>
              ))}
            </div>
          </div>

          <div data-no-tapar="" className={`flex flex-col px-4 ${guiado ? (guia.teclado ? "max-h-[62%] flex-none" : "h-[min(23rem,66%)] flex-none") : "pt-4 md:px-0 md:pt-0"}`}>
            {pieza.carrito && ofertaChapita.tresPorDos.activa && pieza.precio !== null && (!guiado || (paso === "base" && actual === 0)) && (
              <div className={guiado ? "order-1 flex-none pt-3" : "mb-3"}>
                <div role="radiogroup" aria-label="Cuántas" className="grid grid-cols-2 gap-2.5">
                  {([1, 3] as const).map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={cuantas === n} onClick={() => (onCuantas(n), setCual(0), setAviso(""))} className={`rounded-2xl border px-4 ${guiado ? "py-2" : "py-3"} text-left transition-colors ${cuantas === n ? "border-tinta bg-lino" : "border-tinta/15 hover:border-tinta/45"}`}>
                      <span className="block text-[15px] leading-tight">{n === 1 ? t.cuantas.una : t.cuantas.tres}</span>
                      <span className="mt-1 block text-[18px]">
                        {formatearPrecio(n === cuantas && base !== null ? base : pieza.precio! * (n === 1 ? 1 : 2))}
                        {n === 3 && <s className="ml-2 inline-block text-[14px] text-tinta/70 max-[359px]:ml-0">{formatearPrecio(n === cuantas && base !== null ? (precios as number[]).reduce((a, b) => a + b, 0) : pieza.precio! * 3)}</s>}
                      </span>
                      {n === 3 && !guiado && <span className="mt-0.5 block text-[13px] leading-tight text-marron">{t.cuantas.tresDetalle}</span>}
                    </button>
                  ))}
                </div>
                {cuantas === 3 && !guiado && (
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
            <div ref={pasos} className="scroll-mt-[max(44svh,300px)] md:scroll-mt-28" />
            {!guia.teclado && <Pestanas
              label="Pasos"
              valor={paso}
              onCambio={(p) => irA(p)}
              opciones={[
                ...(tieneBase ? [{ id: "base" as const, texto: pieza.formas ? t.pasos.forma : t.pasos.color }] : []),
                { id: "adelante", texto: nombreLado("adelante"), hecho: caras.adelante.some(lleno) },
                { id: "atras", texto: nombreLado("atras"), hecho: caras.atras.some(lleno) },
                { id: "letra", texto: t.pasos.letra },
              ]}
            />}
            <div data-desliza="" className={guiado ? "order-2 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain py-3" : "min-h-[19rem] space-y-6 py-6"}>
              {paso === "base" && pieza.formas && (
                <div role="radiogroup" aria-label="Forma" className={`grid ${guiado ? "gap-1.5" : "gap-2.5"} ${guiado ? (pieza.formas.length === 5 ? "grid-cols-5" : pieza.formas.length === 4 ? "grid-cols-4" : "grid-cols-3") : pieza.formas.length === 4 ? "grid-cols-2" : "grid-cols-3"}`}>
                  {pieza.formas.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      role="radio"
                      aria-checked={diseno.forma === f.id}
                      onClick={() => cambiarDiseno({ forma: f.id })}
                      className={`flex flex-col items-center rounded-2xl border px-1 ${guiado ? "pb-2 pt-2" : "pb-3 pt-4"} transition-colors ${diseno.forma === f.id ? "border-tinta bg-lino" : "border-tinta/15 hover:border-tinta/45"}`}
                    >
                      <span className={`relative block w-full ${guiado ? "h-12" : "h-24 md:h-28"}`}>
                        <Image src={f.foto} alt="" fill sizes="140px" className="object-contain object-bottom" style={{ transform: `scale(${f.escala})`, transformOrigin: "50% 100%" }} />
                      </span>
                      <span className={guiado ? "mt-1.5 text-[13px] leading-tight" : "mt-3 text-[15px] leading-tight"}>{f.nombre}</span>
                      {f.medida && !guiado && <span className="mt-0.5 text-[13px] text-tinta/65">{f.medida}</span>}
                      {!pieza.carrito && f.precio != null && <span className="mt-1 text-[14px] text-tinta/70">{formatearPrecio(f.precio)}</span>}
                    </button>
                  ))}
                </div>
              )}
              {paso === "base" && colores.length > 1 && (
                <div role="radiogroup" aria-label="Color" className={`grid ${guiado ? "grid-cols-5 gap-1.5" : "grid-cols-3 gap-2.5"}`}>
                  {colores.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      role="radio"
                      aria-checked={color.id === c.id}
                      onClick={() => cambiarDiseno({ color: c.id })}
                      className={`flex flex-col items-center rounded-2xl border px-1 ${guiado ? "gap-1.5 py-2.5 text-center text-[13px] leading-tight" : "gap-3 pb-3 pt-4 text-[15px]"} transition-colors ${color.id === c.id ? "border-tinta bg-lino" : "border-tinta/15 hover:border-tinta/45"}`}
                    >
                      <span aria-hidden="true" className={`${guiado ? "h-10 w-10" : "h-14 w-14"} rounded-full border border-tinta/15`} style={{ background: c.metal ? `linear-gradient(135deg, ${c.hex}, color-mix(in srgb, ${c.hex} 60%, white) 45%, ${c.hex} 70%)` : c.hex }} />
                      {c.nombre}
                    </button>
                  ))}
                </div>
              )}

              {(paso === "adelante" || paso === "atras") && lado(paso)}

              {paso === "letra" && (
                <>
                  <div role="radiogroup" aria-label="Letra" className={`grid gap-2 ${guiado ? "grid-cols-3" : "grid-cols-2"}`}>
                    {letrasChapita.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        role="radio"
                        aria-checked={letra === f.id}
                        onClick={() => cambiarDiseno({ letra: f.id })}
                        className={`${guiado ? "min-h-[46px] px-1.5" : "min-h-[52px] px-3"} truncate rounded-xl border text-[19px] transition-colors ${letra === f.id ? "border-tinta" : "border-tinta/20 hover:border-tinta/50"}`}
                        style={{ fontFamily: familia(f.id).familia, fontWeight: familia(f.id).peso }}
                      >
                        {muestra.split("\n")[0].slice(0, 12)}
                      </button>
                    ))}
                  </div>
                  {conTelefono && <p className="text-[14px] leading-snug text-tinta/75">{t.telefonoLetra}</p>}
                  {guiado && <p className="text-[13px] leading-snug text-tinta/65">{t.aviso}</p>}
                </>
              )}
            </div>

            {guiado && !guia.teclado && (
              <div className="order-3 flex-none border-t border-tinta/15 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
                {aviso && <p role="alert" className="mb-2 text-[14px] leading-snug text-marron">{aviso}</p>}
                <div className="flex items-center gap-4">
                  {total !== null && (
                    <p className="flex-none text-[18px] leading-tight">
                      {formatearPrecio(total)}
                      {extraTotal > 0 && <span className="block text-[12px] text-tinta/70">{t.guiado.extra} {formatearPrecio(extraTotal)}</span>}
                    </p>
                  )}
                  <button type="button" onClick={seguir} disabled={guardando || foto === "cargando" || (paso === "letra" && !vacio && faltaGrabar < 0 && !porCarrito)} className="btn-primario min-h-[50px] min-w-0 flex-1 px-3 py-3 text-[13px]">
                    {paso === "letra" && !vacio && faltaGrabar < 0 && !porCarrito ? t.sinPrecio : textoSeguir}
                  </button>
                </div>
              </div>
            )}
            <div data-no-tapar="" className={`mt-auto border-t border-tinta/15 pt-5 ${guiado ? "hidden" : ""}`}>
              <p className="flex justify-between gap-4 text-[16px]">
                <span>{cuantas === 3 ? t.cuantas.tres : colores.length > 1 ? `${nombrePieza} · ${color.nombre}` : nombrePieza}</span>
                {total !== null && <span className="whitespace-nowrap">{formatearPrecio(total)}</span>}
              </p>
              {separado !== null && base !== null && (
                <p className="mt-1 flex justify-between gap-4 text-[14px] text-tinta/70">
                  <span>{t.porSeparado}</span>
                  <s className="whitespace-nowrap">{formatearPrecio(separado)}</s>
                </p>
              )}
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
                <button type="button" onClick={() => llevarA("adelante")} className="btn-primario mt-4 w-full py-4 text-sm">
                  {cuantas === 3 ? `Grabar la chapita ${actual + 1}` : "Armar mi grabado"}
                </button>
              ) : faltaGrabar >= 0 ? (
                <button type="button" onClick={() => (setCual(faltaGrabar), llevarA("base", faltaGrabar))} data-no-tapar className="btn-primario mt-4 w-full py-4 text-sm">
                  {t.siguiente} {faltaGrabar + 1}
                </button>
              ) : porCarrito ? (
                <button type="button" onClick={pieza.carrito ? comprar : comprarPieza} disabled={guardando} data-no-tapar className="btn-primario mt-4 w-full py-4 text-sm">
                  {guardando ? (pieza.carrito && !disenos.some(qrDe) ? t.subiendo : t.guardando) : cuantas === 3 ? t.agregarTres : sigue ? t.combos.seguir : t.agregar}
                </button>
              ) : (
                <button type="button" disabled className="btn-primario mt-4 w-full py-4 text-sm">
                  {t.sinPrecio}
                </button>
              )}
              <CuandoLlega className="mt-3" />
              <p className="mt-3 text-[13px] leading-snug text-tinta/65">{t.aviso}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
