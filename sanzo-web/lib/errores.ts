/**
 * Lo que se le muestra al cliente cuando falla un envío. Sin internet el navegador tira sus propios errores, en inglés
 * ("Failed to fetch"): esos se cambian por `sinRed`. Los nuestros se muestran tal cual.
 */
export function textoDeError(e: unknown, otro: string, sinRed: string) {
  if (!(e instanceof Error)) return otro;
  if (e instanceof TypeError) return sinRed;
  return e instanceof SyntaxError || !e.message || e.message === "Error" ? otro : e.message;
}
