import { Hero } from "@/components/Hero";
import { Cinta } from "@/components/Cinta";
import { SeccionKit } from "@/components/SeccionKit";
import { SeccionCombos } from "@/components/SeccionCombos";
import { SeccionProductos } from "@/components/SeccionProductos";
import { SeccionClientes } from "@/components/SeccionClientes";
import { SeccionResenas } from "@/components/SeccionResenas";
import { SeccionPreguntas } from "@/components/SeccionPreguntas";
import { InsigniaGoogle, SeccionResenasGoogle } from "@/components/SeccionResenasGoogle";

// Las reseñas de Google se vuelven a pedir cada 6 h (lib/resenasGoogle.ts → CADA).
export const revalidate = 21600;

export default function Inicio() {
  return (
    <>
      <Hero />
      <Cinta />
      {/* La tienda primero: kit, combos e individuales. */}
      <div>
        <SeccionKit />
        <SeccionCombos />
        <SeccionResenasGoogle />
        <SeccionProductos />
      </div>
      <SeccionClientes valoracion={<InsigniaGoogle />} />
      <SeccionResenas />
      <SeccionPreguntas />
    </>
  );
}
