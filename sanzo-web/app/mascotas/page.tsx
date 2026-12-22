import type { Metadata } from "next";
import { Hero } from "@/components/Hero";
import { Cinta } from "@/components/Cinta";
import { Comparacion } from "@/components/Comparacion";
import { comparaciones } from "@/data/comparaciones";
import { SeccionTalles } from "@/components/SeccionTalles";
import { SeccionKit } from "@/components/SeccionKit";
import { SeccionCombos } from "@/components/SeccionCombos";
import { SeccionProductos } from "@/components/SeccionProductos";
import { SeccionClientes } from "@/components/SeccionClientes";
import { SeccionResenas } from "@/components/SeccionResenas";
import { SeccionPreguntas } from "@/components/SeccionPreguntas";
import { SeccionResenasGoogle } from "@/components/SeccionResenasGoogle";
import { traerResenasGoogle } from "@/lib/resenasGoogle";

// Las reseñas de Google se vuelven a pedir cada 6 h (lib/resenasGoogle.ts → CADA).
export const revalidate = 21600;

export const metadata: Metadata = { title: "Mascotas — sanzo" };

export default async function Mascotas() {
  const google = await traerResenasGoogle();
  return (
    <>
      <Hero google={google && { promedio: google.promedio, cantidad: google.cantidad }} />
      <Cinta />
      {/* La tienda primero: kit, combos e individuales. */}
      <div>
        <SeccionKit />
        <SeccionTalles />
        <SeccionCombos />
        <SeccionResenasGoogle />
        <SeccionProductos />
      </div>
      <Comparacion datos={comparaciones.arnes} />
      <SeccionClientes />
      <SeccionResenas />
      <SeccionPreguntas />
    </>
  );
}
