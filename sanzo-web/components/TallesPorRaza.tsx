import { guiaTalles } from "@/data/products";

/** Perrito de perfil, dibujado simple (sin fotos ni IA). El tamaño dice el talle. */
function Perro({ ancho }: { ancho: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 46" width={ancho} height={(ancho * 46) / 64} className="text-marron" fill="currentColor">
      <path d="M15 21 C10 18 7 13 6 8" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      <rect x={13} y={17} width={36} height={15} rx={7.5} />
      <circle cx={49} cy={15} r={8} />
      <rect x={52} y={14} width={10} height={7} rx={3.5} />
      <ellipse cx={45} cy={12} rx={3} ry={6.5} transform="rotate(18 45 12)" className="text-topo" fill="currentColor" />
      <rect x={16} y={27} width={4.5} height={16} rx={2.2} />
      <rect x={23} y={27} width={4.5} height={16} rx={2.2} />
      <rect x={38} y={27} width={4.5} height={16} rx={2.2} />
      <rect x={44.5} y={27} width={4.5} height={16} rx={2.2} />
    </svg>
  );
}

/** Barra de contorno de pecho: dónde entra el S, dónde el M y la zona en que entran los dos. */
function BarraPecho() {
  const min = 36;
  const max = 66;
  const pos = (cm: number) => `${((cm - min) / (max - min)) * 100}%`;
  const franja = (desde: number, hasta: number) => ({ left: pos(desde), width: `calc(${pos(hasta)} - ${pos(desde)})` });
  return (
    <div className="mt-5" aria-hidden="true">
      <p className="eyebrow text-[10px] text-tinta/60">Contorno de pecho</p>
      <div className="relative mt-2 h-14">
        <div className="absolute top-0 h-5 rounded-full bg-marron/25" style={franja(41, 54)}>
          <span className="absolute inset-y-0 left-2 flex items-center text-[10px] uppercase tracking-[0.14em] text-tinta">S</span>
        </div>
        <div className="absolute top-6 h-5 rounded-full bg-marron/55" style={franja(46, 61)}>
          <span className="absolute inset-y-0 right-2 flex items-center text-[10px] uppercase tracking-[0.14em] text-crema">M</span>
        </div>
        <div className="absolute top-0 h-11 border-x border-dashed border-tinta/30" style={franja(46, 54)} />
        {[41, 46, 54, 61].map((cm) => (
          <span key={cm} className="absolute top-12 -translate-x-1/2 text-[10px] text-tinta/55" style={{ left: pos(cm) }}>
            {cm}
          </span>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-tinta/60">Entre 46 y 54 cm entran los dos: elegí el M.</p>
    </div>
  );
}

/** "¿Qué talle le va?": razas comunes agrupadas por talle de arnés, con un perrito chico y uno más grande. */
export function TallesPorRaza() {
  const g = guiaTalles.porRaza;
  return (
    <section aria-labelledby="talles-raza" className="rounded-[0.8rem] bg-lino p-4">
      <h3 id="talles-raza" className="text-[15px] font-normal">
        {g.titulo}
      </h3>
      <p className="mt-0.5 text-[13px] text-tinta/70">{g.bajada}</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {g.grupos.map((grupo, i) => (
          <div key={grupo.talle} className="flex flex-col rounded-[0.65rem] bg-crema p-3">
            <div className="flex h-12 items-end justify-between">
              <Perro ancho={i === 0 ? 40 : 58} />
              <span className="flex h-7 min-w-[1.75rem] items-center justify-center border border-tinta/40 px-1.5 text-[12px] uppercase">
                {grupo.talle}
              </span>
            </div>
            <p className="eyebrow mt-2 text-[10px] text-tinta/60">{grupo.texto}</p>
            <ul className="mt-1.5 space-y-1 text-[13px] leading-snug">
              {grupo.razas.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <BarraPecho />
      <p className="mt-3 text-[12px] leading-relaxed text-tinta/70">{g.entreDos}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-tinta/70">{g.fuera}</p>
      <p className="mt-1 text-[12px] leading-relaxed text-tinta/55">{g.aviso}</p>
    </section>
  );
}
