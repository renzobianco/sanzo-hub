"use client";

import { useEffect, useState } from "react";
import { textosQr } from "@/data/qr";
import { linkQr, qrGuardados, type QrGuardado } from "@/lib/qr";

const SEMANA = 7 * 24 * 60 * 60 * 1000;

/** El link para cambiar los datos de cada chapita con QR que acaba de comprar (también va en el mail). */
export function LinksQr() {
  const [lista, setLista] = useState<QrGuardado[]>([]);
  useEffect(() => setLista(qrGuardados().filter((q) => Date.now() - q.fecha < SEMANA)), []);
  if (!lista.length) return null;
  return (
    <div className="mt-10 w-full border border-tinta/20 px-5 py-6">
      <p className="eyebrow">{textosQr.gracias.eyebrow}</p>
      <p className="mt-3 text-[15px] leading-relaxed text-tinta/85">{textosQr.gracias.texto}</p>
      {lista.map((q) => (
        <a key={q.codigo} href={linkQr(q.codigo, q.clave)} target="_blank" rel="noopener noreferrer" className="btn-borde mt-4 inline-flex">
          {textosQr.gracias.boton}: {q.mascota}
        </a>
      ))}
    </div>
  );
}
