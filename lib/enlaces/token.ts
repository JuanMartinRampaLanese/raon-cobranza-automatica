import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

export const tokenDeudorSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/, "Token inválido");

export function crearTokenDeudor(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashTokenDeudor(token) };
}

export function hashTokenDeudor(token: string): string {
  tokenDeudorSchema.parse(token);
  return createHash("sha256").update(token).digest("hex");
}
