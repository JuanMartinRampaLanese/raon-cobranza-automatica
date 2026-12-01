import { describe, expect, it } from "vitest";

import {
  crearTokenDeudor,
  hashTokenDeudor,
  tokenDeudorSchema,
} from "@/lib/enlaces/token";

describe("token del portal del deudor", () => {
  it("genera 32 bytes en base64url y guarda un hash SHA-256", () => {
    const primero = crearTokenDeudor();
    const segundo = crearTokenDeudor();
    expect(primero.token).toHaveLength(43);
    expect(primero.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(primero.hash).toBe(hashTokenDeudor(primero.token));
    expect(segundo.token).not.toBe(primero.token);
    expect(segundo.hash).not.toBe(primero.hash);
  });

  it("rechaza tokens con forma inválida", () => {
    expect(tokenDeudorSchema.safeParse("corto").success).toBe(false);
    expect(() => hashTokenDeudor("corto")).toThrow("Token inválido");
  });
});
