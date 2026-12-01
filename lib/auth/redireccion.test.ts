import { describe, expect, it } from "vitest";

import { resolverRedireccionSegura } from "@/lib/auth/redireccion";

const solicitud = "https://cobranza.raon.uy/auth/callback?code=abc";

describe("redirección posterior al login", () => {
  it("acepta destinos internos resueltos contra el origen de la solicitud", () => {
    expect(resolverRedireccionSegura("/envios?desde=login", solicitud).href).toBe(
      "https://cobranza.raon.uy/envios?desde=login",
    );
  });

  it.each(["//evil.example", "/\\evil.example"])(
    "rechaza el destino externo %s",
    (destino) => {
      expect(resolverRedireccionSegura(destino, solicitud).href).toBe(
        "https://cobranza.raon.uy/panel",
      );
    },
  );

  it("usa el panel para valores ausentes o inválidos", () => {
    expect(resolverRedireccionSegura(undefined, solicitud).pathname).toBe(
      "/panel",
    );
    expect(resolverRedireccionSegura("http://[", solicitud).pathname).toBe(
      "/panel",
    );
  });
});
