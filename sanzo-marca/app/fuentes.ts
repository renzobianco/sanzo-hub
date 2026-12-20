import {
  Jost,
  Playfair_Display,
  Cinzel,
  Bebas_Neue,
  Fredoka,
  Courier_Prime,
  Great_Vibes,
  Pacifico,
  Caveat,
} from "next/font/google";

export const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });

// Letras del grabado: mismas que la tienda y que LightBurn.
const playfair = Playfair_Display({ subsets: ["latin"], display: "swap" });
const cinzel = Cinzel({ subsets: ["latin"], display: "swap" });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", display: "swap" });
const fredoka = Fredoka({ subsets: ["latin"], display: "swap" });
const courier = Courier_Prime({ subsets: ["latin"], weight: "400", display: "swap" });
const greatVibes = Great_Vibes({ subsets: ["latin"], weight: "400", display: "swap" });
const pacifico = Pacifico({ subsets: ["latin"], weight: "400", display: "swap" });
const caveat = Caveat({ subsets: ["latin"], display: "swap" });

export const letras: Record<string, string> = {
  jost: jost.className,
  playfair: playfair.className,
  cinzel: cinzel.className,
  bebas: bebas.className,
  fredoka: fredoka.className,
  courier: courier.className,
  greatVibes: greatVibes.className,
  pacifico: pacifico.className,
  caveat: caveat.className,
};
