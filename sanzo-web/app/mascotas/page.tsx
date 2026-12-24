import { Hero } from "@/components/Hero";
import { CierreIlustrado } from "@/components/CierreIlustrado";
import { Cinta } from "@/components/Cinta";
import { SeccionTalles } from "@/components/SeccionTalles";
import { SeccionKit } from "@/components/SeccionKit";
import { SeccionCombos } from "@/components/SeccionCombos";
import { SeccionProductos } from "@/components/SeccionProductos";
import { SeccionClientes } from "@/components/SeccionClientes";
import { SeccionResenas } from "@/components/SeccionResenas";
import { SeccionPreguntas } from "@/components/SeccionPreguntas";
import { SeccionResenasGoogle } from "@/components/SeccionResenasGoogle";
import { traerResenasGoogle } from "@/lib/resenasGoogle";
import { metadatos } from "@/lib/metadatos";

// Las reseñas de Google se vuelven a pedir cada 6 h (lib/resenasGoogle.ts → CADA).
export const revalidate = 21600;

export const metadata = metadatos("Sanzo Pets | Arnés, correa, collar y más para tu mascota", "Arnés, correa, collar, moño, bandana y porta bolsitas que combinan. Elegí el kit, un combo o cada pieza, con el nombre de tu mascota.", "/mascotas", "pets");

export default async function Mascotas() {
  const google = await traerResenasGoogle();
  return (
    <>
      <Hero google={google && { promedio: google.promedio, cantidad: google.cantidad }} />
      <Cinta />
      {/* La tienda primero: kit, combos e individuales. */}
      <div>
        <SeccionKit />
        <SeccionCombos />
        <SeccionResenasGoogle />
        <SeccionProductos />
        {/* El talle, abajo de todo lo que se compra; "arnés o solo collar" va adentro de cada producto (Santi, 2026-12-23). */}
        <SeccionTalles />
      </div>
      <SeccionClientes />
      <SeccionResenas />
      <SeccionPreguntas />
      <CierreIlustrado />
    </>
  );
}
