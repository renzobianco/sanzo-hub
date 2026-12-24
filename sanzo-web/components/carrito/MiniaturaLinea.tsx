import Image from "next/image";
import type { Producto } from "@/data/products";
import { fotoDeLinea } from "@/lib/chapita";
import { fotoDeColores, fotosPorColor } from "@/lib/combos";
import { ImagenProducto } from "@/components/ImagenProducto";

/**
 * Foto de la línea del carrito. Combo Sol: la foto de la gorra y el piluso juntos en los colores elegidos
 * (`fotosColores`); si esa combinación no tiene foto, la gorra arriba y el piluso abajo, cada uno en su color.
 */
export function MiniaturaLinea({ producto, opcion, chica, propia }: { producto: Producto; opcion?: string; chica?: boolean; /** La fotito del diseño que armó en 3D. */ propia?: string }) {
  const ancho = chica ? "w-14" : "w-20";
  if (propia) {
    // eslint-disable-next-line @next/next/no-img-element -- la hizo el navegador, no está en el servidor
    return <img src={propia} alt={producto.nombre} className={`aspect-[4/5] shrink-0 self-start object-cover ${ancho}`} />;
  }
  const deColores = fotoDeColores(producto, opcion);
  const fotos = deColores ? [] : fotosPorColor(producto, opcion);
  if (fotos.length > 1) {
    return (
      <div className={`grid aspect-[4/5] shrink-0 overflow-hidden bg-lino ${ancho}`} style={{ gridTemplateRows: `repeat(${fotos.length}, 1fr)` }}>
        {fotos.map((f, i) => (
          <div key={f} className="relative">
            <Image src={f} alt={i === 0 ? producto.nombre : ""} fill sizes={chica ? "56px" : "80px"} className="object-cover" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <ImagenProducto
      src={deColores ?? fotoDeLinea(producto, opcion)}
      nombre={producto.nombre}
      sizes={chica ? "56px" : "80px"}
      className={`${ancho} shrink-0`}
      tamTexto={chica ? "text-[7px]" : "text-[9px]"}
    />
  );
}
