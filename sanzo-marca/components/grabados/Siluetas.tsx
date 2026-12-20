import type { Pieza } from "@/data/grabados";

/** Zona donde va el grabado, en coordenadas del viewBox 0 0 300 360. */
export type Zona = { x: number; y: number; w: number; h: number };

type Material = Pieza["material"];

/** Color del material (relleno) y del grabado. Son colores de producto, no de la marca. */
export const colores: Record<Material, { base: string; luz: string; sombra: string; grabado: string }> = {
  acero: { base: "#b9b4ad", luz: "#e4e0da", sombra: "#8a847c", grabado: "#2f2a25" },
  negro: { base: "#2d2925", luz: "#4a443e", sombra: "#1b1815", grabado: "#d8d2c8" },
  madera: { base: "#c69a6a", luz: "#dcb88d", sombra: "#9c7246", grabado: "#4a2c16" },
  calabaza: { base: "#7a5a3a", luz: "#9b7a55", sombra: "#563d25", grabado: "#e8dcc9" },
};

export const zonas: Record<Pieza["silueta"], Zona> = {
  mate: { x: 95, y: 175, w: 110, h: 90 },
  termo: { x: 115, y: 120, w: 70, h: 190 },
  bombilla: { x: 70, y: 168, w: 170, h: 24 },
  vaso: { x: 95, y: 130, w: 110, h: 140 },
  llavero: { x: 90, y: 150, w: 120, h: 110 },
  tabla: { x: 60, y: 140, w: 180, h: 150 },
  placa: { x: 102, y: 135, w: 96, h: 150 },
  hueso: { x: 80, y: 150, w: 140, h: 60 },
  corazon: { x: 95, y: 140, w: 110, h: 80 },
  redonda: { x: 95, y: 150, w: 110, h: 110 },
};

/** Giro del texto: el termo graba "a lo largo" y la bombilla sigue la caña. */
export const giros: Partial<Record<Pieza["silueta"], number>> = { termo: -90, bombilla: -8 };

export function Silueta({ silueta, material, id }: { silueta: Pieza["silueta"]; material: Material; id: string }) {
  const c = colores[material];
  const grad = `url(#brillo-${id})`;
  const defs = (
    <defs>
      <linearGradient id={`brillo-${id}`} x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stopColor={c.sombra} />
        <stop offset="0.35" stopColor={c.luz} />
        <stop offset="0.6" stopColor={c.base} />
        <stop offset="1" stopColor={c.sombra} />
      </linearGradient>
      <radialGradient id={`piso-${id}`} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#251D16" stopOpacity="0.22" />
        <stop offset="1" stopColor="#251D16" stopOpacity="0" />
      </radialGradient>
    </defs>
  );
  const sombra = <ellipse cx="150" cy="335" rx="95" ry="12" fill={`url(#piso-${id})`} />;

  switch (silueta) {
    case "mate":
      return (
        <g>
          {defs}
          {sombra}
          <path d="M150 335c-52 0-78-30-78-92 0-58 22-104 30-122h96c8 18 30 64 30 122 0 62-26 92-78 92z" fill={grad} />
          <ellipse cx="150" cy="121" rx="48" ry="10" fill={c.sombra} />
          <rect x="182" y="40" width="7" height="95" rx="3.5" fill="#cfcac3" transform="rotate(14 185 88)" />
        </g>
      );
    case "termo":
      return (
        <g>
          {defs}
          {sombra}
          <rect x="105" y="62" width="90" height="272" rx="26" fill={grad} />
          <rect x="112" y="30" width="76" height="40" rx="10" fill={c.sombra} />
          <rect x="128" y="18" width="44" height="16" rx="6" fill={c.sombra} />
          <path d="M196 90c22 0 26 16 26 40s-4 40-26 40" fill="none" stroke={c.sombra} strokeWidth="9" strokeLinecap="round" />
        </g>
      );
    case "bombilla":
      return (
        <g>
          {defs}
          {sombra}
          <rect x="40" y="170" width="220" height="20" rx="10" fill={grad} transform="rotate(-8 150 180)" />
          <ellipse cx="258" cy="165" rx="26" ry="18" fill={grad} transform="rotate(-8 150 180)" />
          <rect x="30" y="168" width="22" height="24" rx="5" fill={c.sombra} transform="rotate(-8 150 180)" />
        </g>
      );
    case "vaso":
      return (
        <g>
          {defs}
          {sombra}
          <path d="M88 92h124l-12 238a12 12 0 0 1-12 11h-76a12 12 0 0 1-12-11z" fill={grad} />
          <rect x="80" y="70" width="140" height="28" rx="10" fill={c.sombra} />
        </g>
      );
    case "llavero":
      return (
        <g>
          {defs}
          {sombra}
          <circle cx="150" cy="78" r="26" fill="none" stroke="#a7a19a" strokeWidth="6" />
          <rect x="140" y="98" width="20" height="30" rx="6" fill={c.sombra} />
          <rect x="78" y="124" width="144" height="160" rx="30" fill={grad} />
          <circle cx="150" cy="140" r="6" fill="#F4EDE3" />
        </g>
      );
    case "tabla":
      return (
        <g>
          {defs}
          {sombra}
          <rect x="40" y="110" width="220" height="215" rx="22" fill={grad} />
          <rect x="125" y="40" width="50" height="80" rx="16" fill={grad} />
          <circle cx="150" cy="66" r="11" fill="#F4EDE3" />
        </g>
      );
    case "hueso":
      return (
        <g>
          {defs}
          {sombra}
          <path d="M92 140a24 24 0 1 0-20 40 24 24 0 1 0 20 40h116a24 24 0 1 0 20-40 24 24 0 1 0-20-40z" fill={grad} />
        </g>
      );
    case "corazon":
      return (
        <g>
          {defs}
          {sombra}
          <path d="M150 290C84 238 60 204 60 165c0-30 22-52 50-52 18 0 32 10 40 24 8-14 22-24 40-24 28 0 50 22 50 52 0 39-24 73-90 125z" fill={grad} />
        </g>
      );
    case "redonda":
      return (
        <g>
          {defs}
          {sombra}
          <circle cx="150" cy="205" r="80" fill={grad} />
          <rect x="138" y="100" width="24" height="34" rx="8" fill={c.sombra} />
        </g>
      );
    case "placa":
    default:
      return (
        <g>
          {defs}
          {sombra}
          <rect x="138" y="92" width="24" height="30" rx="8" fill={c.sombra} />
          <path d="M112 118h76l18 18v150l-18 18h-76l-18-18V136z" fill={grad} />
        </g>
      );
  }
}
