import Image from "next/image";
import { sitio } from "@/data/marcas";

export function Pie() {
  const links = [
    { href: `https://www.instagram.com/${sitio.instagram}`, texto: `@${sitio.instagram}` },
    { href: sitio.tiktok, texto: "TikTok" },
    { href: `https://wa.me/${sitio.whatsapp}`, texto: sitio.whatsappVisible },
  ];
  return (
    <footer className="bg-lino px-5 pb-12 pt-16 text-tinta">
      <div className="mx-auto max-w-6xl">
        <Image src="/logo-sanzo-general.png" alt="sanzo" width={137} height={32} className="h-8 w-auto" />
        <p className="mt-4 max-w-xs text-sm text-tinta/70">{sitio.bajada}</p>
        <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[12px] uppercase tracking-marca text-tinta/80">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} target="_blank" rel="noreferrer" className="inline-block py-1">
                {l.texto}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-12 text-[11px] tracking-marca text-tinta/40">© {new Date().getFullYear()} sanzo</p>
      </div>
    </footer>
  );
}
