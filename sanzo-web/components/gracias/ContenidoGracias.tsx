"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ofertaChapita, sitio, transferencia } from "@/data/products";
import { formatearPrecio } from "@/lib/formato";
import { retiro } from "@/data/envios";
import { CLAVE_ULTIMO_PEDIDO } from "@/lib/pedido";
import { useCarrito } from "../carrito/CarritoProvider";
import { trackMeta } from "@/lib/meta/cliente";
import { datosDeContenidos, type MetaRespuestaPedido } from "@/lib/meta/datos";
import { IconoWhatsapp } from "../Iconos";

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
  recibido: {
    eyebrow: "Pedido recibido",
    titulo: "Ya lo tenemos",
    texto: "Te escribimos en minutos para coordinar el envío y el pago.",
  },
};

export function ContenidoGracias() {
  const params = useSearchParams();
  const [numero, setNumero] = useState(params.get("pedido") ?? "");
  const [linkPago, setLinkPago] = useState("");
  const [fotoPerro, setFotoPerro] = useState(false);
  const [retiraEn, setRetiraEn] = useState("");
  const [montoTransf, setMontoTransf] = useState(0);
  const [claveComprobante, setClaveComprobante] = useState("");
  const [comprobanteSubido, setComprobanteSubido] = useState(false);
  const estado = params.get("estado") ?? "aprobado";
  const t = TEXTOS[estado] ?? TEXTOS.aprobado;
  const { listo, vaciar } = useCarrito();

  // El carrito se guarda hasta que el pago vuelve aprobado (o en proceso): recién ahí se vacía.
  useEffect(() => {
    if (listo && (estado === "aprobado" || estado === "pendiente")) vaciar();
  }, [listo, estado, vaciar]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CLAVE_ULTIMO_PEDIDO);
      if (!raw) return;
      const guardado = JSON.parse(raw);
      if (!numero) setNumero(guardado?.numero ?? "");
      if (typeof guardado?.pago === "string" && guardado.pago.startsWith("https://")) setLinkPago(guardado.pago);
      setFotoPerro(guardado?.fotoPerro === true);
      setRetiraEn(typeof guardado?.retiraEn === "string" ? guardado.retiraEn : "");
      if (typeof guardado?.transferencia?.monto === "number") setMontoTransf(guardado.transferencia.monto);
      // La clave para subir el comprobante es de ese pedido: solo si es el mismo que se está mostrando.
      if (typeof guardado?.transferencia?.clave === "string" && (!numero || guardado.numero === numero)) {
        setClaveComprobante(guardado.transferencia.clave);
        setComprobanteSubido(guardado.comprobanteSubido === true);
      }
      // Solo con el pago aprobado de verdad por MP (vuelve con estado=aprobado y status=approved) y del mismo pedido.
      const pedidoUrl = params.get("pedido");
      if (params.get("estado") === "aprobado" && (params.get("status") ?? "approved") === "approved" && pedidoUrl && guardado?.numero === pedidoUrl)
        compraAlPixel(pedidoUrl, guardado.meta);
      // Pago aprobado o en proceso: ya no le ofrecemos "Terminar de pagar" en el checkout.
      if ((estado === "aprobado" || estado === "pendiente") && !guardado?.pagado)
        window.localStorage.setItem(CLAVE_ULTIMO_PEDIDO, JSON.stringify({ ...guardado, pagado: true }));
    } catch {
      // sin almacenamiento
    }
  }, [numero, estado]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center text-center">
      <p className="eyebrow">{t.eyebrow}</p>
      <h1 className="mt-4 text-3xl font-light uppercase leading-tight tracking-marca md:text-5xl">{t.titulo}</h1>
      {numero && (
        <p className="mt-8 border border-tinta/20 px-6 py-3 text-sm uppercase tracking-marca">
          Pedido <span className="text-marron">{numero}</span>
        </p>
      )}
      <p className="mt-8 text-lg font-light leading-relaxed text-tinta/85">{t.texto}</p>
      <p className="mt-3 text-[15px] text-tinta/75">Gracias por elegir sanzo para sus paseos.</p>
      {estado === "transferencia" && <DatosTransferencia numero={numero} monto={montoTransf} clave={claveComprobante} subido={comprobanteSubido} />}
      {/* Retira en persona: coordinamos el día por WhatsApp, con el pedido y el lugar ya escritos. */}
      {retiraEn && estado !== "rechazado" && sitio.whatsapp.numero && (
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
      {fotoPerro && estado !== "rechazado" && sitio.whatsapp.numero && (
        <div className="mt-10 w-full border border-tinta/20 px-5 py-6">
          <p className="eyebrow">Falta un paso</p>
          <p className="mt-3 text-[15px] leading-relaxed text-tinta/85">
            Mandanos la foto de tu perro para grabar en la chapita. Que se le vea bien la cara, de frente y con buena luz.
          </p>
          <a
            href={`https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(ofertaChapita.foto.mensajeWhatsapp.replace("{numero}", numero || ""))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primario mt-5 inline-flex items-center gap-2"
          >
            <IconoWhatsapp width={18} height={18} />
            Mandar la foto
          </a>
        </div>
      )}
      {estado === "rechazado" && linkPago ? (
        <a href={linkPago} className="btn-primario mt-12">
          Intentar el pago de nuevo
        </a>
      ) : (
        <Link href="/" className="btn-borde mt-12">
          Volver a la tienda
        </Link>
      )}
    </div>
  );
}

/** Datos de la cuenta para transferir, cada uno con su botón de copiar, y dónde subir el comprobante. */
function DatosTransferencia({ numero, monto, clave, subido }: { numero: string; monto: number; clave: string; subido: boolean }) {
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
                <dt className="text-[13px] uppercase tracking-marca text-tinta/60">{k}</dt>
                <dd className={`break-all ${k === "Monto" ? "text-xl" : "text-[16px]"}`}>{v}</dd>
              </div>
              {(copiable || k === "Monto") && <Copiar texto={k === "Monto" ? String(monto) : v} />}
            </div>
          ))}
      </dl>
      <p className="mt-4 text-[14px] leading-relaxed text-tinta/75">Pasá el monto exacto, así lo encontramos rápido.</p>
      {/* Con la clave del pedido (está en este navegador) lo sube acá; si no, queda el WhatsApp de siempre. */}
      {clave && numero ? (
        <SubirComprobante numero={numero} clave={clave} subidoAntes={subido} linkWhatsapp={sitio.whatsapp.numero ? `https://wa.me/${sitio.whatsapp.numero}?text=${encodeURIComponent(mensaje)}` : ""} />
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

function SubirComprobante({ numero, clave, subidoAntes, linkWhatsapp }: { numero: string; clave: string; subidoAntes: boolean; linkWhatsapp: string }) {
  const textos = transferencia.comprobante;
  const [estado, setEstado] = useState<"nada" | "subiendo" | "listo">(subidoAntes ? "listo" : "nada");
  const [error, setError] = useState("");
  const [nombre, setNombre] = useState("");
  useEffect(() => {
    if (subidoAntes) setEstado("listo");
  }, [subidoAntes]);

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
      setError(e instanceof Error ? e.message : "No pudimos guardarlo.");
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
          <label className="mt-3 inline-block cursor-pointer text-[13px] uppercase tracking-marca text-tinta/60 underline underline-offset-4">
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
            <a href={linkWhatsapp} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 text-[13px] uppercase tracking-marca text-tinta/60 underline underline-offset-4">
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
