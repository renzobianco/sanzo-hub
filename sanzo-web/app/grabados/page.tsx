import { GaleriaGrabados } from "@/components/tresd/GaleriaGrabados";
import { metadatos } from "@/lib/metadatos";

export const metadata = metadatos("Sanzo Grabados | Chapitas y piezas personalizadas", "Chapitas, termos, vasos, tablas, cuchillos, bombillas y pulseras grabadas con láser. Escribí tu texto o subí tu foto y mirá cómo queda.", "/grabados", "grabados");

export default function Grabados() {
  return <GaleriaGrabados />;
}
