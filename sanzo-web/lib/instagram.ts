"use client";

import { usePathname } from "next/navigation";
import { marcaDe } from "@/data/inicio";
import { sitio } from "@/data/products";

/** La cuenta de Instagram de la parte de la web que están mirando: Pets, Grabados o, en el resto, la de Sanzo (Santi, 2026-12-24). */
export function useInstagram() {
  const marca = marcaDe(usePathname())?.href;
  const { instagram, instagramGrabados, instagramMadre } = sitio.redes;
  return marca === "/mascotas" ? instagram : marca === "/grabados" ? instagramGrabados : instagramMadre;
}
