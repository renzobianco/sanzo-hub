// Prueba del descuento de 3 kits ($170.000 los 3 por transferencia): npx tsx scripts/probar-descuento-kits.ts
import assert from "node:assert/strict";
import { ahorroChapitas, calcularTotales, precioDeLinea } from "../lib/carrito";
import { totalTransferencia } from "../lib/transferencia";

// Retiro: sin envío, así el total es solo productos.
const u = { provincia: "", cp: "", entrega: "retiro" as const };
const kit = (key: string, opcion: string, cantidad: number) => ({ key, productoId: "kit-completo", opcion, cantidad });
// descripción, líneas, Mercado Pago, transferencia (mínimo)
const casos: [string, Parameters<typeof calcularTotales>[0], number, number][] = [
  ["1 kit", [kit("a", "M", 1)], 59999, 58199],
  ["2 kits", [kit("a", "M", 2)], 119998, 116398],
  ["3 kits", [kit("a", "M", 3)], 175258, 170000],
  ["3 kits en talles distintos", [kit("a", "S", 1), kit("b", "M", 2)], 175258, 170000],
  ["6 kits", [kit("a", "M", 2), kit("b", "S", 4)], 350516, 340000],
];
for (const [desc, lineas, mp, transf] of casos) {
  const t = calcularTotales(lineas, u);
  const ch = ahorroChapitas(t.lineas);
  const sumaLineas = t.lineas.reduce((s, l) => s + precioDeLinea(l, ch).paga, 0);
  assert.equal(t.total, mp, `${desc}: Mercado Pago`);
  assert.equal(sumaLineas, mp, `${desc}: lo que muestran las líneas`);
  const tr = totalTransferencia(t);
  assert.ok(tr >= transf && tr - transf <= 1, `${desc}: transferencia ${tr}, esperado ${transf}`);
  console.log(`ok ${desc} · MP ${t.total} · transferencia ${tr}`);
}
