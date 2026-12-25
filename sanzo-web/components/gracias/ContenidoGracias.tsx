"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ofertaChapita, sitio, transferencia } from "@/data/products";
import { textoDeError } from "@/lib/errores";
import { formatearPrecio } from "@/lib/formato";
import { retiro } from "@/data/envios";
import { consultarEstadoPago, type EstadoPago } from "@/lib/estadoPago";
import { CLAVE_ULTIMO_PEDIDO } from "@/lib/pedido";
import { useCarrito } from "../carrito/CarritoProvider";
import { trackMeta } from "@/lib/meta/cliente";
import { datosDeContenidos, type MetaRespuestaPedido } from "@/lib/meta/datos";
import { IconoWhatsapp } from "../Iconos";
import { LinksQr } from "./LinksQr";

/** Pedidos cuya compra ya se avisó al Pixel en este navegador (para no mandarla dos veces si recarga). */
const CLAVE_COMPRAS_META = "sanzo-meta-compras";

/**
 * Purchase del Pixel al volver de Mercado Pago con el pago aprobado, con el mismo event_id que manda el
 * servidor desde el webhook (Meta cuenta una sola). Valor y productos: los que calculó el servidor al
 * hacer el pedido. Sin esos datos (otro navegador, sin almacenamiento) no se manda nada: alcanza con el del servidor.
 */
function compraAlPixel(numero: string, meta: MetaRespuestaPedido | undefined) {
  if (!meta || typeof meta.eventId !== "string" || !Array.isArray(meta.contents) || typeof meta.value !== "number") return;
  const enviadas: string[] = JSON.parse(window.localStorage.getItem(CLAVE_COMPRAS_META) ?? "[]");
  if (enviadas.includes(numero)) return;
  trackMeta("Purchase", { ...datosDeContenidos(meta.contents, meta.value, meta.personalizado), order_id: numero }, { eventId: meta.eventId, soloNavegador: true });
  window.localStorage.setItem(CLAVE_COMPRAS_META, JSON.stringify([...enviadas, numero].slice(-20)));
}

/** Cada cuánto y cuántas veces se consulta el pago antes de decir que no figura (unos 12 segundos). */
const ESPERA_CONSULTA = 2000;
const CONSULTAS = 7;

// `estado` lo pone /api/pedido (recibido) o Mercado Pago al volver (aprobado, pendiente, rechazado).
const TEXTOS: Record<string, { eyebrow: string; titulo: string; texto: string }> = {
  aprobado: {
    eyebrow: "Pago aprobado",
    titulo: "Ya casi sale a pasear",
    texto: "Recibimos tu pago. Lo preparamos con cuidado y te avisamos apenas lo despachemos.",
  },
  pendiente: {
    eyebrow: "Pago en proceso",
    titulo: "Ya lo tenemos",
    texto: "Tu pago se está procesando. Apenas se acredite, preparamos tu pedido y te avisamos.",
  },
  rechazado: {
    eyebrow: "El pago no se completó",
    titulo: "Probemos de nuevo",
    texto: "Tu pedido quedó guardado, pero el pago no pasó. Podés intentar otra vez o escribirnos y lo resolvemos.",
  },
  // Mercado Pago lo devolvió como "no pagado", pero a veces el pago entró igual: se consulta antes de decirlo.
  confirmando: {
    eyebrow: "Un momento",
    titulo: "Estamos confirmando tu pago",
    texto: "Tarda unos segundos. No cierres esta página ni pagues de nuevo.",
  },
  sin_pago: {
    eyebrow: "Pedido guardado",
    titulo: "Todavía no nos figura el pago",
    texto: "Si ya te lo descontaron, no pagues de nuevo: escribinos y lo revisamos. Si no llegaste a pagar, podés terminarlo acá.",
  },
  transferencia: {
    eyebrow: "Pedido recibido",
    titulo: "Solo falta la transferencia",
    texto: "Transferí el monto a esta cuenta y subí el comprobante acá abajo. Apenas lo vemos, preparamos tu pedido.",
  },
  efectivo: {
    eyebrow: "Pedido recibido",
    titulo: "Ya lo tenemos",
    texto: "Pagás en efectivo cuando lo retirás. Coordinamos el día por WhatsApp.",
  },
  // Entraron sin pedido (un link viejo o el historial): nunca decir que recibimos un pago.
  sin_pedido: {
    eyebrow: "Sin pedido",
    titulo: "No encontramos ese pedido",
    texto: "Si compraste y no te llegó el mail de confirmación, escribinos y lo buscamos.",
  },
  recibido: {
    eyebrow: "Pedido recibido",
    titulo: "Ya lo tenemos",
    texto: "Te escribimos en minutos para coordinar el envío y el pago.",
  },
};

