import { CierreIlustrado } from "@/components/CierreIlustrado";
import { GaleriaGrabados } from "@/components/tresd/GaleriaGrabados";
import { metadatos } from "@/lib/metadatos";

export const metadata = metadatos("Sanzo Grabados | Chapitas y piezas personalizadas", "Chapitas, termos, mates, vasos, tablas, cuchillos, bombillas y pulseras grabadas con láser. Escribí tu texto o subí tu foto y mirá cómo queda.", "/grabados", "grabados");

const uno = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export default async function Grabados({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  return (
    <>
      <GaleriaGrabados enPrueba={process.env.VERCEL_ENV !== "production"} inicial={{ pieza: uno(q.pieza), cuantas: uno(q.cuantas) }} />
      <CierreIlustrado />
    </>
  );
}
