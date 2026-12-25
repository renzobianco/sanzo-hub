"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef } from "react";
import { useCarrito } from "./CarritoProvider";
import { SelectorZona } from "./SelectorZona";
import { SugerenciaComboGrabado } from "./SugerenciaComboGrabado";
import { SugerenciaMateBombilla } from "./SugerenciaMateBombilla";
import { AvisoArmado, ItemSugerencia, SugerenciaManada } from "./SugerenciasPromo";
import type { Sugerencia } from "@/lib/promos";
import { Personalizar } from "../personalizar/Personalizar";
import { esPersonalizable } from "@/lib/personalizacion";
import { IconoCerrar, IconoMas, IconoMenos } from "../Iconos";
import { PrecioLinea } from "@/components/carrito/PrecioLinea";
import { CambiarGrabado } from "@/components/carrito/CambiarGrabado";
import { LineaManada } from "@/components/carrito/LineaManada";
import { FaltaTercera, faltaTerceraChapita } from "@/components/carrito/FaltaTercera";
import { MiniaturaLinea } from "@/components/carrito/MiniaturaLinea";
import { detalleEnvio, formatearPrecio, textoEnvio } from "@/lib/formato";
import { ahorroChapitas, ahorroTotal, chapitasEnCarrito, MAX_CANTIDAD, precioDeLinea } from "@/lib/carrito";
import { opcionParaVer, textoOpcion } from "@/lib/combos";
import { chapita, ofertaChapita } from "@/data/products";
import { esChapita, regaloKitVigente } from "@/lib/chapita";
import { textoPersonalizacion } from "@/lib/personalizacion";
import { trabarScroll } from "@/lib/scroll";
import { totalTransferencia, transferenciaLista } from "@/lib/transferencia";
import { transferencia } from "@/data/products";

