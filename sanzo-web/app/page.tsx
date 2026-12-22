import type { Metadata } from "next";
import { SliderInicio } from "@/components/SliderInicio";
import { NuestrosProductos } from "@/components/NuestrosProductos";
import { SeccionClientes } from "@/components/SeccionClientes";
import { NoTeLoPierdas } from "@/components/NoTeLoPierdas";

export const metadata: Metadata = {
  title: "sanzo",
  description: "Accesorios para mascotas, grabados con láser y gorras. Elegí qué buscás y hacelo tuyo.",
};

// Inicio de Sanzo general (Renzo, 2026-12-21): fotos corredizas, "Nuestros productos" con su "Ver más" y,
// abajo, Clientes (en vez del "Seguinos en Instagram" de la página de referencia) y "¡No te lo pierdas!".
// Lo que era el inicio (kit, combos, individuales, reseñas, preguntas) ahora está en /mascotas.
export default function Inicio() {
  return (
    <>
      <SliderInicio />
      <NuestrosProductos />
      <SeccionClientes />
      <NoTeLoPierdas />
    </>
  );
}
