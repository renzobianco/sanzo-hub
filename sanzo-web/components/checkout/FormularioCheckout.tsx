"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { PROVINCIAS, idRetiroVigente, provinciaPorCP, puntoRetiro, retiro } from "@/data/envios";
import { CambiarGrabado } from "@/components/carrito/CambiarGrabado";
import { LineaManada } from "@/components/carrito/LineaManada";
import { MiniaturaLinea } from "@/components/carrito/MiniaturaLinea";
import { PrecioLinea } from "@/components/carrito/PrecioLinea";
import { textoDeError } from "@/lib/errores";
import { detalleEnvio, formatearPrecio, textoEnvio } from "@/lib/formato";
import { consultarEstadoPago } from "@/lib/estadoPago";
import { CLAVE_DATOS_CHECKOUT, CLAVE_ULTIMO_PEDIDO, DIAS_PEDIDO_PENDIENTE, type PedidoEntrada, type PedidoRespuesta } from "@/lib/pedido";
import { algoPersonalizado, esPersonalizable, sinImagen, textoPersonalizacion } from "@/lib/personalizacion";
import { Personalizar } from "../personalizar/Personalizar";
import { PagoTarjeta } from "./PagoTarjeta";
import { ElegirSucursal } from "./ElegirSucursal";
import { DireccionRapida, type DatosDireccion } from "./DireccionRapida";
import { datosVacios, validarCheckout, type DatosCheckout } from "@/lib/validacion";
import { faltaImagen } from "@/lib/grabado";
import { chapitaConFoto, esChapita } from "@/lib/chapita";
import { useCarrito } from "../carrito/CarritoProvider";
import { FaltaTercera, faltaTerceraChapita } from "../carrito/FaltaTercera";
import { aplicarCupon, normalizarCupon, reglaCupon } from "@/lib/cupon";
import { opcionParaVer, textoOpcion } from "@/lib/combos";
import { ahorroChapitas, ahorroTotal, precioDeLinea, zonaDeUbicacion } from "@/lib/carrito";
import { trackMeta } from "@/lib/meta/cliente";
import { datosDeContenidos, datosDeLineas } from "@/lib/meta/datos";
import { comoNosConociste, efectivo, ofertaChapita, transferencia } from "@/data/products";
import { descuentoTransferencia, totalTransferencia, transferenciaLista, type MedioPago } from "@/lib/transferencia";

type Campo = keyof DatosCheckout;

/** Datos que el cliente ya cargó en una compra anterior (o antes de irse a pagar). Las notas y cómo nos conoció no se guardan. */
function datosGuardados(): Partial<DatosCheckout> {
  try {
    const raw = window.localStorage.getItem(CLAVE_DATOS_CHECKOUT);
    const g = raw ? JSON.parse(raw) : null;
    if (!g || typeof g !== "object") return {};
    const out: Partial<DatosCheckout> = {};
    for (const k of Object.keys(datosVacios) as Campo[]) {
      if (k !== "notas" && k !== "comoNosConociste" && typeof g[k] === "string") (out as Record<string, string>)[k] = g[k];
    }
    if (out.entrega !== "domicilio" && out.entrega !== "sucursal" && out.entrega !== "retiro") delete out.entrega;
    if (out.entrega === "retiro" && !retiro.activo) delete out.entrega;
    return out;
  } catch {
    return {};
  }
}

/** Pedido que se mandó a Mercado Pago y todavía no volvió aprobado (para ofrecer "Terminar de pagar"). */
function pedidoSinPagar(): { numero: string; pago: string } | null {
  try {
    const g = JSON.parse(window.localStorage.getItem(CLAVE_ULTIMO_PEDIDO) || "null");
    if (!g || g.pagado || typeof g.pago !== "string" || !g.pago.startsWith("https://") || typeof g.fecha !== "number") return null;
    if (Date.now() - g.fecha > DIAS_PEDIDO_PENDIENTE * 864e5) return null;
    return { numero: String(g.numero || ""), pago: g.pago };
  } catch {
    return null;
  }
}

// Orden para enfocar el primer campo con error.
const ORDEN: Campo[] = [
  "nombre",
  "dni",
  "email",
  "celular",
  "calle",
  "altura",
  "puntoRetiro",
  "provincia",
  "localidad",
  "codigoPostal",
  "sucursalNombre",
];

/** Pedido ya creado que se está pagando con la tarjeta dentro de la web. */
interface PedidoTarjeta {
  numero: string;
  total: number;
  linkMP?: string;
}

/**
 * `pagoOnline`: hay credenciales de Mercado Pago cargadas → se paga en el momento.
 * `clavePublica`: Public Key de MP → además del botón de Mercado Pago, se puede pagar con tarjeta acá mismo.
 */
