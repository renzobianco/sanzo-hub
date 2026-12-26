import { useEffect, useRef, useState, type RefObject } from "react";
import { trabarScroll } from "@/lib/scroll";

const CELU = "(max-width: 767.98px)";

/**
 * El armado a pantalla completa en el celu: traba la página, sigue el alto que deja libre el teclado (`--alto` y `--corre`)
 * y se cierra también con el "atrás" del celu. `alVolver` se llama cuando se cerró volviendo en el historial.
 */
export function useGuiado(ventana: RefObject<HTMLElement | null>, alVolver: () => void) {
  const [abierto, setAbierto] = useState(false);
  /** Ya se abrió una vez: la sección no puede volver a animarse (una animación con `transform` encierra lo `fixed`). */
  const [usado, setUsado] = useState(false);
  const [teclado, setTeclado] = useState(false);
  const estaAbierto = useRef(false);
  const volver = useRef(alVolver);
  volver.current = alVolver;

  const cerrar = () => {
    if (estaAbierto.current) history.back();
  };

  useEffect(() => {
    const el = ventana.current;
    if (!abierto || !el) return;
    const liberar = trabarScroll();
    const previo = document.activeElement as HTMLElement | null;
    el.focus({ preventScroll: true });

    const alPopstate = () => {
      estaAbierto.current = false;
      setAbierto(false);
      volver.current();
    };
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && cerrar();
    const celu = window.matchMedia(CELU);

    const vista = window.visualViewport;
    let entero = 0;
    let ancho = 0;
    const medir = () => {
      // Con la pantalla ampliada con dos dedos no se toca nada.
      if (!vista || vista.scale > 1.01) return;
      if (vista.width !== ancho) [ancho, entero] = [vista.width, 0];
      entero = Math.max(entero, vista.height);
      el.style.setProperty("--alto", `${vista.height}px`);
      el.style.setProperty("--corre", `${vista.offsetTop}px`);
      setTeclado(!!document.activeElement?.matches("input, textarea") && vista.height < entero * 0.78);
    };
    medir();

    window.addEventListener("popstate", alPopstate);
    window.addEventListener("keydown", alTeclear);
    celu.addEventListener("change", cerrar);
    vista?.addEventListener("resize", medir);
    vista?.addEventListener("scroll", medir);
    return () => {
      liberar();
      window.removeEventListener("popstate", alPopstate);
      window.removeEventListener("keydown", alTeclear);
      celu.removeEventListener("change", cerrar);
      vista?.removeEventListener("resize", medir);
      vista?.removeEventListener("scroll", medir);
      el.style.removeProperty("--alto");
      el.style.removeProperty("--corre");
      setTeclado(false);
      previo?.focus?.({ preventScroll: true });
    };
  }, [abierto, ventana]);

  return {
    abierto,
    usado,
    teclado,
    /** Devuelve false en la compu: ahí se arma en la página. */
    abrir() {
      if (!window.matchMedia(CELU).matches) return false;
      if (!estaAbierto.current) history.pushState(null, "", location.href);
      estaAbierto.current = true;
      setUsado(true);
      setAbierto(true);
      return true;
    },
    cerrar,
    /** Ya se sumó al carrito. `sigue`: se pasa a otra pieza, que cambia la dirección sola. */
    terminar(sigue: boolean) {
      if (!sigue) return cerrar();
      estaAbierto.current = false;
      setAbierto(false);
    },
  };
}
