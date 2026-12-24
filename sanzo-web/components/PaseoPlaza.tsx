const HOJA = "/inicio/plaza-paseo.webp";
const [ANCHO_HOJA, ALTO_HOJA] = [440, 278];
/** Cada recorte: dónde está en la hoja (x, y, ancho, alto) y su lugar en plaza.webp (x, y). Los imprime scripts/plaza-paseo.mjs. */
const PIEZAS = {
  cuerpo: [0, 0, 113, 188, 238, 163],
  pierna: [117, 0, 112, 153, 247, 322],
  perro: [0, 192, 208, 86, 381, 372],
  pataD: [212, 192, 44, 49, 508, 428],
  pataA: [260, 192, 38, 47, 394, 430],
  pataB: [302, 192, 31, 47, 430, 430],
  cola: [337, 192, 51, 34, 378, 385],
  pataC: [392, 192, 35, 25, 489, 452],
} as const;

function Pieza({ id, clase }: { id: keyof typeof PIEZAS; clase?: string }) {
  const [hx, hy, ancho, alto, x, y] = PIEZAS[id];
  return (
    <g className={clase}>
      <svg x={x} y={y} width={ancho} height={alto} viewBox={`${hx} ${hy} ${ancho} ${alto}`}>
        <image href={HOJA} width={ANCHO_HOJA} height={ALTO_HOJA} />
      </svg>
    </g>
  );
}

/**
 * El que pasea al salchicha: cruza la plaza del cierre caminando, por detrás de los demás (Santi, 2026-12-23).
 * Son recortes del mismo dibujo que giran en la cadera y las patas; los movimientos están en app/globals.css (".paseo").
 * En el celu la foto es un recorte de la grande: por eso el lienzo es más ancho que la pantalla y va corrido.
 */
export function PaseoPlaza({ anda }: { anda: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 2400 655" className={`paseo absolute left-[-40.33%] top-0 h-auto w-[158.94%] max-w-none md:left-0 md:w-full ${anda ? "" : "paseo-quieto"}`}>
      <mask id="paseo-tapa" maskUnits="userSpaceOnUse" x={0} y={0} width={2400} height={655}>
        <linearGradient id="paseo-bordes">
          <stop offset="0" stopColor="#000" />
          <stop offset="0.04" stopColor="#fff" />
          <stop offset="0.96" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <rect width={2400} height={655} fill="url(#paseo-bordes)" />
        <image href="/inicio/plaza-tapa.webp" width={2400} height={655} preserveAspectRatio="none" />
      </mask>
      <g mask="url(#paseo-tapa)">
        <g className="paseo-cruza">
          <ellipse cx={278} cy={469} rx={82} ry={6} fill="#cfc4ac" opacity={0.45} />
          <ellipse cx={474} cy={474} rx={84} ry={5} fill="#cfc4ac" opacity={0.45} />
          <g className="paseo-perro">
            <Pieza id="cola" clase="paseo-cola" />
            <Pieza id="pataC" clase="paseo-pata" />
            <Pieza id="pataB" clase="paseo-pata paseo-pata-b" />
            <Pieza id="pataD" clase="paseo-pata paseo-pata-d" />
            <Pieza id="pataA" clase="paseo-pata paseo-pata-a" />
            <Pieza id="perro" />
          </g>
          <g className="paseo-correa" fill="none" strokeLinecap="round">
            <path d="M340 316 C392 352 452 382 521 403" stroke="#5c3326" strokeWidth={6} />
            <path d="M340 316 C392 352 452 382 521 403" stroke="#b5694c" strokeWidth={3.4} />
          </g>
          <g className="paseo-cuerpo">
            {/* La pierna de atrás es el mismo dibujo, más oscuro. */}
            <Pieza id="pierna" clase="paseo-pierna-b" />
            <Pieza id="pierna" clase="paseo-pierna-a" />
            <Pieza id="cuerpo" />
          </g>
        </g>
      </g>
    </svg>
  );
}
