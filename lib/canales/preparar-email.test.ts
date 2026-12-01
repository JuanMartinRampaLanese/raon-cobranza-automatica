import { describe, expect, it } from "vitest";

import { prepararEmail } from "@/lib/canales/preparar-email";
import type { Envio } from "@/lib/dominio";

const envio: Envio = {
  deudorId: "persona-1",
  deudaIds: ["deuda-1"],
  etapa: "vencido",
  canal: "email",
  para: "cliente@example.com",
  asunto: "Pago pendiente",
  cuerpo: "Hola & gracias\n\nRevisá <esto>.",
  claves: ["deuda-1:vencido:email"],
};

describe("preparación de email", () => {
  it("conserva el destinatario fuera del modo prueba y escapa el HTML", () => {
    const preparado = prepararEmail(envio, { modoPrueba: false });
    expect(preparado.para).toBe("cliente@example.com");
    expect(preparado.paraOriginal).toBe("cliente@example.com");
    expect(preparado.asunto).toBe("Pago pendiente");
    expect(preparado.texto).toBe(envio.cuerpo);
    expect(preparado.html).toContain("Hola &amp; gracias");
    expect(preparado.html).toContain("Revisá &lt;esto&gt;.");
  });

  it("redirige el destinatario y marca el asunto en modo prueba", () => {
    const preparado = prepararEmail(envio, {
      modoPrueba: true,
      emailPrueba: " pruebas@example.com ",
    });
    expect(preparado.para).toBe("pruebas@example.com");
    expect(preparado.paraOriginal).toBe("cliente@example.com");
    expect(preparado.asunto).toBe(
      "[PRUEBA → cliente@example.com] Pago pendiente",
    );
  });

  it("exige un destino seguro cuando el modo prueba está activo", () => {
    expect(() => prepararEmail(envio, { modoPrueba: true })).toThrow(
      "MODO_PRUEBA requiere EMAIL_PRUEBA",
    );
  });
});