export function CarritoDrawer() {
  const { abierto, cerrar, totales, cambiarCantidad, quitar, deshacer, personalizar, agregar, pedirGrabado } = useCarrito();
  const botonCerrar = useRef<HTMLButtonElement>(null);
  const { lineas, subtotal, descuentos, envio, total, contieneKit, faltaParaGratis } = totales;
  // Cada línea muestra lo que paga de verdad (con el precio de lista tachado si ahorra).
  const chapitas = ahorroChapitas(lineas);
  const ahorra = ahorroTotal(totales);
  // Saca del carrito las chapitas que forman el Combo Manada (las sueltas quedan).
  const quitarManada = () => quitar(Object.fromEntries(lineas.map((l) => [l.key, chapitas.reparto[l.key]?.enManada ?? 0])));
  // Nombre del combo que arma esa pieza (para la etiquetita en la línea).
  // Cada combo a medio armar va debajo del primer producto del carrito que lo empieza (uno por producto).
  const sugerenciaDe = new Map<string, Sugerencia>();
  const mostradas = new Set<string>();
  for (const l of lineas) {
    const s = totales.sugerencias.find(
      (x) => !mostradas.has(x.promoId) && (x.tiene.some((p) => p.id === l.productoId) || !!x.desde?.some((c) => c.id === l.productoId)),
    );
    if (s) {
      mostradas.add(s.promoId);
      sugerenciaDe.set(l.key, s);
    }
  }
  // 3x2 en chapitas: con 1 o 2 sueltas (o 4, 5…) muestra el recuadro del Combo Manada para sumar otra.
  const primeraChapita = lineas.find((l) => esChapita(l.productoId))?.key;
  // Las de regalo del Black Friday no cuentan para el 3x2.
  const chapitasSueltas = ofertaChapita.tresPorDos.activa ? (chapitasEnCarrito(lineas) - chapitas.deRegalo) % 3 : 0;
  // Va debajo de la primera chapita que se ve suelta (las del trío van juntas en la línea del Combo Manada).
  const chapitaConSugerencia = lineas.find((l) => esChapita(l.productoId) && precioDeLinea(l, chapitas).cantidad > 0)?.key;
  // Black Friday: una chapita de regalo por kit. Cada chapita lleva su grabado, así que no se suma sola en blanco:
  // al tocar "+" en el kit se abre el grabado, y si igual faltan (canceló), debajo del kit hay un aviso para grabarlas.
  const regaloKit = chapita.disponible && regaloKitVigente();
  const kits = lineas.filter((l) => l.producto.tipo === "kit").reduce((s, l) => s + l.cantidad, 0);
  const faltanRegalo = regaloKit ? Math.max(0, kits - chapitasEnCarrito(lineas)) : 0;
  const primerKit = lineas.find((l) => l.producto.tipo === "kit")?.key;
  const grabarRegalo = () =>
    pedirGrabado((grabado, imagen, imagenAtras) => agregar(chapita.id, grabado, { abrir: false, imagen, imagenAtras, precioMeta: 0 }), "Chapita de regalo del kit");
  const sumarUno = (l: (typeof lineas)[number]) => {
    cambiarCantidad(l.key, l.cantidad + 1);
    // Un kit más sin su chapita: se graba ya.
    if (l.producto.tipo === "kit" && regaloKit && chapitasEnCarrito(lineas) < kits + 1) grabarRegalo();
  };
  // Las chapitas no llevan la etiqueta: su precio ya dice cuánto ahorran.
  const enCombo = (id: string) => (esChapita(id) ? undefined : descuentos.find((d) => d.piezas.includes(id))?.texto.replace(/ × \d+$/, ""));

  useEffect(() => {
    if (!abierto) return;
    const previo = document.activeElement as HTMLElement | null;
    botonCerrar.current?.focus();
    const liberar = trabarScroll();
    // Con el editor de personalización abierto, Escape cierra solo el editor.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && cerrar();
    window.addEventListener("keydown", onKey);
    return () => {
      liberar();
      window.removeEventListener("keydown", onKey);
      previo?.focus?.();
    };
  }, [abierto, cerrar]);

  return (
    <div className={`fixed inset-0 z-50 ${abierto ? "" : "pointer-events-none"}`} inert={!abierto}>
      <div
        className={`absolute inset-0 bg-tinta/40 transition-opacity duration-500 ${abierto ? "opacity-100" : "opacity-0"}`}
        onClick={cerrar}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="carrito-titulo"
        className={`absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-crema transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          abierto ? "translate-x-0 shadow-2xl" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-tinta/10 px-5 py-4">
          <h2 id="carrito-titulo" className="text-sm uppercase tracking-marca">
            Tu carrito
          </h2>
          <button ref={botonCerrar} type="button" onClick={cerrar} className="-mr-2 p-2" aria-label="Cerrar carrito">
            <IconoCerrar />
          </button>
        </div>

        {deshacer && (
          <p role="status" className="flex animate-entrada items-center justify-between gap-3 bg-tinta px-5 py-2.5 text-[14px] text-crema">
            Lo sacaste del carrito.
            <button type="button" onClick={deshacer} className="-my-1 py-1.5 underline underline-offset-4">
              Deshacer
            </button>
          </p>
        )}
        {lineas.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-6 px-8 text-center">
            <p className="text-lg font-light">Todavía no agregaste nada.</p>
            <Link href="/mascotas#kit" onClick={cerrar} className="btn-borde">
              Ver el kit
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5">
            <AvisoArmado />
            <ul className="divide-y divide-tinta/10">
              {lineas.map((l) => {
                const precio = precioDeLinea(l, chapitas);
                return (
                <Fragment key={l.key}>
                {chapitas.agrupadas && l.key === primeraChapita && (
                  <li className="py-5">
                    <LineaManada lineas={lineas} ch={chapitas} onQuitar={quitarManada} />
                  </li>
                )}
                {precio.cantidad > 0 && (
                <li className="py-5">
                  <div className="flex gap-4">
                  <MiniaturaLinea producto={l.producto} opcion={l.opcion} propia={l.miniatura} />
                  <div className="flex flex-1 flex-col">
                    <div className="flex justify-between gap-3">
                      <div>
                        <p className="text-[15px] font-normal">{l.producto.nombre}</p>
                        {l.opcion && <p className="text-sm text-tinta/70">{opcionParaVer(textoOpcion(l.producto, l.opcion))}</p>}
                        <CambiarGrabado linea={l} />
                        {chapitas.mitadKey === l.key && <p className="mt-1 text-[13px] text-marron">{ofertaChapita.extraManada.aviso}</p>}
                        {enCombo(l.productoId) && (
                          <p className="mt-1 inline-block rounded-full bg-tinta px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-crema">
                            {enCombo(l.productoId)}
                          </p>
                        )}
                        {esPersonalizable(l.producto) ? (
                          <div className="mt-1.5">
                            <Personalizar
                              producto={l.producto}
                              valor={l.personalizacion}
                              onCambio={(p) => personalizar(l.key, p)}
                              enCarrito
                            />
                          </div>
                        ) : (
                          l.personalizacion && <p className="text-sm text-marron">{textoPersonalizacion(l.personalizacion)}</p>
                        )}
                      </div>
                      <PrecioLinea lista={precio.lista} paga={precio.paga} />
                    </div>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="flex items-center border border-tinta/25">
                        <button
                          type="button"
                          className="p-2 disabled:opacity-30"
                          onClick={() => (l.cantidad > 1 ? cambiarCantidad(l.key, l.cantidad - 1) : quitar({ [l.key]: 1 }))}
                          aria-label={`Restar una unidad de ${l.producto.nombre}`}
                        >
                          <IconoMenos />
                        </button>
                        <span className="w-8 text-center text-sm" aria-live="polite">
                          {precio.cantidad}
                        </span>
                        <button
                          type="button"
                          className="p-2 disabled:opacity-30"
                          disabled={l.cantidad >= MAX_CANTIDAD}
                          onClick={() => sumarUno(l)}
                          aria-label={`Sumar una unidad de ${l.producto.nombre}`}
                        >
                          <IconoMas />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => quitar({ [l.key]: precio.cantidad })}
                        className="text-xs uppercase tracking-marca text-tinta/70 underline-offset-4 hover:underline"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                  </div>
                  {faltanRegalo > 0 && l.key === primerKit && (
                    <div className="mt-4 animate-entrada rounded-[0.8rem] bg-lino p-4">
                      <p className="text-[13px] uppercase tracking-[0.14em]">Chapita de regalo con cada kit</p>
                      <p className="mt-2 text-sm text-tinta/75">
                        {faltanRegalo > 1 ? `Te faltan ${faltanRegalo} chapitas de regalo.` : "Te falta 1 chapita de regalo."} Elegí el grabado y es gratis.
                      </p>
                      <button type="button" onClick={grabarRegalo} className="btn-borde mt-3 w-full py-3 text-[11px]">
                        Grabar chapita · Gratis
                      </button>
                    </div>
                  )}
                  {sugerenciaDe.has(l.key) && <ItemSugerencia sugerencia={sugerenciaDe.get(l.key)!} />}
                  {totales.sugerenciaMate?.key === l.key && <SugerenciaMateBombilla sugerencia={totales.sugerenciaMate} linea={l} />}
                  {totales.sugerenciasGrabados.filter((s) => s.key === l.key).map((s) => <SugerenciaComboGrabado key={s.combo} sugerencia={s} />)}
                  {chapitasSueltas > 0 && l.key === chapitaConSugerencia && <SugerenciaManada sueltas={chapitasSueltas} />}
                </li>
                )}
                </Fragment>
                );
              })}
            </ul>
            {/* El cotizador va debajo de los productos (se desplaza con ellos): fijo abajo tapaba el carrito en el celu. */}
            {envio.tipo !== "gratis" && (
              <div className="border-t border-tinta/10 py-5">
                <SelectorZona />
              </div>
            )}
            </div>

            {/* Fijo abajo solo lo corto: totales y el botón, para que se vean los productos. */}
            <div className="space-y-3 border-t border-tinta/10 bg-lino/50 px-5 pb-5 pt-4">
              {faltaParaGratis !== null && (
                <p className="text-sm text-marron">
                  Te faltan {formatearPrecio(faltaParaGratis)} para el envío gratis.
                </p>
              )}
              <dl className="space-y-1.5 text-[15px]">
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
                <div className="flex justify-between gap-3">
                  <dt>
                    Envío
                    {envio.tipo === "gratis" && (
                      <span className="text-tinta/70"> · {contieneKit ? "con el kit completo" : "por monto"}</span>
                    )}
                    {detalleEnvio(envio) && <span className="text-tinta/70"> · {detalleEnvio(envio)}</span>}
                  </dt>
                  <dd className={`shrink-0 ${envio.tipo === "gratis" || envio.tipo === "retiro" ? "text-marron" : ""}`}>{textoEnvio(envio)}</dd>
                </div>
                <div className="flex justify-between border-t border-tinta/15 pt-2.5 text-lg">
                  <dt>Total</dt>
                  <dd>
                    {formatearPrecio(total)}
                    {(envio.tipo === "cotizar" || envio.tipo === "sin-zona") && (
                      <span className="block text-right text-xs text-tinta/70">+ envío</span>
                    )}
                  </dd>
                </div>
                {/* Transferencia: deja más que Mercado Pago (no hay comisión), así que se muestra el precio con el descuento. */}
                {transferenciaLista() && (
                  <div className="flex justify-between gap-3 rounded-lg bg-crema/70 px-3 py-2 text-[14px] text-marron">
                    <dt>Pagando por transferencia</dt>
                    <dd className="shrink-0 font-medium">
                      {envio.tipo === "cotizar" || envio.tipo === "sin-zona" ? `${Math.round(transferencia.descuento * 100)}% menos` : formatearPrecio(totalTransferencia({ total }))}
                    </dd>
                  </div>
                )}
              </dl>
              {/* 3x2 con 2 chapitas: no deja seguir hasta grabar la tercera (gratis). */}
              {faltaTerceraChapita(lineas) ? (
                <FaltaTercera lineas={lineas} />
              ) : (
                <Link href="/checkout" onClick={cerrar} className="btn-primario w-full">
                  Finalizar compra
                </Link>
              )}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
