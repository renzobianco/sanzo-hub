"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { extraGrabado } from "@/data/grabados";
import { getProducto, ofertaChapita } from "@/data/products";
import { textosQr } from "@/data/qr";
import type { LineaCarrito } from "@/lib/carrito";
import { armarOpcion, elementosDe, extraPorElementos, leerOpcion, MAX_ATRAS, tipoChapita, validarGrabado, type Grabado } from "@/lib/chapita";
import { formatearPrecio } from "@/lib/formato";
import { linkQr, qrGuardados } from "@/lib/qr";
import { trabarScroll } from "@/lib/scroll";
import { IconoCerrar } from "../Iconos";
import { useCarrito } from "./CarritoProvider";

const esTelefono = (x: string) => /^[\d +-]+$/.test(x) && x.replace(/\D/g, "").length >= 8 && x.replace(/\D/g, "").length <= 13;

/**
 * Corregir una chapita que ya está en el carrito: la forma y los textos. Las imágenes, la letra y el tamaño quedan como estaban.
 * (Antes, para arreglar una letra había que borrarla y armarla de nuevo.)
 */
export function CambiarGrabado({ linea, nombre }: { linea: LineaCarrito; nombre?: string }) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const liberar = useRef<(() => void) | null>(null);
  const { cambiarOpcion } = useCarrito();
  const [g, setG] = useState<Grabado | null>(null);
  const [textos, setTextos] = useState(["", "", "", ""]);
  const [error, setError] = useState("");
  // Al guardar cambia la key de la línea y esto se desmonta antes del onClose: sin soltar acá, la página queda trabada.
  useEffect(() => () => liberar.current?.(), []);
  const producto = getProducto(linea.productoId);
  const leida = producto && leerOpcion(producto, linea.opcion);
  if (!producto || !leida) return null;

  function abrir() {
    const x = leida!.grabado;
    const atras = [x.atrasTexto, x.atrasTexto2, x.atrasTelefono].filter(Boolean) as string[];
    setG(x);
    setTextos([x.nombre, x.telefono, atras[0] ?? "", atras[1] ?? ""]);
    setError("");
    ref.current?.showModal();
    liberar.current = trabarScroll();
  }

  const nuevo = (): Grabado => {
    const [a, b, ...detras] = textos.map((x) => x.trim());
    const atras = detras.filter(Boolean);
    // Atrás, el último va como teléfono si lo es.
    const tel = esTelefono(atras[atras.length - 1] ?? "") ? atras.pop() : undefined;
    return { ...g!, nombre: a || b, telefono: a ? b : "", atrasTexto: atras[0], atrasTexto2: atras[1], atrasTelefono: tel };
  };
  const qr = g?.atrasQr ? qrGuardados().find((q) => q.codigo === g.atrasQr) : undefined;
  const opcion = g ? armarOpcion(leida.talle, nuevo()) : "";
  const cuantos = g ? elementosDe(armarOpcion("", nuevo())) : 0;
  const extra = extraPorElementos(cuantos);

  function guardar() {
    const mal = Object.values(validarGrabado(nuevo()))[0];
    if (mal) return setError(mal);
    ref.current?.close();
    cambiarOpcion(linea.key, opcion);
  }

  const campo = (i: number, etiqueta: string, tope: number) => (
    <input
      id={`${id}-${i}`}
      aria-label={etiqueta}
      placeholder={i % 2 ? "Otro texto (opcional)" : i === 0 ? "Su nombre" : "Tu teléfono o un texto"}
      className="campo"
      maxLength={tope}
      autoComplete="off"
      value={textos[i]}
      onChange={(e) => {
        setError("");
        setTextos((t) => t.map((x, n) => (n === i ? e.target.value : x)));
      }}
    />
  );
  const lado = (titulo: string, imagen: boolean, desde: number, tope: number) => (
    <fieldset className="mt-5">
      <legend className="text-[15px]">
        {titulo}
        {imagen && <span className="text-tinta/70"> · con tu imagen</span>}
      </legend>
      <div className="mt-2 grid gap-2">
        {campo(desde, titulo, tope)}
        {campo(desde + 1, `${titulo}, otro texto`, tope)}
      </div>
    </fieldset>
  );

  return (
    <>
      <button type="button" onClick={abrir} aria-label={`Cambiar ${nombre ?? "el grabado"}`} className="-my-2 py-2 text-[13px] text-marron underline underline-offset-4">
        Cambiar
      </button>
      <dialog
        ref={ref}
        aria-labelledby={`${id}-titulo`}
        onClose={() => {
          liberar.current?.();
          liberar.current = null;
        }}
        onClick={(e) => e.target === ref.current && ref.current.close()}
        className="mx-auto mb-0 mt-auto max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[1.25rem] bg-crema p-0 text-tinta backdrop:bg-tinta/50 sm:m-auto sm:rounded-[1.25rem]"
      >
        {g && (
          // Sin <form>: en el checkout quedaría adentro del formulario del pedido.
          <div
            className="p-5 pb-6"
            onKeyDown={(e) => {
              if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
              e.preventDefault();
              guardar();
            }}
          >
            <div className="flex items-center justify-between">
              <h2 id={`${id}-titulo`} className="text-xl">Cambiar la chapita</h2>
              <button type="button" onClick={() => ref.current?.close()} aria-label="Cerrar" className="-mr-2 p-2">
                <IconoCerrar />
              </button>
            </div>
            <ul aria-label="Forma" className="mt-4 grid grid-cols-4 gap-2">
              {[...ofertaChapita.tipos, ...(ofertaChapita.tipos.some((x) => x.id === leida.grabado.tipo) ? [] : [tipoChapita(leida.grabado.tipo)!])].filter((x) => !x.agotado || x.id === g.tipo).map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    aria-pressed={x.id === g.tipo}
                    onClick={() => setG({ ...g, tipo: x.id })}
                    className={`flex w-full flex-col items-center gap-1.5 rounded-[0.8rem] border px-1 py-2.5 text-[12px] ${x.id === g.tipo ? "border-tinta bg-lino" : "border-tinta/20"}`}
                  >
                    <span className="relative block h-10 w-full">
                      <Image src={x.recorte.src} alt="" fill sizes="80px" className="object-contain" />
                    </span>
                    {x.texto}
                  </button>
                </li>
              ))}
            </ul>
            {lado("Adelante", g.foto || !!g.imagen, 0, ofertaChapita.maxNombre)}
            {g.atrasQr ? (
              <p className="mt-5 text-[15px]">
                Atrás<span className="text-tinta/70"> · QR con tus datos</span>
                {qr && (
                  <a href={linkQr(qr.codigo, qr.clave)} target="_blank" rel="noopener noreferrer" className="block py-2 text-marron underline underline-offset-4">
                    {textosQr.gracias.boton}
                  </a>
                )}
              </p>
            ) : (
              lado("Atrás", !!(g.atrasFoto || g.atrasImagen), 2, MAX_ATRAS)
            )}
            {extra > 0 && (
              <p className="mt-3 text-[13px] text-tinta/75">
                Incluye {extraGrabado.incluidos} textos o imágenes. Con {cuantos}, suma {formatearPrecio(extra)}.
              </p>
            )}
            <p role="alert" className="mt-3 min-h-[1.25rem] text-[14px] text-marron">{error}</p>
            <button type="button" onClick={guardar} className="btn-primario mt-1 w-full">Guardar</button>
          </div>
        )}
      </dialog>
    </>
  );
}
