"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Logo } from "./Logo";
import { Buscador } from "./Buscador";
import { IconoBolsa, IconoCerrar, IconoLupa, IconoMenu, IconoPersona } from "./Iconos";
import { useCarrito } from "./carrito/CarritoProvider";

import { usePathname } from "next/navigation";
import { menu as MENU, registro } from "@/data/inicio";
import { BarraMarcas } from "./BarraMarcas";

export function Header({ hayLogo }: { hayLogo: boolean }) {
  const { totales, abrir, listo } = useCarrito();
  const [menu, setMenu] = useState(false);
  const [busca, setBusca] = useState(false);
  const ruta = usePathname();
  const LINKS = MENU.filter((l) => !l.soloEn || l.soloEn.includes(ruta));
  // Se esconde al bajar y vuelve al subir (como en las apps); con sombra apenas te movés.
  const [oculto, setOculto] = useState(false);
  const [movido, setMovido] = useState(false);
  useEffect(() => {
    let ultimo = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setMovido(y > 8);
      if (Math.abs(y - ultimo) > 6) {
        // En el celu, mientras la pieza en 3D está fija arriba (`data-fija`), no vuelve: la tapaba.
        const caja = window.innerWidth < 768 ? document.querySelector("[data-fija]")?.parentElement?.getBoundingClientRect() : undefined;
        setOculto(y > 320 && (y > ultimo || (!!caja && caja.top < 100 && caja.bottom > window.innerHeight * 0.44)));
      }
      ultimo = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // La bolsa salta cuando se agrega algo.
  const [salto, setSalto] = useState(false);
  const previo = useRef(0);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menu]);

  const cantidad = listo ? totales.unidades : 0;

  useEffect(() => {
    if (cantidad > previo.current && previo.current >= 0 && listo) {
      setSalto(true);
      const t = setTimeout(() => setSalto(false), 700);
      previo.current = cantidad;
      return () => clearTimeout(t);
    }
    previo.current = cantidad;
  }, [cantidad, listo]);

  return (
    <header
      className={`sticky top-0 z-40 bg-crema/85 backdrop-blur-xl transition-[transform,box-shadow,border-color] duration-500 ease-suave ${
        oculto && !menu ? "-translate-y-full" : "translate-y-0"
      } ${movido ? "shadow-[0_8px_30px_-12px_rgb(var(--tinta)/0.18)]" : ""}`}
    >
      <BarraMarcas />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 md:px-8">
        <div className="-ml-2 flex md:hidden">
        <button
          type="button"
          className="p-2"
          aria-label={menu ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menu}
          aria-controls="menu-mobile"
          onClick={() => setMenu((m) => !m)}
        >
          {menu ? <IconoCerrar /> : <IconoMenu />}
        </button>
        {/* En el celu, la lupa va del lado del menú: del otro ya están la cuenta y la bolsa. */}
        <button type="button" className="p-2" aria-label="Buscar" onClick={() => setBusca(true)}>
          <IconoLupa />
        </button>
        </div>

        <Link href="/" aria-label="sanzo: inicio" className="absolute left-1/2 -translate-x-1/2">
          <Logo hayLogo={hayLogo} />
        </Link>

        <nav aria-label="Principal" className="hidden md:block">
          <ul className="flex items-center gap-4 lg:gap-9">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={ruta === l.href ? "page" : undefined}
                  className="group relative whitespace-nowrap text-[11px] uppercase tracking-[0.06em] lg:text-[12px] lg:tracking-[0.16em] text-tinta/80 transition-colors hover:text-marron aria-[current=page]:text-tinta"
                >
                  {l.label}
                  <span aria-hidden="true" className={`absolute -bottom-1.5 left-0 h-px w-full origin-left bg-marron transition-transform duration-500 ease-suave group-hover:scale-x-100 ${ruta === l.href ? "scale-x-100" : "scale-x-0"}`} />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="-mr-2 flex items-center gap-1 md:gap-4">
        <button type="button" onClick={() => setBusca(true)} className="hidden items-center gap-1.5 p-2 text-[12px] uppercase tracking-marca text-tinta/80 transition-colors hover:text-marron md:flex">
          <IconoLupa />
          <span className="max-lg:sr-only">Buscar</span>
        </button>
        {/* Registrate (Renzo, 2026-12-22): todavía sin cuentas, lleva a /registrate que lo avisa. */}
        <Link href="/registrate" aria-label={registro.boton} className="flex items-center gap-1.5 p-2 text-[12px] uppercase tracking-marca text-tinta/80 transition-colors hover:text-marron" >
          <IconoPersona />
          <span className="hidden lg:inline">{registro.boton}</span>
        </Link>
        <button
          type="button"
          onClick={abrir}
          className={`relative p-2 transition-colors hover:text-marron ${salto ? "animate-salto" : ""}`}
          aria-label={`Abrir carrito, ${cantidad} ${cantidad === 1 ? "producto" : "productos"}`}
        >
          <IconoBolsa />
          {cantidad > 0 && (
            <span key={cantidad} className="absolute right-0 top-0.5 flex h-[18px] min-w-[18px] animate-pop items-center justify-center rounded-full bg-marron px-1 text-[10px] font-normal text-crema">
              {cantidad}
            </span>
          )}
        </button>
        </div>
      </div>
      <div aria-hidden="true" className="h-px bg-tinta" />
      <Buscador abierto={busca} onCerrar={() => setBusca(false)} />

      <nav
        id="menu-mobile"
        aria-label="Principal mobile"
        className={`overflow-hidden border-tinta/10 bg-crema transition-[max-height] duration-500 md:hidden ${
          menu ? "max-h-96 border-t" : "max-h-0"
        }`}
        inert={!menu}
      >
        <ul className="flex flex-col px-4 py-4">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={l.href}
                onClick={() => setMenu(false)}
                aria-current={ruta === l.href ? "page" : undefined}
                className="block py-3 text-sm uppercase tracking-marca text-tinta/85 aria-[current=page]:text-marron"
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