export function FormularioCheckout({ pagoOnline, clavePublica }: { pagoOnline: boolean; clavePublica: string }) {
  const router = useRouter();
  const { totales, listo, ubicacion, setUbicacion, vaciar, personalizar } = useCarrito();
  const [d, setD] = useState<DatosCheckout>(datosVacios);
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({});
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [sinPagar, setSinPagar] = useState<{ numero: string; pago: string } | null>(null);
  const [enTarjeta, setEnTarjeta] = useState<PedidoTarjeta | null>(null);
  const [metodo, setMetodo] = useState<"mp" | "tarjeta">("mp");
  // Medio de pago elegido en "Elegí tu medio de pago" (transferencia con descuento o Mercado Pago).
  const [medio, setMedio] = useState<MedioPago>("mp");
  // Código de descuento por foto/reseña (GRACIAS-…): se revisa con /api/cupon y el servidor lo vuelve a validar.
  const [cupon, setCupon] = useState<string | null>(null);
  const [textoCupon, setTextoCupon] = useState("");
  const [estadoCupon, setEstadoCupon] = useState<{ cargando?: boolean; error?: string }>({});
  async function probarCupon() {
    const c = normalizarCupon(textoCupon);
    if (!c) return setEstadoCupon({ error: "Ese código no existe. Revisá cómo lo escribiste." });
    setEstadoCupon({ cargando: true });
    try {
      const r = await fetch(`/api/cupon?codigo=${encodeURIComponent(c)}`);
      const x: { ok: boolean; codigo?: string; error?: string } = await r.json();
      if (x.ok && x.codigo) {
        setCupon(x.codigo);
        setEstadoCupon({});
      } else setEstadoCupon({ error: x.error || "Ese código no sirve." });
    } catch {
      setEstadoCupon({ error: "No pudimos revisar el código. Probá de nuevo." });
    }
  }
  const inicializado = useRef(false);
  // "Usar mi ubicación": dónde está el celu (para el mapa de sucursales) y cómo va la búsqueda.
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [ubicando, setUbicando] = useState<"" | "buscando" | "listo" | "error">("");
  const [origenPunto, setOrigenPunto] = useState<"gps" | "casa">("gps");
  // Los campos de la dirección se ven solo si los pide, si falta algo o si hay un error.
  const [editarDireccion, setEditarDireccion] = useState(false);

  // Completar con lo que ya cargó antes (queda guardado en su navegador) y con lo que eligió en el
  // carrito (provincia, código postal, domicilio o sucursal), que manda porque define el envío.
  useEffect(() => {
    if (!listo || inicializado.current) return;
    inicializado.current = true;
    // "Terminar de pagar" se ofrece solo si el Hub confirma que el pago no entró (si no, podría pagar dos veces).
    const pendiente = pedidoSinPagar();
    if (pendiente)
      consultarEstadoPago(pendiente.numero).then((r) => {
        if (r === "sin_pago" || r === "rechazado") setSinPagar(pendiente);
      });
    const g = datosGuardados();
    // El cotizador del carrito permite cargar solo el CP (deja `provincia` vacía a propósito: alcanza
    // para cotizar). Si pasa eso, la completamos acá por el CP: si no, "Retiro en sucursal" se queda sin
    // poder mostrar el mapa de sucursales (pide provincia) aunque el envío ya esté cotizado.
    if (ubicacion.provincia) {
      setD({ ...datosVacios, ...g, provincia: ubicacion.provincia, codigoPostal: ubicacion.cp, entrega: ubicacion.entrega, puntoRetiro: ubicacion.entrega === "retiro" ? puntoRetiro(ubicacion.puntoRetiro ?? g.puntoRetiro).id : (idRetiroVigente(ubicacion.puntoRetiro ?? g.puntoRetiro) ?? "") });
    } else {
      const provinciaPorCp = (g.provincia || provinciaPorCP(g.codigoPostal || ubicacion.cp) || "") as string;
      const next = { ...datosVacios, ...g, provincia: provinciaPorCp, codigoPostal: g.codigoPostal || ubicacion.cp, puntoRetiro: g.entrega === "retiro" ? puntoRetiro(g.puntoRetiro).id : (idRetiroVigente(g.puntoRetiro) ?? "") };
      setD(next);
      if (next.provincia) setUbicacion({ provincia: next.provincia, cp: next.codigoPostal, entrega: next.entrega, puntoRetiro: next.puntoRetiro || undefined });
    }
  }, [listo, ubicacion, setUbicacion]);

  // Guardar lo que va cargando, así si vuelve (por ejemplo desde Mercado Pago) no lo escribe de nuevo.
  useEffect(() => {
    if (!inicializado.current) return;
    try {
      const { notas: _notas, comoNosConociste: _origen, ...resto } = d;
      window.localStorage.setItem(CLAVE_DATOS_CHECKOUT, JSON.stringify(resto));
    } catch {
      // sin almacenamiento
    }
  }, [d]);

  // InitiateCheckout (Meta): una vez al entrar con carrito. Valor = productos con promos, sin envío.
  const inicioAvisado = useRef(false);
  useEffect(() => {
    if (!listo || inicioAvisado.current || totales.lineas.length === 0) return;
    inicioAvisado.current = true;
    trackMeta("InitiateCheckout", datosDeLineas(totales.lineas, totales.subtotal - totales.ahorro));
  }, [listo, totales]);

  const errores = useMemo(() => validarCheckout(d), [d]);
  const mostrar = (c: Campo) => (intentado || tocados[c] ? errores[c] : undefined);
  const direccionCompleta = [d.calle, d.altura, d.localidad, d.provincia, d.codigoPostal].every((v) => v.trim());
  const camposAbiertos =
    editarDireccion || (!direccionCompleta && !!(d.calle || d.altura || d.localidad).trim()) || (intentado && (["calle", "altura", "provincia", "localidad", "codigoPostal"] as Campo[]).some((c) => errores[c]));
  const resumenDireccion = direccionCompleta
    ? `${d.calle} ${d.altura}${d.entrega === "domicilio" && d.pisoDepto ? `, ${d.pisoDepto}` : ""} · ${d.localidad === "CABA" || !d.localidad ? "" : `${d.localidad}, `}${d.provincia === "Ciudad Autónoma de Buenos Aires" ? "CABA" : d.provincia} · CP ${d.codigoPostal.toUpperCase()}`
    : "";

  function set<C extends Campo>(c: C, v: DatosCheckout[C]) {
    const next = { ...d, [c]: v };
    // Otra provincia: la sucursal elegida ya no corresponde.
    if (c === "provincia" && v !== d.provincia) {
      next.sucursalNombre = "";
      next.sucursalDireccion = "";
    }
    // Completó el CP sin elegir provincia, o eligió "Retiro en sucursal" con el CP ya puesto así (puede
    // pasar si quedó vacía desde el cotizador del carrito): la completamos sola, si no "Retiro en
    // sucursal" no puede mostrar el mapa aunque ya tengamos el CP.
    if ((c === "codigoPostal" || c === "entrega") && !next.provincia && next.codigoPostal) {
      const prov = provinciaPorCP(next.codigoPostal);
      if (prov) next.provincia = prov;
    }
    setD(next);
    // Retira en persona: arranca con el primer punto elegido (se puede cambiar).
    if (c === "entrega" && v === "retiro" && !idRetiroVigente(next.puntoRetiro)) next.puntoRetiro = retiro.puntos[0].id;
    if (c === "provincia" || c === "codigoPostal" || c === "entrega" || c === "puntoRetiro") {
      setUbicacion({ provincia: next.provincia, cp: next.codigoPostal, entrega: next.entrega, puntoRetiro: next.puntoRetiro });
    }
  }

  // Efectivo solo se cobra retirando en persona: al elegirlo, la entrega pasa a retiro; si después elige
  // envío por Correo, vuelve a Mercado Pago.
  function elegirMedio(m: MedioPago) {
    setMedio(m);
    if (m === "efectivo" && d.entrega !== "retiro") set("entrega", "retiro");
  }

  /** Completa la dirección con lo que encontró (buscador o ubicación). Si falta algo, abre los campos. */
  function completarDireccion(a: Partial<DatosDireccion>, origen: "gps" | "casa" = "casa") {
    if (typeof a.lat === "number" && typeof a.lng === "number") {
      setGps({ lat: a.lat, lng: a.lng });
      setOrigenPunto(origen);
    }
    setD((x) => {
      const next = {
        ...x,
        calle: a.calle || x.calle,
        altura: a.altura || x.altura,
        localidad: a.localidad || x.localidad,
        codigoPostal: a.cp || x.codigoPostal,
        provincia: a.provincia || x.provincia,
      };
      if (next.provincia !== x.provincia) {
        next.sucursalNombre = "";
        next.sucursalDireccion = "";
      }
      setUbicacion({ provincia: next.provincia, cp: next.codigoPostal, entrega: next.entrega, puntoRetiro: next.puntoRetiro });
      if (![next.calle, next.altura, next.localidad, next.provincia, next.codigoPostal].every((v) => v.trim())) setEditarDireccion(true);
      return next;
    });
  }

  function usarUbicacion() {
    if (!navigator.geolocation) return setUbicando("error");
    setUbicando("buscando");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const punto = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        let datos: Partial<DatosDireccion> = {};
        try {
          const j = await fetch(`/api/ubicar?lat=${punto.lat}&lng=${punto.lng}`).then((r) => r.json());
          if (j.ok) datos = j;
        } catch {
          // queda solo el punto para el mapa
        }
        completarDireccion({ ...datos, ...punto }, "gps");
        setUbicando("listo");
      },
      () => setUbicando("error"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  const tocar = (c: Campo) => () => setTocados((t) => ({ ...t, [c]: true }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIntentado(true);
    setErrorEnvio("");
    const primero = ORDEN.find((c) => errores[c]);
    if (primero) {
      if (["calle", "altura", "provincia", "localidad", "codigoPostal"].includes(primero)) setEditarDireccion(true);
      setTimeout(() => document.getElementById(`f-${primero}`)?.focus(), 0);
      return;
    }
    if (totales.lineas.length === 0) return;
    // 3x2: no se paga con 2 chapitas, falta grabar la tercera (gratis).
    if (faltaTerceraChapita(totales.lineas)) {
      document.getElementById("falta-tercera")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const envioCobrable = totales.envio.tipo === "gratis" || totales.envio.tipo === "precio" || totales.envio.tipo === "retiro";
    const conTransferencia = medio === "transferencia" && transferenciaLista() && envioCobrable;
    const conEfectivo = !conTransferencia && medio === "efectivo" && efectivo.activo && d.entrega === "retiro" && !algoPersonalizado(totales.lineas);
    const conTarjeta = !conTransferencia && !conEfectivo && (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "tarjeta";
    setMetodo(conTarjeta ? "tarjeta" : "mp");

    setEnviando(true);
    const payload: PedidoEntrada = {
      cliente: d,
      lineas: totales.lineas.map((l) => ({
        productoId: l.productoId,
        opcion: l.opcion,
        personalizacion: sinImagen(l.personalizacion),
        imagen: l.imagen,
        imagenAtras: l.imagenAtras,
        guia: l.guia,
        originales: l.originales,
        cantidad: l.cantidad,
      })),
      medioPago: conTransferencia ? "transferencia" : conEfectivo ? "efectivo" : "mp",
      cupon: cupon ?? undefined,
      empresa,
    };
    try {
      const res = await fetch("/api/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: PedidoRespuesta = await res.json();
      if (!res.ok || !data.ok || !data.numero) throw new Error(data.error || "Error");

      try {
        // fotoPerro: en /gracias le pedimos la foto por WhatsApp (solo si no la pudo subir).
        const fotoPerro = totales.lineas.some((l) => chapitaConFoto(l.producto, l.opcion) && !l.imagen);
        // retiro: en /gracias le armamos el WhatsApp para coordinar el día.
        const retiraEn = d.entrega === "retiro" ? puntoRetiro(d.puntoRetiro).direccion : undefined;
        // meta: lo que calculó el servidor, para el Purchase del Pixel en /gracias (mismo event_id que el del servidor).
        // transferencia: en /gracias le mostramos los datos de la cuenta y el monto a transferir.
        window.localStorage.setItem(CLAVE_ULTIMO_PEDIDO, JSON.stringify({ numero: data.numero, nombre: d.nombre, pago: data.redirigirA, fotoPerro, faltaImagen: totales.lineas.some(faltaImagen), retiraEn, transferencia: data.transferencia, meta: data.meta, fecha: Date.now() }));
      } catch {
        // sin almacenamiento: /gracias igual recibe el número por la URL
      }
      if (data.transferencia) {
        // Transferencia: el pedido ya quedó; en /gracias van los datos para transferir.
        if (data.meta) trackMeta("AddPaymentInfo", datosDeContenidos(data.meta.contents, data.meta.value, data.meta.personalizado));
        vaciar();
        router.push(`/gracias?pedido=${encodeURIComponent(data.numero)}&estado=transferencia`);
        return;
      }
      if (conEfectivo) {
        // Efectivo al retirar: el pedido ya quedó, sin pago online; en /gracias se coordina el retiro.
        vaciar();
        router.push(`/gracias?pedido=${encodeURIComponent(data.numero)}&estado=efectivo`);
        return;
      }
      if (conTarjeta && data.pagoOnline && data.total) {
        // Tarjeta acá mismo: el carrito se vacía recién cuando el pago pasa.
        if (data.meta) trackMeta("AddPaymentInfo", datosDeContenidos(data.meta.contents, data.meta.value, data.meta.personalizado));
        setEnTarjeta({ numero: data.numero, total: data.total, linkMP: data.redirigirA });
        setEnviando(false);
        window.scrollTo({ top: 0 });
        return;
      }
      if (data.redirigirA) {
        // El carrito NO se vacía acá: si se va de Mercado Pago sin pagar y vuelve, lo encuentra igual
        // (con todo lo que personalizó). Se vacía en /gracias cuando el pago vuelve aprobado.
        // AddPaymentInfo (Meta): el pedido quedó y se va a pagar a Mercado Pago.
        if (data.meta) trackMeta("AddPaymentInfo", datosDeContenidos(data.meta.contents, data.meta.value, data.meta.personalizado));
        window.location.href = data.redirigirA;
      } else {
        vaciar();
        router.push(`/gracias?pedido=${encodeURIComponent(data.numero)}&estado=recibido`);
      }
    } catch (err) {
      setErrorEnvio(textoDeError(err, "No pudimos registrar el pedido. Probá de nuevo en un rato.", "No pudimos enviar el pedido. Fijate si tenés internet y probá de nuevo."));
      setEnviando(false);
    }
  }

  if (!listo) {
    return <div className="min-h-[60vh]" aria-busy="true" />;
  }

  if (enTarjeta) {
    return (
      <PagoTarjeta
        clavePublica={clavePublica}
        numero={enTarjeta.numero}
        total={enTarjeta.total}
        email={d.email.trim()}
        linkMP={enTarjeta.linkMP}
        onResultado={(estado) => {
          vaciar();
          router.push(`/gracias?pedido=${encodeURIComponent(enTarjeta.numero)}&estado=${estado}`);
        }}
        // Si cambia algo, se arma un pedido nuevo (el anterior queda sin pagar en el Hub).
        onVolver={() => {
          setEnTarjeta(null);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }

  if (totales.lineas.length === 0 && !enviando) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-6 text-center">
        {sinPagar ? (
          <>
            <p className="text-xl font-light">Tu pedido{sinPagar.numero ? ` ${sinPagar.numero}` : ""} quedó guardado.</p>
            <p className="max-w-sm font-light text-topo">Ya tenemos tus datos. Solo falta el pago: lo terminás desde acá.</p>
            <a href={sinPagar.pago} className="btn-primario">
              Terminar de pagar
            </a>
            <Link href="/mascotas#kit" className="btn-borde">
              Ver la tienda
            </Link>
          </>
        ) : (
          <>
            <p className="text-xl font-light">Tu carrito está vacío.</p>
            <Link href="/mascotas#kit" className="btn-primario">
              Ver el kit
            </Link>
          </>
        )}
      </div>
    );
  }

  // Con el código aplicado: un descuento más sobre los productos (el total y la transferencia salen de acá).
  const totalesC = aplicarCupon(totales, cupon);
  const montoCupon = totalesC.ahorro - totales.ahorro;
  const { lineas, subtotal, envio, total } = totalesC;
  const chapitas = ahorroChapitas(lineas);
  const primeraChapita = lineas.find((l) => esChapita(l.productoId))?.key;
  const ahorra = ahorroTotal(totales);
  const zona = zonaDeUbicacion(ubicacion);
  // Con envío "a cotizar" no hay total cerrado: el pedido se confirma y le escribimos con el link.
  const pagaAhora = pagoOnline && envio.tipo !== "cotizar";
  // Dos botones: Mercado Pago (su página) o tarjeta acá mismo. Sin Public Key, solo el de Mercado Pago.
  // Transferencia con descuento: solo con el envío ya calculado (si es "a cotizar" no hay monto cerrado).
  const envioCobrable = envio.tipo === "gratis" || envio.tipo === "precio" || envio.tipo === "retiro";
  const ofreceTransferencia = transferenciaLista() && envioCobrable;
  const porTransferencia = ofreceTransferencia && medio === "transferencia";
  const descuentoTransf = descuentoTransferencia(totalesC);
  // Efectivo: solo retirando en persona (no hay forma de cobrarlo si se manda por Correo) y solo si nada
  // del pedido quedó personalizado (una vez que se manda a fabricar algo a medida, se necesita el pago
  // asegurado). Sin descuento.
  // Se ofrece siempre que se pueda retirar (zona AMBA o todavía sin zona), no solo después de elegir retiro
  // (Santino, 2026-12-06: no se veía). Al elegirla, la entrega pasa sola a "Retiro en persona".
  const puedeRetirar = retiro.activo && (!zona || zona.id === 1 || d.entrega === "retiro");
  const ofreceEfectivo = efectivo.activo && puedeRetirar && !algoPersonalizado(lineas);
  const porEfectivo = ofreceEfectivo && medio === "efectivo" && d.entrega === "retiro";
  const dosBotones = pagaAhora && !!clavePublica && !porTransferencia && !porEfectivo;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-12 md:grid-cols-[1fr_380px] md:gap-16">
      <div className="space-y-12">
        {/* Volvió de Mercado Pago sin pagar: su carrito y sus datos siguen acá; puede pagar el mismo pedido. */}
        {sinPagar && (
          <div className="flex flex-col gap-4 rounded-2xl border border-marron/30 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-light">
              Tu pedido{sinPagar.numero ? ` ${sinPagar.numero}` : ""} quedó guardado con todo lo que personalizaste. Solo falta el pago.
            </p>
            <a href={sinPagar.pago} className="btn-primario shrink-0 text-center">
              Terminar de pagar
            </a>
          </div>
        )}
        {/* Medio de pago primero de todo (Santino, 2026-11-29); después, el resto en el orden de siempre. */}
        {(ofreceTransferencia || ofreceEfectivo) && (
          <fieldset>
            <legend className="titulo-form">Elegí tu medio de pago</legend>
            <div className="grid gap-3">
              {(
                [
                  ...(ofreceTransferencia ? ([["transferencia", transferencia.titulo, transferencia.bajada, totalTransferencia(totales)]] as const) : []),
                  ["mp", "Mercado Pago", "Tarjeta de crédito, débito o dinero en cuenta", total],
                  // Solo retirando en persona (no hay forma de cobrarlo por Correo): el monto va sin envío, el retiro es gratis.
                  ...(ofreceEfectivo ? ([["efectivo", efectivo.titulo, efectivo.bajada, total - (envio.tipo === "precio" ? envio.monto : 0)]] as const) : []),
                ] as const
              ).map(([valor, titulo, bajada, monto]) => (
                <label key={valor} className="cursor-pointer">
                  <input type="radio" name="medioPago" value={valor} checked={medio === valor} onChange={() => elegirMedio(valor)} className="peer sr-only" />
                  <span className="flex items-center gap-3 rounded-lg border border-tinta/30 px-4 py-4 text-[15px] transition-colors peer-checked:border-tinta peer-checked:bg-lino/60 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marron">
                    <span
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 rounded-full border border-tinta ${medio === valor ? "bg-tinta shadow-[inset_0_0_0_3px_rgb(var(--crema))]" : ""}`}
                    />
                    {valor === "transferencia" ? <IconoBanco /> : valor === "efectivo" ? <IconoEfectivo /> : <IconoTarjeta />}
                    <span className="flex-1 leading-snug">
                      {titulo}
                      <span className={`block text-[13px] ${valor === "transferencia" ? "text-marron" : "text-tinta/65"}`}>{bajada}</span>
                    </span>
                    {envioCobrable && <span className="text-right">
                      {valor === "transferencia" && descuentoTransf > 0 && (
                        <span className="block text-[12px] text-tinta/70 line-through">{formatearPrecio(total)}</span>
                      )}
                      {formatearPrecio(monto)}
                    </span>}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <Grupo titulo="Tus datos">
          <Campo id="nombre" label="Nombre y apellido" error={mostrar("nombre")} className="sm:col-span-2">
            <input
              id="f-nombre"
              className="campo"
              autoComplete="name"
              value={d.nombre}
              onChange={(e) => set("nombre", e.target.value)}
              onBlur={tocar("nombre")}
              aria-invalid={!!mostrar("nombre")}
              aria-describedby={mostrar("nombre") ? "e-nombre" : undefined}
            />
          </Campo>
          <Campo id="dni" label="DNI" error={mostrar("dni")}>
            <input
              id="f-dni"
              className="campo"
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              value={d.dni}
              onChange={(e) => set("dni", e.target.value.replace(/[^\d.]/g, ""))}
              onBlur={tocar("dni")}
              aria-invalid={!!mostrar("dni")}
              aria-describedby={mostrar("dni") ? "e-dni" : undefined}
            />
          </Campo>
          <Campo id="celular" label="Celular" error={mostrar("celular")}>
            <input
              id="f-celular"
              className="campo"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="11 2345 6789"
              value={d.celular}
              onChange={(e) => set("celular", e.target.value)}
              onBlur={tocar("celular")}
              aria-invalid={!!mostrar("celular")}
              aria-describedby={mostrar("celular") ? "e-celular" : undefined}
            />
          </Campo>
          <Campo id="email" label="Email" error={mostrar("email")} className="sm:col-span-2">
            <input
              id="f-email"
              className="campo"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={d.email}
              onChange={(e) => set("email", e.target.value)}
              onBlur={tocar("email")}
              aria-invalid={!!mostrar("email")}
              aria-describedby={mostrar("email") ? "e-email" : undefined}
            />
          </Campo>
        </Grupo>

        <fieldset>
          <legend className="titulo-form">Entrega</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["domicilio", "Envío a domicilio"],
                ["sucursal", "Retiro en sucursal de Correo Argentino"],
                // Retiro gratis solo si todavía no sabemos la zona o es AMBA (al resto del país no le sirve).
                ...(retiro.activo && (!zona || zona.id === 1 || d.entrega === "retiro") ? ([["retiro", retiro.texto]] as const) : []),
              ] as const
            ).map(([valor, texto]) => (
              <label key={valor} className="cursor-pointer">
                <input
                  type="radio"
                  name="entrega"
                  value={valor}
                  checked={d.entrega === valor}
                  onChange={() => {
                    set("entrega", valor);
                    if (valor !== "retiro" && medio === "efectivo") setMedio("mp");
                  }}
                  className="peer sr-only"
                />
                <span className="flex h-full items-center gap-3 rounded-lg border border-tinta/30 px-4 py-4 text-[15px] transition-colors peer-checked:border-tinta peer-checked:bg-lino/60 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marron">
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 rounded-full border border-tinta ${
                      d.entrega === valor ? "bg-tinta shadow-[inset_0_0_0_3px_rgb(var(--crema))]" : ""
                    }`}
                  />
                  <span className="flex-1">{texto}</span>
                  {valor === "retiro" ? (
                    <span className="text-marron">Gratis</span>
                  ) : (
                    zona?.precio[valor] != null && envio.tipo !== "gratis" && <span className="text-tinta/70">{formatearPrecio(zona.precio[valor]!)}</span>
                  )}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {d.entrega === "retiro" && (
          <fieldset id="f-puntoRetiro" tabIndex={-1}>
            <legend className="titulo-form">¿Dónde lo retirás?</legend>
            <div className="grid gap-3">
              {retiro.puntos.map((p) => (
                <label key={p.id} className="cursor-pointer">
                  <input
                    type="radio"
                    name="puntoRetiro"
                    value={p.id}
                    checked={d.puntoRetiro === p.id}
                    onChange={() => set("puntoRetiro", p.id)}
                    className="peer sr-only"
                  />
                  <span className="flex items-center gap-3 rounded-lg border border-tinta/30 px-4 py-4 text-[15px] transition-colors peer-checked:border-tinta peer-checked:bg-lino/60 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marron">
                    <span
                      aria-hidden="true"
                      className={`h-4 w-4 shrink-0 rounded-full border border-tinta ${d.puntoRetiro === p.id ? "bg-tinta shadow-[inset_0_0_0_3px_rgb(var(--crema))]" : ""}`}
                    />
                    {p.direccion}
                  </span>
                </label>
              ))}
            </div>
            {mostrar("puntoRetiro") && <p className="mt-2 text-sm text-marron">{mostrar("puntoRetiro")}</p>}
            <p className="mt-4 text-[14px] leading-relaxed text-tinta/75">{retiro.horarios}</p>
            <p className="mt-1 text-[14px] leading-relaxed text-tinta/75">{retiro.aviso}</p>
          </fieldset>
        )}

        <Grupo titulo={d.entrega === "domicilio" ? "¿A dónde te lo mandamos?" : d.entrega === "retiro" ? "Algo más" : "¿Dónde lo retirás?"}>
          {d.entrega !== "retiro" && (
            <div className="sm:col-span-2">
              {d.entrega === "sucursal" && (
                <p className="mb-3 text-[14px] leading-relaxed text-tinta/75">Poné tu dirección y te mostramos las sucursales del Correo más cerca.</p>
              )}
              <DireccionRapida
                resumen={resumenDireccion}
                placeholder={d.entrega === "sucursal" ? "Tu dirección, ej. Av. Cabildo 2000" : "Calle y altura, ej. Av. Cabildo 2000"}
                onElegir={completarDireccion}
                onUbicacion={usarUbicacion}
                ubicando={ubicando}
                editando={camposAbiertos}
                onEditar={() => setEditarDireccion(true)}
              />
            </div>
          )}
          {d.entrega !== "retiro" && camposAbiertos && (
            <>
              <Campo id="calle" label="Calle" error={mostrar("calle")}>
                <input
                  id="f-calle"
                  className="campo"
                  autoComplete="address-line1"
                  value={d.calle}
                  onChange={(e) => set("calle", e.target.value)}
                  onBlur={tocar("calle")}
                  aria-invalid={!!mostrar("calle")}
                  aria-describedby={mostrar("calle") ? "e-calle" : undefined}
                />
              </Campo>
              <Campo id="altura" label="Altura" error={mostrar("altura")}>
                <input
                  id="f-altura"
                  className="campo"
                  inputMode="numeric"
                  value={d.altura}
                  onChange={(e) => set("altura", e.target.value)}
                  onBlur={tocar("altura")}
                  aria-invalid={!!mostrar("altura")}
                  aria-describedby={mostrar("altura") ? "e-altura" : undefined}
                />
              </Campo>
          <Campo id="provincia" label="Provincia" error={mostrar("provincia")}>
            <select
              id="f-provincia"
              className="campo cursor-pointer"
              autoComplete="address-level1"
              value={d.provincia}
              onChange={(e) => set("provincia", e.target.value)}
              onBlur={tocar("provincia")}
              aria-invalid={!!mostrar("provincia")}
              aria-describedby={mostrar("provincia") ? "e-provincia" : undefined}
            >
              <option value="">Elegí tu provincia</option>
              {PROVINCIAS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </Campo>
          <Campo id="localidad" label="Localidad" error={mostrar("localidad")}>
            <input
              id="f-localidad"
              className="campo"
              autoComplete="address-level2"
              value={d.localidad}
              onChange={(e) => set("localidad", e.target.value)}
              onBlur={tocar("localidad")}
              aria-invalid={!!mostrar("localidad")}
              aria-describedby={mostrar("localidad") ? "e-localidad" : undefined}
            />
          </Campo>
          <Campo id="codigoPostal" label="Código postal" error={mostrar("codigoPostal")}>
            <input
              id="f-codigoPostal"
              className="campo uppercase"
              autoComplete="postal-code"
              maxLength={8}
              placeholder="1425 o C1425ABC"
              value={d.codigoPostal}
              onChange={(e) => set("codigoPostal", e.target.value.trim())}
              onBlur={tocar("codigoPostal")}
              aria-invalid={!!mostrar("codigoPostal")}
              aria-describedby={mostrar("codigoPostal") ? "e-codigoPostal" : undefined}
            />
          </Campo>
            </>
          )}
          {d.entrega === "domicilio" && (
            <>
              <Campo id="pisoDepto" label="Piso / depto" opcional>
                <input
                  id="f-pisoDepto"
                  className="campo"
                  autoComplete="address-line2"
                  value={d.pisoDepto}
                  onChange={(e) => set("pisoDepto", e.target.value)}
                />
              </Campo>
              <Campo id="referencia" label="Punto de referencia" opcional>
                <input
                  id="f-referencia"
                  className="campo"
                  placeholder="Ej. portón verde"
                  value={d.referencia}
                  onChange={(e) => set("referencia", e.target.value)}
                />
              </Campo>
            </>
          )}
          {d.entrega === "sucursal" && (
            <div className="sm:col-span-2">
              <p className="etiqueta">Elegí la sucursal</p>
              <ElegirSucursal
                provincia={d.provincia}
                localidad={d.localidad}
                codigoPostal={d.codigoPostal}
                calle={d.calle}
                altura={d.altura}
                elegida={d.sucursalNombre}
                onElegir={(s) =>
                  setD((x) => ({ ...x, sucursalNombre: s.nombre, sucursalDireccion: `${s.direccion}, ${s.localidad}` }))
                }
                error={mostrar("sucursalNombre")}
                gps={gps}
                textoPunto={origenPunto === "casa" ? "Cerca de tu casa" : undefined}
              />
              <p className="mt-3 text-[13px] leading-snug text-tinta/70">
                Tu dirección la pide el Correo para el rótulo. El paquete va a la sucursal que elijas.
              </p>
            </div>
          )}
          <fieldset className="sm:col-span-2">
            <legend className="etiqueta">
              {comoNosConociste.titulo}
              <span className="ml-1 text-tinta/70">(opcional)</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {comoNosConociste.opciones.map((o) => (
                <label key={o.valor} className="cursor-pointer">
                  <input
                    type="radio"
                    name="comoNosConociste"
                    value={o.valor}
                    checked={d.comoNosConociste === o.valor}
                    onChange={() => set("comoNosConociste", o.valor)}
                    className="peer sr-only"
                  />
                  <span className="inline-block rounded-full border border-tinta/30 px-3.5 py-2 text-[14px] font-light transition-colors peer-checked:border-tinta peer-checked:bg-lino/60 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-marron">
                    {o.texto}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Campo id="notas" label="Notas del pedido" opcional className="sm:col-span-2">
            <textarea
              id="f-notas"
              className="campo min-h-[90px] resize-y"
              value={d.notas}
              onChange={(e) => set("notas", e.target.value)}
            />
          </Campo>
        </Grupo>

        {/* Honeypot anti-spam: invisible para personas. */}
        <div aria-hidden="true" className="absolute left-[-9999px] h-px w-px overflow-hidden">
          <label htmlFor="f-empresa">Empresa</label>
          <input id="f-empresa" tabIndex={-1} autoComplete="off" value={empresa} onChange={(e) => setEmpresa(e.target.value)} />
        </div>
      </div>

      <aside aria-labelledby="resumen-titulo" className="h-fit bg-lino/70 p-6 md:sticky md:top-24 md:p-8">
        <h2 id="resumen-titulo" className="text-lg font-normal tracking-wide">
          Tu pedido
        </h2>
        <ul className="mt-5 divide-y divide-tinta/10">
          {lineas.map((l) => {
            const precio = precioDeLinea(l, chapitas);
            return (
            <Fragment key={l.key}>
            {chapitas.agrupadas && l.key === primeraChapita && (
              <li className="py-4">
                <LineaManada lineas={lineas} ch={chapitas} chica />
              </li>
            )}
            {precio.cantidad > 0 && (
            <li className="flex gap-4 py-4">
              <MiniaturaLinea producto={l.producto} opcion={l.opcion} propia={l.miniatura} chica />
              <div className="flex-1 text-[15px]">
                <p>{l.producto.nombre}</p>
                <p className="text-sm text-tinta/70">
                  {l.opcion ? `${opcionParaVer(textoOpcion(l.producto, l.opcion))} · ` : ""}
                  {precio.cantidad} u.
                </p>
                <CambiarGrabado linea={l} />
                {chapitas.mitadKey === l.key && <p className="mt-1 text-[13px] text-marron">{ofertaChapita.extraManada.aviso}</p>}
                {/* Personalizar también acá: si entraron directo al pedido, que no se lo pierdan. */}
                {esPersonalizable(l.producto) ? (
                  <div className="mt-1.5">
                    <Personalizar producto={l.producto} valor={l.personalizacion} onCambio={(p) => personalizar(l.key, p)} enCarrito />
                  </div>
                ) : (
                  l.personalizacion && <p className="text-sm text-marron">{textoPersonalizacion(l.personalizacion)}</p>
                )}
              </div>
              <PrecioLinea lista={precio.lista} paga={precio.paga} />
            </li>
            )}
            </Fragment>
            );
          })}
        </ul>
        {!cupon && (
          <div className="mt-4 border-t border-tinta/15 pt-4">
            <label htmlFor="f-cupon" className="text-sm text-tinta/80">
              ¿Tenés un código de descuento?
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="f-cupon"
                value={textoCupon}
                onChange={(e) => {
                  setTextoCupon(e.target.value);
                  setEstadoCupon({});
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    probarCupon();
                  }
                }}
                placeholder="Tu código"
                autoComplete="off"
                className="min-w-0 flex-1 border border-tinta/25 bg-transparent px-3 py-2 text-sm uppercase tracking-wide"
              />
              <button type="button" onClick={probarCupon} disabled={!textoCupon.trim() || estadoCupon.cargando} className="btn-borde px-4 py-2 text-xs">
                {estadoCupon.cargando ? "Revisando…" : "Aplicar"}
              </button>
            </div>
            {estadoCupon.error && <p className="mt-1.5 text-sm text-marron">{estadoCupon.error}</p>}
          </div>
        )}
        <dl className="mt-4 space-y-2 border-t border-tinta/15 pt-4 text-[15px]">
          {/* Las líneas ya muestran lo que se paga: el subtotal es eso, y abajo cuánto ahorra en total. */}
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd>{formatearPrecio(subtotal - totales.ahorro)}</dd>
          </div>
          {ahorra > 0 && (
            <div className="flex justify-between text-marron">
              <dt>Ahorrás con combos y promos</dt>
              <dd>{formatearPrecio(ahorra)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt>
              Envío
              {detalleEnvio(envio) && <span className="block text-xs text-tinta/70">{detalleEnvio(envio)}</span>}
              {envio.tipo === "gratis" && <span className="block text-xs text-tinta/70">{totales.contieneKit ? "Incluido con el kit completo" : "Por el monto de tu pedido"}</span>}
            </dt>
            <dd className={envio.tipo === "gratis" || envio.tipo === "retiro" ? "text-marron" : ""}>{textoEnvio(envio)}</dd>
          </div>
          {cupon && montoCupon === 0 && (
            <div className="text-sm text-tinta/80">
              El código {cupon} no aplica a lo que tenés en el carrito. {reglaCupon(cupon).aviso}
              <button type="button" onClick={() => setCupon(null)} className="ml-2 text-xs underline text-tinta/70">
                quitar
              </button>
            </div>
          )}
          {montoCupon > 0 && (
            <div className="flex justify-between text-marron">
              <dt>
                Código {cupon} ({Math.round(reglaCupon(cupon!).pct * 100)}% OFF)
                <button type="button" onClick={() => setCupon(null)} className="ml-2 text-xs underline text-tinta/70">
                  quitar
                </button>
              </dt>
              <dd>− {formatearPrecio(montoCupon)}</dd>
            </div>
          )}
          {porTransferencia && descuentoTransf > 0 && (
            <div className="flex justify-between text-marron">
              <dt>Descuento por transferencia</dt>
              <dd>− {formatearPrecio(descuentoTransf)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-tinta/15 pt-3 text-lg">
            <dt>Total</dt>
            <dd className="text-right">
              {formatearPrecio(porTransferencia ? total - descuentoTransf : total)}
              {(envio.tipo === "cotizar" || envio.tipo === "sin-zona") && (
                <span className="block text-xs text-tinta/70">+ envío</span>
              )}
            </dd>
          </div>
        </dl>

        <div id="falta-tercera" data-no-tapar="" className="mt-8 empty:hidden">
          <FaltaTercera lineas={lineas} />
        </div>

        {porTransferencia || porEfectivo ? (
          <button type="submit" data-no-tapar="" disabled={enviando} className="btn-primario mt-8 w-full py-4">
            {enviando ? "Enviando…" : "Confirmar pedido"}
          </button>
        ) : dosBotones ? (
          <div className="mt-8">
            <p className="flex items-center justify-center gap-2 text-sm uppercase tracking-marca text-tinta/80">
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <rect x="4" y="10" width="16" height="11" rx="2" />
                <path d="M8 10V7a4 4 0 0 1 8 0v3" />
              </svg>
              Pago seguro
            </p>
            <div data-no-tapar="" className="mt-4 space-y-3">
              <button type="submit" name="metodo" value="mp" disabled={enviando} className="btn-primario w-full py-4">
                {enviando && metodo === "mp" ? "Yendo a Mercado Pago…" : "Pagar con Mercado Pago"}
              </button>
              <button type="submit" name="metodo" value="tarjeta" disabled={enviando} className="btn-borde w-full py-4">
                {enviando && metodo === "tarjeta" ? "Preparando el pago…" : "Pagar con tarjeta"}
              </button>
            </div>
          </div>
        ) : (
          <button type="submit" data-no-tapar="" disabled={enviando} className="btn-primario mt-8 w-full py-4">
            {enviando ? (pagaAhora ? "Yendo a pagar…" : "Enviando…") : pagaAhora ? "Pago seguro" : "Confirmar pedido"}
          </button>
        )}
        <p role="alert" className="mt-3 text-sm text-marron empty:hidden">
          {errorEnvio || (intentado && Object.keys(errores).length > 0 ? "Revisá los campos marcados." : "")}
        </p>
        {porTransferencia ? (
          <div className="mt-4 space-y-1 text-[15px] leading-snug">
            <p>Confirmás el pedido y te mostramos los datos para transferir.</p>
            <p className="text-tinta/70">Lo preparamos apenas nos llega la transferencia.</p>
          </div>
        ) : porEfectivo ? (
          <div className="mt-4 space-y-1 text-[15px] leading-snug">
            <p>Confirmás el pedido y pagás en efectivo cuando lo retirás.</p>
            <p className="text-tinta/70">Coordinamos el día por WhatsApp.</p>
          </div>
        ) : dosBotones ? (
          <div className="mt-4 space-y-1 text-[15px] leading-snug">
            <p>Con tarjeta de crédito o débito la cargás acá, sin salir de la web.</p>
            <p className="text-tinta/70">Con Mercado Pago pagás con tu cuenta o tarjeta en su página.</p>
          </div>
        ) : pagaAhora ? (
          <div className="mt-4 space-y-1 text-[15px] leading-snug">
            <p>Pagás con tarjeta de crédito, débito o Mercado Pago.</p>
            <p className="text-tinta/70">No hace falta tener cuenta. El pago se hace en la página segura de Mercado Pago.</p>
          </div>
        ) : (
          <p className="mt-4 text-[15px] leading-snug text-tinta/80">
            Confirmás el pedido y te escribimos para coordinar el envío y el pago.
          </p>
        )}
      </aside>
    </form>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="titulo-form">{titulo}</legend>
      <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Campo({
  id,
  label,
  error,
  opcional,
  className = "",
  children,
}: {
  id: string;
  label: string;
  error?: string;
  opcional?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={`f-${id}`} className="etiqueta">
        {label}
        {opcional && <span className="ml-1 text-tinta/70">(opcional)</span>}
      </label>
      {children}
      {error && (
        <p id={`e-${id}`} className="mt-1.5 text-[15px] font-normal text-marron">
          {error}
        </p>
      )}
    </div>
  );
}

function IconoBanco() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className="shrink-0 text-tinta/80">
      <path d="M3 9.5 12 4l9 5.5" />
      <path d="M4.5 10v8M9 10v8M15 10v8M19.5 10v8" />
      <path d="M3 20h18" />
    </svg>
  );
}

function IconoTarjeta() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className="shrink-0 text-tinta/80">
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </svg>
  );
}

function IconoEfectivo() {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" className="shrink-0 text-tinta/80">
      <rect x="3" y="7" width="18" height="11" rx="2" />
      <circle cx="12" cy="12.5" r="2.6" />
      <path d="M6.5 7v11M17.5 7v11" />
    </svg>
  );
}
