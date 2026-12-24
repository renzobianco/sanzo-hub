import { CierreIlustrado } from "@/components/CierreIlustrado";
import { EnlacesViejos } from "@/components/EnlacesViejos";
import { Puertas } from "@/components/Puertas";
import { metadatos } from "@/lib/metadatos";

export const metadata = metadatos("Sanzo | Accesorios para mascotas y grabados láser", "Sanzo Pets, accesorios para perros y gatos, y Sanzo Grabados, piezas con tu nombre, tu frase o tu foto. Envíos a todo el país.", "/");

// Inicio de Sanzo general: solo la entrada a cada marca, sin productos sueltos (Santi, 2026-12-22).
// Los productos, las fotos de clientes y las reseñas viven adentro de cada una.
export default function Inicio() {
  return (
    <>
      <EnlacesViejos />
      <Puertas />
      <CierreIlustrado />
    </>
  );
}
