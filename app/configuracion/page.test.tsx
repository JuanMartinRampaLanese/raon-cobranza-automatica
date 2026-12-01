/** @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import Configuracion from "@/app/configuracion/page";
import type { EstadoCobranza } from "@/lib/almacen/tipos";
import { crearDatosEjemplo } from "@/lib/datos-ejemplo";

const { useCobranza } = vi.hoisted(() => ({
  useCobranza: vi.fn(),
}));

vi.mock("@/components/app/proveedor-cobranza", () => ({
  useCobranza,
}));

afterEach(() => {
  cleanup();
  useCobranza.mockReset();
});

describe("Configuración", () => {
  it("edita el nombre del negocio desde el estado inicial y guarda el valor nuevo", () => {
    const estado = crearDatosEjemplo("2026-12-01");
    const actualizar = vi.fn();
    useCobranza.mockReturnValue({
      estado,
      hoy: "2026-12-01",
      actualizar,
    });

    render(<Configuracion />);

    const nombre = screen.getByRole("textbox", {
      name: "Nombre del negocio",
    });
    fireEvent.change(nombre, { target: { value: "Estudio Rivera" } });
    expect((nombre as HTMLInputElement).value).toBe("Estudio Rivera");

    fireEvent.click(
      screen.getByRole("button", { name: "Guardar cambios" }),
    );

    expect(actualizar).toHaveBeenCalledTimes(1);
    const guardado = actualizar.mock.calls[0]?.[0] as EstadoCobranza;
    expect(guardado.config.negocio).toBe("Estudio Rivera");
  });
});
