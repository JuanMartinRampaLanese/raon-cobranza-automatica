import { describe, expect, it, vi } from "vitest";

import { procesarAccionConEfectos } from "@/lib/enlaces/procesar-accion";

describe("efectos de una acción del portal", () => {
  it("registra y notifica cuando la acción cambia el estado", async () => {
    const registrarEvento = vi.fn(async () => undefined);
    const notificar = vi.fn(async () => undefined);
    expect(
      await procesarAccionConEfectos({
        aplicarCambio: async () => true,
        registrarEvento,
        notificar,
      }),
    ).toBe(true);
    expect(registrarEvento).toHaveBeenCalledTimes(1);
    expect(notificar).toHaveBeenCalledTimes(1);
  });

  it("responde sin repetir evento ni email si nada cambió", async () => {
    const registrarEvento = vi.fn(async () => undefined);
    const notificar = vi.fn(async () => undefined);
    expect(
      await procesarAccionConEfectos({
        aplicarCambio: async () => false,
        registrarEvento,
        notificar,
      }),
    ).toBe(false);
    expect(registrarEvento).not.toHaveBeenCalled();
    expect(notificar).not.toHaveBeenCalled();
  });
});
