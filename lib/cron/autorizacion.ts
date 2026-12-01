import { createHash, timingSafeEqual } from "node:crypto";

import { z } from "zod";

const autorizacionSchema = z.string().regex(/^Bearer .+$/);

export function cronAutorizado(
  autorizacion: string | null,
  secreto: string | undefined,
): boolean {
  const encabezado = autorizacionSchema.safeParse(autorizacion);
  const esperado = secreto?.trim();
  if (!esperado || !encabezado.success) return false;
  const recibido = encabezado.data.slice("Bearer ".length);
  return timingSafeEqual(hash(recibido), hash(esperado));
}

function hash(valor: string): Buffer {
  return createHash("sha256").update(valor).digest();
}
