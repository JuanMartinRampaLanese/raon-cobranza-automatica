import { z } from "zod";

const autorizacionSchema = z.string().regex(/^Bearer .+$/);

export function cronAutorizado(
  autorizacion: string | null,
  secreto: string | undefined,
): boolean {
  const encabezado = autorizacionSchema.safeParse(autorizacion);
  const esperado = secreto?.trim();
  return Boolean(
    esperado && encabezado.success && encabezado.data === `Bearer ${esperado}`,
  );
}
