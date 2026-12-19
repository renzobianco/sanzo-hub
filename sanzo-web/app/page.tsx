import { Hero } from "@/components/Hero";
import { Cinta } from "@/components/Cinta";
import { SeccionKit } from "@/components/SeccionKit";
import { SeccionCombos } from "@/components/SeccionCombos";
import { SeccionProductos } from "@/components/SeccionProductos";
import { SeccionClientes } from "@/components/SeccionClientes";
import { SeccionComparacion } from "@/components/SeccionComparacion";
import { SeccionResenas } from "@/components/SeccionResenas";
import { SeccionPreguntas } from "@/components/SeccionPreguntas";
import { SeccionResenasGoogle } from "@/components/SeccionResenasGoogle";
import { traerResenasGoogle } from "@/lib/resenasGoogle";

// Las reseñas de Google se vuelven a pedir cada 6 h (lib/resenasGoogle.ts → CADA).
export const revalidate = 21600;

export default async function Inicio() {
  const google = await traerResenasGoogle();
  return (
    <>
      <Hero google={google && { promedio: google.promedio, cantidad: google.cantidad }} />
      <Cinta />
      {/* La tienda primero. Combos arriba (el Manada, de chapitas, es lo más vendido: Santino 2026-12-19), después kit e individuales. */}
      <div>
        <SeccionCombos />
        <SeccionComparacion />
        <SeccionKit />
        <SeccionResenasGoogle />
        <SeccionProductos />
      </div>
      <SeccionClientes />
      <SeccionResenas />
      <SeccionPreguntas />
    </>
  );
}
