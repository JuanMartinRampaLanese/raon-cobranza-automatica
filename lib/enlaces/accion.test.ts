import { describe, expect, it } from "vitest";

import { accionPortalSchema } from "@/lib/enlaces/accion";

describe("acciones del portal", () => {
  it("acepta informar pago y coordinar con un mensaje acotado", () => {
    expect(
      accionPortalSchema.parse({ tipo: "pago_informado" }),
    ).toEqual({ tipo: "pago_informado" });
    expect(
      accionPortalSchema.parse({ tipo: "coordinar", mensaje: "  El viernes  " }),
    ).toEqual({ tipo: "coordinar", mensaje: "El viernes" });
  });

  it("rechaza tipos, campos y mensajes inválidos", () => {
    expect(
      accionPortalSchema.safeParse({ tipo: "desconocida" }).success,
    ).toBe(false);
    expect(
      accionPortalSchema.safeParse({ tipo: "pago_informado", mensaje: "extra" })
        .success,
    ).toBe(false);
    expect(
      accionPortalSchema.safeParse({ tipo: "coordinar", mensaje: "a".repeat(1001) })
        .success,
    ).toBe(false);
  });
});