/** Los que puede traer el link al volver del checkout o de Mercado Pago. */
const ESTADOS_URL = ["aprobado", "pendiente", "rechazado", "transferencia", "efectivo", "recibido"];

export function ContenidoGracias() {
  const params = useSearchParams();
  const [numero, setNumero] = useState(params.get("pedido") ?? "");
  const [linkPago, setLinkPago] = useState("");
  const [fotoPerro, setFotoPerro] = useState(false);
  /** No se pudo guardar la imagen de una pieza de Grabados. */
  const [faltaImagen, setFaltaImagen] = useState(false);
  const [retiraEn, setRetiraEn] = useState("");
  const [montoTransf, setMontoTransf] = useState(0);
  const [claveComprobante, setClaveComprobante] = useState("");
  const [comprobanteSubido, setComprobanteSubido] = useState(false);
  const enUrl = params.get("estado") ?? "";
  const estadoUrl = params.get("pedido") && ESTADOS_URL.includes(enUrl) ? enUrl : "sin_pedido";
  // Lo que dice el Hub manda sobre el link con el que volvió de Mercado Pago.
  const [real, setReal] = useState<EstadoPago | null>(null);
  const [consultando, setConsultando] = useState(true);
  const [revisando, setRevisando] = useState(false);
  const estado =
    estadoUrl !== "rechazado" && estadoUrl !== "pendiente"
      ? estadoUrl === "transferencia" && real === "aprobado"
        ? "aprobado" // subió el comprobante y la plata ya figura
        : estadoUrl
      : real === "aprobado" || real === "pendiente"
        ? real
        : estadoUrl === "pendiente"
          ? "pendiente"
          : consultando && numero
            ? "confirmando"
            : real === "rechazado"
              ? "rechazado"
              : "sin_pago";
  const sinPago = estado === "rechazado" || estado === "sin_pago" || estado === "confirmando";
  const sinPedido = estado === "sin_pedido";
  const t = TEXTOS[estado];
  const { listo, vaciar } = useCarrito();

  // Volvió sin el pago aprobado: se consulta el estado real hasta que figure, y otra vez al volver a esta pestaña.
  useEffect(() => {
    if (!numero || (estadoUrl !== "rechazado" && estadoUrl !== "pendiente")) return;
    let vivo = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const consultar = async (vez: number) => {
      const r = await consultarEstadoPago(numero);
      if (!vivo) return;
      if (r) setReal(r);
      // Un rechazo se da por cierto recién a la tercera: puede ser de un intento anterior al que sí pasó.
      if (r === "aprobado" || r === "pendiente" || (r === "rechazado" && vez >= 3) || vez >= CONSULTAS) setConsultando(false);
      if (r !== "aprobado" && vez < CONSULTAS) timer = setTimeout(() => consultar(vez + 1), ESPERA_CONSULTA);
    };
    consultar(1);
    const alVolver = () => {
      if (document.visibilityState !== "visible") return;
      clearTimeout(timer);
      consultar(CONSULTAS);
    };
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vivo = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [numero, estadoUrl]);

  /** Antes de mandarlo a pagar otra vez, una última consulta: si ya entró, se muestra aprobado. */
  async function pagarDeNuevo() {
    setRevisando(true);
    const r = await consultarEstadoPago(numero);
    if (r === "aprobado" || r === "pendiente") {
      setReal(r);
      setRevisando(false);
      return;
    }
    window.location.href = linkPago;
    // Si vuelve con "atrás", el botón tiene que andar.
    setTimeout(() => setRevisando(false), 3000);
  }

  // El carrito se guarda hasta que el pago vuelve aprobado (o en proceso): recién ahí se vacía.
  useEffect(() => {
    if (listo && (estado === "aprobado" || estado === "pendiente")) vaciar();
  }, [listo, estado, vaciar]);

  useEffect(() => {
    if (sinPedido) return;
    try {
      const raw = window.localStorage.getItem(CLAVE_ULTIMO_PEDIDO);
      if (!raw) return;
      const guardado = JSON.parse(raw);
      if (!numero) setNumero(guardado?.numero ?? "");
      // El link de pago es de ese pedido: no ofrecer el de otro.
      if ((!numero || guardado?.numero === numero) && typeof guardado?.pago === "string" && guardado.pago.startsWith("https://")) setLinkPago(guardado.pago);
      setFotoPerro(guardado?.fotoPerro === true);
      setFaltaImagen(guardado?.faltaImagen === true);
      setRetiraEn(typeof guardado?.retiraEn === "string" ? guardado.retiraEn : "");
      if (typeof guardado?.transferencia?.monto === "number") setMontoTransf(guardado.transferencia.monto);
      // La clave para subir el comprobante es de ese pedido: solo si es el mismo que se está mostrando.
      if (typeof guardado?.transferencia?.clave === "string" && (!numero || guardado.numero === numero)) {
        setClaveComprobante(guardado.transferencia.clave);
        setComprobanteSubido(guardado.comprobanteSubido === true);
      }
      // Solo con el pago aprobado de verdad (por MP: estado=aprobado y status=approved; o confirmado por el Hub) y del mismo pedido.
      const pedidoUrl = params.get("pedido");
      const aprobadoPorMP = params.get("estado") === "aprobado" && (params.get("status") ?? "approved") === "approved";
      if ((aprobadoPorMP || real === "aprobado") && pedidoUrl && guardado?.numero === pedidoUrl)
        compraAlPixel(pedidoUrl, guardado.meta);
      // Pago aprobado o en proceso: ya no le ofrecemos "Terminar de pagar" en el checkout.
      if ((estado === "aprobado" || estado === "pendiente") && !guardado?.pagado)
        window.localStorage.setItem(CLAVE_ULTIMO_PEDIDO, JSON.stringify({ ...guardado, pagado: true }));
    } catch {
      // sin almacenamiento
    }
  }, [numero, estado, real, params, sinPedido]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center text-center" aria-live="polite">
      <p className="eyebrow">{t.eyebrow}</p>
      <h1 className="mt-4 text-3xl font-light uppercase leading-tight tracking-marca md:text-5xl">{t.titulo}</h1>
      {numero && !sinPedido && (
        <p className="mt-8 border border-tinta/20 px-6 py-3 text-sm uppercase tracking-marca">
          Pedido <span className="text-marron">{numero}</span>
        </p>
      )}
      <p className="mt-8 text-lg font-light leading-relaxed text-tinta/85">{t.texto}</p>
      {!sinPedido && <p className="mt-3 text-[15px] text-tinta/75">Gracias por elegir sanzo.</p>}
      {estado === "transferencia" && <DatosTransferencia numero={numero} monto={montoTransf} clave={claveComprobante} subido={comprobanteSubido} onAprobado={() => setReal("aprobado")} />}
      {/* Muchos preguntan dónde les mandamos el link y estaba en spam (2026-12-17). */}
      {(estado === "aprobado" || estado === "pendiente" || estado === "transferencia") && !retiraEn && (
        <div className="mt-8 w-full border border-marron/40 bg-marron/5 px-5 py-4">
          <p className="eyebrow">Revisá tu mail</p>
          <p className="mt-2 text-[15px] leading-relaxed text-tinta/85">
            La confirmación y el link de seguimiento te llegan por mail. Si no los ves, fijate en <strong>Spam</strong> (correo no deseado) o en Promociones.
          </p>
        </div>
      )}
      {/* Retira en persona: coordinamos el día por WhatsApp, con el pedido y el lugar ya escritos. */}
      {retiraEn && !sinPago && sitio.whatsapp.numero && (
        <div className="mt-10 w-full border border-tinta/20 px-5 py-6">
          <p className="eyebrow">Coordiná el retiro</p>
          <p className="mt-3 text-[15px] leading-relaxed text-tinta/85">Lo retirás en {retiraEn}.</p>
          <p className="mt-1 text-[14px] leading-relaxed text-tinta/70">{retiro.horarios}</p>
          <a
            href={`https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(retiro.mensajeWhatsapp.replace("{numero}", numero || "").replace("{direccion}", retiraEn))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primario mt-5 inline-flex items-center gap-2"
          >
            <IconoWhatsapp width={18} height={18} />
            Coordinar por WhatsApp
          </a>
        </div>
      )}
      {/* Chapita con la foto de su perro: la pedimos acá, con el número de pedido ya escrito. */}
      {(fotoPerro || faltaImagen) && !sinPago && sitio.whatsapp.numero && (
        <div className="mt-10 w-full border border-tinta/20 px-5 py-6">
          <p className="eyebrow">Falta un paso</p>
          <p className="mt-3 text-[15px] leading-relaxed text-tinta/85">
            {fotoPerro ? "Mandanos la foto de tu perro para grabar en la chapita. Que se le vea bien la cara, de frente y con buena luz." : "Mandanos la imagen que querés grabar, en la mejor calidad que tengas."}
          </p>
          <a
            href={`https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(fotoPerro ? ofertaChapita.foto.mensajeWhatsapp.replace("{numero}", numero || "") : `Hola sanzo! Te mando la imagen para grabar del pedido ${numero || ""}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primario mt-5 inline-flex items-center gap-2"
          >
            <IconoWhatsapp width={18} height={18} />
            {fotoPerro ? "Mandar la foto" : "Mandar la imagen"}
          </a>
        </div>
      )}
      {!sinPago && !sinPedido && <LinksQr />}
      {estado === "confirmando" ? null : sinPago ? (
        <div className="mt-12 flex flex-col items-center gap-4">
          {linkPago && (
            <button type="button" onClick={pagarDeNuevo} disabled={revisando} className="btn-primario disabled:opacity-60">
              {revisando ? "Un segundo…" : estado === "rechazado" ? "Intentar el pago de nuevo" : "Terminar de pagar"}
            </button>
          )}
          {sitio.whatsapp.numero && (
            <a
              href={`https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(`¡Hola! Tuve un problema con el pago de mi pedido ${numero}. ¿Me ayudan?`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-borde inline-flex items-center gap-2"
            >
              <IconoWhatsapp width={18} height={18} />
              Escribinos
            </a>
          )}
        </div>
      ) : (
        <div className="mt-12 flex flex-col items-center gap-4">
          {sinPedido && sitio.whatsapp.numero && (
            <a href={`https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent("¡Hola! Quiero saber cómo está mi pedido.")}`} target="_blank" rel="noopener noreferrer" className="btn-primario inline-flex items-center gap-2">
              <IconoWhatsapp width={18} height={18} />
              Escribinos
            </a>
          )}
          <Link href="/" className="btn-borde">
            Volver a la tienda
          </Link>
        </div>
      )}
    </div>
  );
}

/** Datos de la cuenta para transferir, cada uno con su botón de copiar, y dónde subir el comprobante. */
function DatosTransferencia({ numero, monto, clave, subido, onAprobado }: { numero: string; monto: number; clave: string; subido: boolean; onAprobado: () => void }) {
  const c = transferencia.cuenta;
  const filas: [string, string, boolean][] = [
    ["Monto", monto ? formatearPrecio(monto) : "", false],
    ["Alias", c.alias, true],
    ["CBU / CVU", c.cbu, true],
    ["Titular", c.titular, false],
    ["Banco", c.banco, false],
    ["CUIT", c.cuit, false],
  ];
  const mensaje = transferencia.mensajeWhatsapp.replace("{numero}", numero || "").replace("{monto}", monto ? formatearPrecio(monto) : "");
  return (
    <div className="mt-10 w-full border border-tinta/20 px-5 py-6 text-left">
      <p className="eyebrow text-center">Datos para transferir</p>
      <dl className="mt-5 divide-y divide-tinta/10">
        {filas
          .filter(([, v]) => v)
          .map(([k, v, copiable]) => (
            <div key={k} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <dt className="text-[13px] uppercase tracking-marca text-tinta/70">{k}</dt>
                <dd className={`break-all ${k === "Monto" ? "text-xl" : "text-[16px]"}`}>{v}</dd>
              </div>
              {(copiable || k === "Monto") && <Copiar texto={k === "Monto" ? String(monto) : v} />}
            </div>
          ))}
      </dl>
      <p className="mt-4 text-[14px] leading-relaxed text-tinta/75">Pasá el monto exacto, así lo encontramos rápido.</p>
      {/* Con la clave del pedido (está en este navegador) lo sube acá; si no, queda el WhatsApp de siempre. */}
      {clave && numero ? (
        <SubirComprobante numero={numero} clave={clave} subidoAntes={subido} onAprobado={onAprobado} linkWhatsapp={sitio.whatsapp.numero ? `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(mensaje)}` : ""} />
      ) : (
        sitio.whatsapp.numero && (
          <div className="text-center">
            <a
              href={`https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(mensaje)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primario mt-5 inline-flex items-center gap-2"
            >
              <IconoWhatsapp width={18} height={18} />
              Mandar el comprobante
            </a>
          </div>
        )
      )}
    </div>
  );
}

/** Achica fotos muy pesadas (Vercel no acepta más de 4,5 MB). Los PDF van tal cual. */
async function archivoParaSubir(archivo: File, maxBytes = 4_000_000): Promise<Blob> {
  if (archivo.size <= maxBytes || !archivo.type.startsWith("image/")) return archivo;
  try {
    const bmp = await createImageBitmap(archivo);
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    return await new Promise((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo achicar"))), "image/jpeg", 0.85));
  } catch {
    return archivo;
  }
}

function SubirComprobante({ numero, clave, subidoAntes, linkWhatsapp, onAprobado }: { numero: string; clave: string; subidoAntes: boolean; linkWhatsapp: string; onAprobado: () => void }) {
  const textos = transferencia.comprobante;
  const [estado, setEstado] = useState<"nada" | "subiendo" | "listo">(subidoAntes ? "listo" : "nada");
  const [error, setError] = useState("");
  const [nombre, setNombre] = useState("");
  useEffect(() => {
    if (subidoAntes) setEstado("listo");
  }, [subidoAntes]);

  // Subido el comprobante, la web busca la plata: si entra mientras sigue acá, se lo mostramos confirmado.
  const avisar = useRef(onAprobado);
  avisar.current = onAprobado;
  useEffect(() => {
    if (estado !== "listo") return;
    let vez = 0;
    const t = setInterval(async () => {
      if (++vez > 24) return clearInterval(t);
      if ((await consultarEstadoPago(numero)) === "aprobado") {
        clearInterval(t);
        avisar.current();
      }
    }, 7000);
    return () => clearInterval(t);
  }, [estado, numero]);

  async function subir(archivo?: File) {
    if (!archivo) return;
    setError("");
    setNombre(archivo.name);
    setEstado("subiendo");
    try {
      const datos = new FormData();
      datos.append("numero", numero);
      datos.append("clave", clave);
      const blob = await archivoParaSubir(archivo);
      datos.append("archivo", blob, blob === archivo ? archivo.name : archivo.name.replace(/\.[^.]+$/, "") + ".jpg");
      const res = await fetch("/api/comprobante", { method: "POST", body: datos });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!json.ok) throw new Error(json.error || "No pudimos guardarlo. Probá de nuevo o mandalo por WhatsApp.");
      setEstado("listo");
      try {
        const g = JSON.parse(window.localStorage.getItem(CLAVE_ULTIMO_PEDIDO) || "null");
        if (g?.numero === numero) window.localStorage.setItem(CLAVE_ULTIMO_PEDIDO, JSON.stringify({ ...g, comprobanteSubido: true }));
      } catch {
        // sin almacenamiento
      }
    } catch (e) {
      setError(textoDeError(e, "No pudimos guardarlo. Probá de nuevo o mandalo por WhatsApp.", "No pudimos subirlo. Fijate si tenés internet y probá de nuevo."));
      setEstado("nada");
    }
  }

  const input = (
    <input
      type="file"
      accept="image/*,application/pdf"
      className="sr-only"
      onChange={(e) => {
        subir(e.target.files?.[0]);
        e.target.value = "";
      }}
    />
  );

  return (
    <div className="mt-6 border-t border-tinta/10 pt-6 text-center">
      {estado === "listo" ? (
        <>
          <p className="text-[15px] leading-relaxed text-tinta/85">{textos.listo}</p>
          <label className="mt-3 inline-block cursor-pointer text-[13px] uppercase tracking-marca text-tinta/70 underline underline-offset-4">
            {textos.otro}
            {input}
          </label>
        </>
      ) : (
        <>
          <label className={`btn-primario inline-flex cursor-pointer items-center gap-2 ${estado === "subiendo" ? "pointer-events-none opacity-60" : ""}`}>
            {estado === "subiendo" ? textos.subiendo : textos.boton}
            {input}
          </label>
          <p className="mt-3 text-[14px] text-tinta/70">{estado === "subiendo" && nombre ? nombre : textos.ayuda}</p>
          {error && <p className="mt-2 text-[14px] text-marron">{error}</p>}
          {linkWhatsapp && (
            <a href={linkWhatsapp} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-[13px] uppercase tracking-marca text-tinta/70 underline underline-offset-4">
              <IconoWhatsapp width={14} height={14} />
              {textos.whatsapp}
            </a>
          )}
        </>
      )}
    </div>
  );
}

function Copiar({ texto }: { texto: string }) {
  const [listo, setListo] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(texto).then(
          () => {
            setListo(true);
            setTimeout(() => setListo(false), 1800);
          },
          () => {},
        );
      }}
      className="shrink-0 rounded-full border border-tinta/30 px-4 py-1.5 text-[13px] uppercase tracking-marca"
    >
      {listo ? "Copiado" : "Copiar"}
    </button>
  );
}
