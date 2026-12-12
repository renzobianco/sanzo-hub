import { Hero } from "@/components/Hero";
import { Cinta } from "@/components/Cinta";
import { SeccionKit } from "@/components/SeccionKit";
import { SeccionCombos } from "@/components/SeccionCombos";
import { SeccionManada } from "@/components/SeccionManada";
import { SeccionProductos } from "@/components/SeccionProductos";
import { SeccionClientes } from "@/components/SeccionClientes";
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
      {/* La tienda primero: kit, combos e individuales. */}
      <div>
        <SeccionKit />
        {/* Lo que más se vende, con el mismo peso: kit y 3x2 de chapitas; abajo el resto de los combos. */}
        <SeccionManada />
        <SeccionCombos />
        <SeccionResenasGoogle />
        <SeccionProductos />
      </div>
      <SeccionClientes />
      <SeccionResenas />
      <SeccionPreguntas />
    </>
  );
}
