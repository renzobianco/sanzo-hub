"use client";

import { usePathname } from "next/navigation";
import { marcaDe } from "@/data/inicio";
import { sitio } from "@/data/products";

/** La cuenta de Instagram de la parte de la web que están mirando: Sanzo en el inicio, Grabados en lo suyo y, en el resto (checkout, gracias…), Pets, que es la que se atiende (Santi, 2026-12-24). */
export function useInstagram() {
  const ruta = usePathname();
  const { instagram, instagramGrabados, instagramMadre } = sitio.redes;
  return ruta === "/" ? instagramMadre : marcaDe(ruta)?.href === "/grabados" ? instagramGrabados : instagram;
}
