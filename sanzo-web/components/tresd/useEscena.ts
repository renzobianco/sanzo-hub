import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Escena } from "@/lib/escena3d";
import { useCerca } from "./useCerca";

/**
 * Prende la escena 3D al llegar a la sección. `pesada`: en un equipo flojo no arranca sola, queda la foto con un botón.
 * estado: espera → boton (hay que tocar "Ver en 3D") o 3d. sin3d = el navegador no puede.
 */
export function useEscena(seccion: RefObject<HTMLElement | null>, { casa = false, tela = false, pesada = false, giro = 0 }: { casa?: boolean; tela?: boolean; pesada?: boolean; giro?: number }) {
  const caja = useRef<HTMLDivElement>(null);
  const escena = useRef<Escena | null>(null);
  const cerca = useCerca(seccion);
  const [estado, setEstado] = useState<"espera" | "boton" | "3d" | "sin3d">("espera");
  const [pedida, setPedida] = useState(false);
  const perdida = useRef(false);
  const [tocada, setTocada] = useState(false);

  useEffect(() => {
    if (!cerca || !caja.current) return;
    let vivo = true;
    (async () => {
      const { nivelEquipo } = await import("@/lib/equipo");
      const nivel = nivelEquipo();
      if (!vivo) return;
      if (((pesada && nivel === "bajo") || perdida.current) && !pedida) return setEstado("boton");
      const { crearEscena } = await import("@/lib/escena3d");
      if (!vivo || !caja.current) return;
      escena.current = crearEscena(caja.current, {
        nivel,
        casa,
        tela,
        alTocar: () => setTocada(true),
        // El celu se quedó sin memoria de video: vuelve a la foto, con el botón para reintentar.
        alPerder: () => {
          if (!vivo) return;
          escena.current?.destruir();
          escena.current = null;
          perdida.current = true;
          setPedida(false);
          setEstado("boton");
        },
      });
      escena.current.grupo.rotation.y = giro;
      setEstado("3d");
    })().catch(() => vivo && setEstado("sin3d"));
    return () => {
      vivo = false;
      escena.current?.destruir();
      escena.current = null;
      setEstado("espera");
    };
  }, [cerca, pedida, pesada, casa, tela, giro]);

  const fallo = useCallback(() => setEstado("sin3d"), []);
  return { caja, escena, estado, tocada, fallo, prender: () => setPedida(true) };
}
