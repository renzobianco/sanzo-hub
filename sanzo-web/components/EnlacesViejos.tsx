"use client";

import { useEffect } from "react";

const SECCIONES = ["kit", "kit-titulo", "combos", "combos-titulo", "manada-titulo", "productos", "productos-titulo", "talles", "resenas", "resenas-google", "clientes", "preguntas"];

/** Los productos vivían en la portada: los links ya compartidos (/#kit, /?combo=…#combos) siguen llevando a su lugar, ahora en /mascotas. */
export function EnlacesViejos() {
  useEffect(() => {
    const { hash, search } = location;
    if (SECCIONES.includes(hash.slice(1)) || new URLSearchParams(search).has("combo")) location.replace(`/mascotas${search}${hash}`);
  }, []);
  return null;
}
