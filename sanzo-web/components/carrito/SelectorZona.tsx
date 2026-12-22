"use client";

import { CuandoLlega } from "../CuandoLlega";
import { useState, type ReactNode } from "react";
import {
  cotizacion,
  envioInfo,
  esGBA,
  PROVINCIAS,
  provinciaPorCP,
  retiro,
  type Entrega,
  type TipoEntrega,
} from "@/data/envios";
import { zonaDeUbicacion } from "@/lib/carrito";
import { formatearPrecio } from "@/lib/formato";
import { useCarrito } from "./CarritoProvider";

const CORREO: TipoEntrega[] = ["domicilio", "sucursal"];

/**
 * Cotizador de envío, en dos pasos como en Tiendanube/Shopify (Santino, 2026-11-29):
 * 1. Código postal + "Calcular" (o, con "No sé mi código postal", la provincia). Una vez calculado queda
 *    resumido en "Envío a CP 1425 · AMBA — Cambiar".
 * 2. Una sola lista con circulitos: a domicilio, a sucursal y retiro gratis en CABA. La marcada es la que se cobra.
 *    El retiro se puede elegir sin poner el código postal; al elegirlo aparecen los puntos y los horarios.
 * En la ficha del producto (`elegir={false}`) solo se muestran los precios.
 */
