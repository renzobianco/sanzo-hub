// Prueba del descuento de 3 kits ($170.000 los 3): npx tsx scripts/probar-descuento-kits.ts
import assert from "node:assert/strict";
import { ahorroChapitas, ahorroTotal, calcularTotales, precioDeLinea } from "../lib/carrito";

const u = { provincia: "Córdoba", cp: "5000", entrega: "domicilio" as const };
const kit = (key: string, opcion: string, cantidad: number) => ({ key, productoId: "kit-completo", opcion, cantidad });
const casos: [string, Parameters<typeof calcularTotales>[0], number][] = [
  ["1 kit = 59.999", [kit("a", "M", 1)], 59999],
  ["2 kits = 119.998", [kit("a", "M", 2)], 119998],
  ["3 kits = 170.000", [kit("a", "M", 3)], 170000],
  ["3 kits en talles distintos = 170.000", [kit("a", "S", 1), kit("b", "M", 2)], 170000],
  ["4 kits = 229.999", [kit("a", "M", 4)], 229999],
  ["6 kits = 340.000", [kit("a", "M", 2), kit("b", "S", 4)], 340000],
];
for (const [desc, lineas, esperado] of casos) {
  const t = calcularTotales(lineas, u);
  const productos = t.subtotal - t.ahorro;
  const ch = ahorroChapitas(t.lineas);
  const sumaLineas = t.lineas.reduce((s, l) => s + precioDeLinea(l, ch).paga, 0);
  assert.equal(productos, esperado, desc);
  assert.equal(sumaLineas, esperado, `${desc} (lo que muestran las líneas)`);
  console.log("ok", desc, "· ahorra en total", ahorroTotal(t), t.descuentos.map((d) => d.texto).join(", "));
}
