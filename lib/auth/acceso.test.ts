import { describe, expect, it } from "vitest";

import {
  crearOpcionesOtp,
  MENSAJE_SIN_ACCESO,
  mensajeErrorAcceso,
} from "@/lib/auth/acceso";

describe("acceso por invitación", () => {
  it("impide que el login cree usuarios", () => {
    expect(crearOpcionesOtp("https://app.example/auth/callback")).toEqual({
      emailRedirectTo: "https://app.example/auth/callback",
      shouldCreateUser: false,
    });
  });

  it("explica cómo recuperarse cuando el email no fue invitado", () => {
    expect(mensajeErrorAcceso({ code: "user_not_found" })).toBe(
      MENSAJE_SIN_ACCESO,
    );
    expect(mensajeErrorAcceso({ code: "signup_disabled" })).toBe(
      MENSAJE_SIN_ACCESO,
    );
    expect(mensajeErrorAcceso({ code: "otp_disabled" })).toBe(
      MENSAJE_SIN_ACCESO,
    );
    expect(mensajeErrorAcceso({ code: "request_timeout" })).toContain(
      "intentá de nuevo",
    );
  });
});
