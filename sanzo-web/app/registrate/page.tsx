import { CabezaApartado } from "@/components/CabezaApartado";
import { registro } from "@/data/inicio";
import { metadatos } from "@/lib/metadatos";

export const metadata = metadatos("Registrate | Sanzo", registro.texto, "/registrate");

// Todavía no hay cuentas (Renzo, 2026-12-22: "solamente poné ese botón"). Esta página lo avisa.
export default function Registrate() {
  return (
    <div className="pb-24">
      <CabezaApartado previa="Tu cuenta" titulo={registro.titulo} bajada={registro.texto} />
      <p className="text-center">
        <a href="/" className="btn-primario">
          Volver al inicio
        </a>
      </p>
    </div>
  );
}
