import { useEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { trabarScroll } from "@/lib/scroll";

const CELU = "(max-width: 767.98px)";
const CAMPO = "input:not([type=file]), textarea";

/**
 * Deja la página quieta de verdad. En el iPhone no alcanza con `overflow: hidden`: con el teclado abierto Safari igual la desliza
 * (Renzo, 2026-12-26), así que se fija el body donde estaba. Devuelve la función que lo suelta.
 */
function fijarPagina() {
  const y = window.scrollY;
  const { style } = document.body;
  const antes = { position: style.position, top: style.top, width: style.width };
  Object.assign(style, { position: "fixed", top: `${-y}px`, width: "100%" });
  return () => {
    Object.assign(style, antes);
    window.scrollTo({ top: y, behavior: "instant" });
  };
}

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
  /** Se abrió junto con la pieza ("Personalizar"): al salir se vuelve a donde estaba, no a la página de la pieza. */
  const directo = useRef(false);
  const volver = useRef(alVolver);
  volver.current = alVolver;

  const cerrar = () => {
    if (estaAbierto.current) history.back();
  };

  useEffect(() => {
    const el = ventana.current;
    if (!abierto || !el) return;
    const liberar = trabarScroll();
    const soltar = fijarPagina();
    const previo = document.activeElement as HTMLElement | null;
    el.focus({ preventScroll: true });

    const alPopstate = () => {
      estaAbierto.current = false;
      setAbierto(false);
      if (!directo.current) volver.current();
    };
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && !document.querySelector("dialog[open]") && cerrar();
    const celu = window.matchMedia(CELU);
    // Al pasar a pantalla ancha sigue en la página, con lo mismo a la vista.
    const alEnsanchar = () => {
      if (!directo.current) return cerrar();
      estaAbierto.current = false;
      setAbierto(false);
    };

    const vista = window.visualViewport;
    let entero = 0;
    let ancho = 0;
    /** El alto que quedó libre la última vez que se abrió el teclado. */
    let conTeclado = 0;
    let espera = 0;
    /** El campo donde escriben, siempre a la vista adentro de su recuadro (sin `scrollIntoView`, que mueve la página). */
    const mostrarCampo = () => {
      const campo = document.activeElement;
      const caja = campo?.matches(CAMPO) && campo.closest("[data-desliza]");
      if (!caja) return;
      const [c, r] = [campo!.getBoundingClientRect(), caja.getBoundingClientRect()];
      if (c.bottom > r.bottom - 8) caja.scrollTop += c.bottom - r.bottom + 8;
      else if (c.top < r.top + 28) caja.scrollTop -= r.top + 28 - c.top;
    };
    const medir = () => {
      // Con la pantalla ampliada con dos dedos no se toca nada.
      if (!vista || vista.scale > 1.01) return;
      if (vista.width !== ancho) [ancho, entero] = [vista.width, 0];
      entero = Math.max(entero, vista.height);
      el.style.setProperty("--alto", `${vista.height}px`);
      el.style.setProperty("--corre", `${vista.offsetTop}px`);
      const hay = !!document.activeElement?.matches(CAMPO) && vista.height < entero * 0.78;
      if (hay) conTeclado = vista.height;
      setTeclado(hay);
      if (hay) requestAnimationFrame(mostrarCampo);
    };
    // Safari corre la pantalla para mostrar el campo que va a tapar el teclado. Para que no haga falta, al tocarlo se achica todo antes
    // de que el teclado suba, y por un instante el campo "está" arriba de todo, así no tiene nada para correr.
    const alEntrar = (e: FocusEvent) => {
      const campo = e.target as HTMLElement;
      if (!vista || !campo.matches(CAMPO)) return;
      const transform = campo.style.transform;
      campo.style.transform = "translateY(-2000px)";
      el.style.setProperty("--alto", `${Math.min(vista.height, conTeclado || entero * 0.5)}px`);
      flushSync(() => setTeclado(true));
      requestAnimationFrame(() => {
        campo.style.transform = transform;
        mostrarCampo();
      });
      // Si no se abrió ninguno (teclado aparte), vuelve al alto de verdad.
      window.clearTimeout(espera);
      espera = window.setTimeout(medir, 700);
    };
    const alSalir = () => {
      window.clearTimeout(espera);
      espera = window.setTimeout(medir, 120);
    };
    // Si igual la corrió, vuelve.
    const alCorrerse = () => window.scrollY !== 0 && window.scrollTo({ top: 0, behavior: "instant" });
    // El dedo no arrastra la pantalla: solo se desliza el recuadro que tenga más para mostrar.
    let desdeY = 0;
    const apoya = (e: TouchEvent) => (desdeY = e.touches[0].clientY);
    const arrastra = (e: TouchEvent) => {
      if (e.touches.length > 1 || !e.cancelable) return;
      const baja = desdeY - e.touches[0].clientY;
      const caja = (e.target as Element).closest?.("[data-desliza]");
      const queda = !caja ? 0 : baja > 0 ? caja.scrollHeight - caja.clientHeight - caja.scrollTop : caja.scrollTop;
      if (queda < 1) e.preventDefault();
    };
    medir();

    el.addEventListener("focusin", alEntrar);
    el.addEventListener("focusout", alSalir);
    el.addEventListener("touchstart", apoya, { passive: true });
    el.addEventListener("touchmove", arrastra, { passive: false });
    window.addEventListener("scroll", alCorrerse);
    window.addEventListener("popstate", alPopstate);
    window.addEventListener("keydown", alTeclear);
    celu.addEventListener("change", alEnsanchar);
    vista?.addEventListener("resize", medir);
    vista?.addEventListener("scroll", medir);
    return () => {
      window.clearTimeout(espera);
      el.removeEventListener("focusin", alEntrar);
      el.removeEventListener("focusout", alSalir);
      el.removeEventListener("touchstart", apoya);
      el.removeEventListener("touchmove", arrastra);
      window.removeEventListener("scroll", alCorrerse);
      soltar();
      liberar();
      window.removeEventListener("popstate", alPopstate);
      window.removeEventListener("keydown", alTeclear);
      celu.removeEventListener("change", alEnsanchar);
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
    /** Devuelve false en la compu: ahí se arma en la página. `conLaPieza`: la dirección ya cambió al elegirla y no se suma otra al historial. */
    abrir(conLaPieza = false) {
      if (!window.matchMedia(CELU).matches) return false;
      directo.current = conLaPieza;
      if (!estaAbierto.current && !conLaPieza) history.pushState(null, "", location.href);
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
