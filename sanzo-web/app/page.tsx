import type { Metadata } from "next";
import { EnlacesViejos } from "@/components/EnlacesViejos";
import { NoTeLoPierdas } from "@/components/NoTeLoPierdas";
import { Puertas } from "@/components/Puertas";

export const metadata: Metadata = {
  title: "sanzo",
  description: "Sanzo Pets, Sanzo Grabados y Sanzo 3D. Entrá al que buscás.",
};

// Inicio de Sanzo general: solo la entrada a cada marca, sin productos sueltos (Santi, 2026-12-22).
// Los productos, las fotos de clientes y las reseñas viven adentro de cada una.
export default function Inicio() {
  return (
    <>
      <EnlacesViejos />
      <Puertas />
      <NoTeLoPierdas />
    </>
  );
}