export function SelectorZona({ elegir = true }: { elegir?: boolean }) {
  const { ubicacion, setUbicacion } = useCarrito();
  const zona = zonaDeUbicacion(ubicacion);
  const [editando, setEditando] = useState(!zona);
  const [cp, setCp] = useState(ubicacion.provincia ? "" : ubicacion.cp);
  const [porProvincia, setPorProvincia] = useState(!!ubicacion.provincia);
  const [error, setError] = useState(false);

  const calcular = () => {
    // La provincia no la pide este paso (solo el CP), pero el checkout la necesita para mostrar las
    // sucursales al elegir "retiro en sucursal": la completamos sola por el CP (Renzo, 2026-12-18, bug
    // reportado por una clienta de Córdoba que no podía elegir sucursal habiendo puesto solo su CP).
    const nueva = { ...ubicacion, provincia: provinciaPorCP(cp) ?? "", cp };
    const z = zonaDeUbicacion(nueva);
    if (!z) return setError(true);
    // El retiro es solo en CABA: si es de otra zona, no le sirve.
    if (z.id !== 1 && nueva.entrega === "retiro") nueva.entrega = "domicilio";
    setError(false);
    setUbicacion(nueva);
    setEditando(false);
  };
  const elegirProvincia = (provincia: string) => {
    const z = provincia ? zonaDeUbicacion({ ...ubicacion, provincia, cp: "" }) : null;
    const entrega = z && z.id !== 1 && ubicacion.entrega === "retiro" ? "domicilio" : ubicacion.entrega;
    setUbicacion({ ...ubicacion, provincia, cp: "", entrega });
    if (provincia) setEditando(false);
  };
  const entregar = (entrega: Entrega) =>
    setUbicacion({
      ...ubicacion,
      entrega,
      puntoRetiro:
        entrega === "retiro"
          ? (ubicacion.puntoRetiro ?? retiro.puntos[0].id)
          : ubicacion.puntoRetiro,
    });

  const destino = ubicacion.provincia
    ? ubicacion.provincia
    : `CP ${ubicacion.cp}`;
  const mostrarZona = zona && !editando;
  // Retiro gratis en CABA: se ofrece mientras no sepamos la zona o si es AMBA; al resto no le interesa.
  const ofrecerRetiro = retiro.activo && (!zona || zona.id === 1);

  return (
    <div className="space-y-3">
      <p className="text-[17px] font-normal">{envioInfo.tituloCotizador}</p>

      {mostrarZona ? (
        <div className="flex items-baseline justify-between gap-3 text-[14px]">
          <span>
            Envío a <span className="font-medium">{destino}</span>
            <span className="text-tinta/60"> · {zona.nombre}</span>
          </span>
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="shrink-0 text-[13px] text-marron underline underline-offset-2"
          >
            Cambiar
          </button>
        </div>
      ) : porProvincia ? (
        <div>
          <label
            htmlFor="zona-provincia"
            className="mb-1.5 block text-[13px] text-tinta/70"
          >
            Tu provincia
          </label>
          <select
            id="zona-provincia"
            className="campo cursor-pointer"
            value={ubicacion.provincia}
            onChange={(e) => elegirProvincia(e.target.value)}
          >
            <option value="">Elegí tu provincia</option>
            {PROVINCIAS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setPorProvincia(false)}
            className="mt-1.5 text-[13px] text-marron underline underline-offset-2"
          >
            Mejor pongo mi código postal
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            calcular();
          }}
        >
          <label
            htmlFor="zona-cp"
            className="mb-1.5 block text-[13px] text-tinta/70"
          >
            Tu código postal
          </label>
          <div className="flex gap-2">
            <input
              id="zona-cp"
              className="campo flex-1 uppercase placeholder:normal-case"
              inputMode="text"
              autoComplete="postal-code"
              maxLength={8}
              placeholder="Ej. 1425"
              value={cp}
              onChange={(e) => {
                setCp(e.target.value.trim().toUpperCase());
                setError(false);
              }}
              aria-invalid={error}
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-tinta px-4 text-[13px] tracking-marca text-crema"
            >
              CALCULAR
            </button>
          </div>
          {error && (
            <p className="mt-1.5 text-xs text-marron">
              Revisá el código postal (ej. 1425 o C1425ABC).
            </p>
          )}
          <button
            type="button"
            onClick={() => setPorProvincia(true)}
            className="mt-1.5 text-[13px] text-marron underline underline-offset-2"
          >
            No sé mi código postal
          </button>
        </form>
      )}

      {/* Provincia de Buenos Aires sin código postal del GBA: sale como Interior hasta que lo pongan. */}
      {mostrarZona &&
        ubicacion.provincia === "Buenos Aires" &&
        !esGBA(ubicacion.cp) && (
          <p className="text-xs text-marron">{envioInfo.avisoBuenosAires}</p>
        )}

      <CuandoLlega />

      <div
        className="divide-y divide-tinta/10 overflow-hidden rounded-xl border border-tinta/20 bg-crema/60"
        role={elegir ? "radiogroup" : undefined}
        aria-label="Cómo lo recibís"
      >
        {CORREO.map((valor) => {
          const precio = zona?.precio[valor];
          const activo = elegir && !!zona && ubicacion.entrega === valor;
          const op = envioInfo.opciones[valor];
          return (
            <Opcion
              key={valor}
              elegir={elegir && !!zona}
              activo={activo}
              apagada={!zona}
              onClick={() => entregar(valor)}
              titulo={op.titulo}
              bajada={`${op.bajada} · ${cotizacion.plazo}`}
              precio={
                !zona ? (
                  <span className="block max-w-[96px] text-right text-[12px] leading-tight text-tinta/55">
                    {envioInfo.sinCP}
                  </span>
                ) : precio == null ? (
                  "A cotizar"
                ) : (
                  formatearPrecio(precio)
                )
              }
            />
          );
        })}
        {ofrecerRetiro && (
          <Opcion
            elegir={elegir}
            activo={elegir && ubicacion.entrega === "retiro"}
            onClick={() => entregar("retiro")}
            titulo={retiro.texto}
            bajada={
              elegir
                ? retiro.bajada
                : retiro.puntos
                    .map((p) => p.direccion.replace(", CABA", ""))
                    .join(" o ")
            }
            precio={<span className="text-marron">Gratis</span>}
          >
            {elegir && ubicacion.entrega === "retiro" && (
              <div className="mt-3 space-y-2">
                <div
                  className="flex flex-wrap gap-2"
                  role="radiogroup"
                  aria-label="Dónde lo retirás"
                >
                  {retiro.puntos.map((p) => {
                    const on =
                      (ubicacion.puntoRetiro ?? retiro.puntos[0].id) === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={(e) => {
                          e.stopPropagation();
                          setUbicacion({ ...ubicacion, puntoRetiro: p.id });
                        }}
                        className={`rounded-lg border px-3 py-2 text-[13px] transition-colors ${on ? "border-tinta bg-lino/70" : "border-tinta/25"}`}
                      >
                        {p.direccion.replace(", CABA", "")}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[12.5px] leading-snug text-tinta/70">
                  {retiro.horarios}
                </p>
              </div>
            )}
          </Opcion>
        )}
      </div>
    </div>
  );
}

function Opcion({
  elegir,
  activo,
  apagada,
  onClick,
  titulo,
  bajada,
  precio,
  children,
}: {
  elegir: boolean;
  activo: boolean;
  apagada?: boolean;
  onClick: () => void;
  titulo: string;
  bajada: string;
  precio: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      role={elegir ? "radio" : undefined}
      aria-checked={elegir ? activo : undefined}
      aria-disabled={apagada || undefined}
      tabIndex={elegir ? 0 : -1}
      onClick={elegir ? onClick : undefined}
      onKeyDown={(e) => {
        if (
          elegir &&
          (e.key === " " || e.key === "Enter") &&
          e.target === e.currentTarget
        ) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`flex gap-3 px-3.5 py-3 text-left transition-colors ${elegir ? "cursor-pointer" : ""} ${
        activo
          ? "relative rounded-xl bg-crema shadow-[inset_0_0_0_1.5px_rgb(var(--tinta))]"
          : ""
      }`}
    >
      {elegir || apagada ? (
        <span
          aria-hidden="true"
          className={`mt-0.5 h-[18px] w-[18px] shrink-0 rounded-full border ${
            activo
              ? "border-tinta bg-tinta shadow-[inset_0_0_0_3.5px_rgb(var(--crema))]"
              : apagada
                ? "border-tinta/30"
                : "border-tinta/50"
          }`}
        />
      ) : null}
      <div className={`min-w-0 flex-1 ${apagada ? "opacity-50" : ""}`}>
        <span className="block text-[14.5px] leading-snug">{titulo}</span>
        <span className="mt-0.5 block text-[12.5px] leading-snug text-tinta/65">
          {bajada}
        </span>
        {children}
      </div>
      <div className="shrink-0 text-[14.5px]">{precio}</div>
    </div>
  );
}
