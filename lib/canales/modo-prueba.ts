export function modoPruebaActivo(
  valor = process.env.MODO_PRUEBA,
): boolean {
  return valor !== "false";
}
