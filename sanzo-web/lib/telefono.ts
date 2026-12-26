/** Una fecha o un período escritos con guiones o espacios: "12-04-2021", "1998 - 2024". */
const FECHA = /^(\d{1,2}[ -]+\d{1,2}[ -]+(19|20)\d{2}|(19|20)\d{2}[ -]+\d{1,2}[ -]+\d{1,2}|(19|20)\d{2} ?- ?(19|20)\d{2})$/;

/** ¿Es un teléfono? Se graba siempre en Jost, sea cual sea la letra elegida (Renzo, 2026-12-26). El búnker lleva la misma cuenta en src/lib/letrasLaser.js. */
export function esTelefono(texto: string) {
  const x = texto.trim();
  const digitos = x.replace(/\D/g, "").length;
  return /^[\d +-]+$/.test(x) && digitos >= 8 && digitos <= 13 && !FECHA.test(x);
}
