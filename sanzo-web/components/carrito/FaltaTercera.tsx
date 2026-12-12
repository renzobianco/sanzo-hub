"use client";

import { chapita, ofertaChapita } from "@/data/products";
import { ahorroChapitas, chapitasEnCarrito, type LineaResuelta } from "@/lib/carrito";
import { useCarrito } from "./CarritoProvider";

/**
 * 3x2 de chapitas: con 2 (o 5, 8…) chapitas que pagan, la tercera sale gratis. Mucha gente se quedaba con 2
 * y después había que escribirle por WhatsApp para grabar la tercera; por eso no se puede seguir al pago
 * hasta personalizarla. Devuelve true si falta la tercera (las de regalo del kit no cuentan).
 */
export function faltaTerceraChapita(lineas: LineaResuelta[]) {
  if (!ofertaChapita.tresPorDos.activa || !chapita.disponible) return false;
  const pagan = chapitasEnCarrito(lineas) - ahorroChapitas(lineas).deRegalo;
  return pagan > 0 && pagan % 3 === 2;
}

/** Recuadro que traba el carrito / checkout hasta grabar la tercera chapita (gratis por el 3x2). */
export function FaltaTercera({ lineas }: { lineas: LineaResuelta[] }) {
  const { agregar, pedirGrabado } = useCarrito();
  if (!faltaTerceraChapita(lineas)) return null;
  const grabar = () => pedirGrabado((grabado, imagen, imagenAtras) => agregar(chapita.id, grabado, { abrir: false, imagen, imagenAtras }), "Tu 3ra chapita (gratis por el 3x2)");
  return (
    <div role="alert" className="space-y-3 border border-marron bg-marron/5 p-4 text-sm">
      <p className="font-medium text-tinta">Te falta personalizar tu 3ra chapita 🎁</p>
      <p className="text-tinta/80">Con el 3x2 la tercera es gratis. Elegí su forma y el nombre para poder seguir con la compra.</p>
      <button type="button" onClick={grabar} className="btn-primario w-full">
        Personalizar la 3ra chapita
      </button>
    </div>
  );
}
