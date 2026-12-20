import Image from "next/image";
import Link from "next/link";
import { marcas } from "@/data/marcas";

export function Encabezado() {
  const activas = marcas.filter((m) => !m.proximamente);
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b border-tinta/10 bg-crema/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
        <Link href="/" aria-label="sanzo, inicio">
          <Image src="/logo-sanzo-general.png" alt="sanzo" width={103} height={24} className="h-6 w-auto" priority />
        </Link>
        <nav className="flex gap-5 text-[11px] uppercase tracking-marca text-tinta/70">
          {activas.map((m) =>
            m.externo ? (
              <a key={m.id} href={m.href} className="py-2">
                {m.apellido}
              </a>
            ) : (
              <Link key={m.id} href={m.href} className="py-2">
                {m.apellido}
              </Link>
            ),
          )}
        </nav>
      </div>
    </header>
  );
}
