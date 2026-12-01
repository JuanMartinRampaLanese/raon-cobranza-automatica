import { describe, expect, it } from "vitest";

import { modoPruebaActivo } from "@/lib/canales/modo-prueba";

describe("modo prueba seguro", () => {
  it("queda activo si la variable falta o no es false exacto", () => {
    expect(modoPruebaActivo(undefined)).toBe(true);
    expect(modoPruebaActivo("")).toBe(true);
    expect(modoPruebaActivo("true")).toBe(true);
    expect(modoPruebaActivo("False")).toBe(true);
  });

  it("solo permite destinatarios reales con false exacto", () => {
    expect(modoPruebaActivo("false")).toBe(false);
  });
});
