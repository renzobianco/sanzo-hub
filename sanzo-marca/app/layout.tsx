import type { Metadata, Viewport } from "next";
import "./globals.css";
import { jost } from "./fuentes";
import { Encabezado } from "@/components/Encabezado";
import { Pie } from "@/components/Pie";
import { sitio } from "@/data/marcas";

export const metadata: Metadata = {
  title: "sanzo",
  description: sitio.bajada,
  openGraph: { title: "sanzo", description: sitio.bajada, type: "website", locale: "es_AR", siteName: "sanzo" },
};

export const viewport: Viewport = { themeColor: "#F4EDE3" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={jost.variable}>
      <body className="grano font-sans">
        <Encabezado />
        <main id="contenido">{children}</main>
        <Pie />
      </body>
    </html>
  );
}
