import { describe, expect, it } from "vitest";

import { formatearAtraso, formatearFecha, nombreEstado, nombreEtapa } from "@/lib/presentacion";

describe("presentación del dominio", () => {
  it("usa nombres legibles y fechas uruguayas", () => {
    expect(nombreEtapa("aviso2")).toBe("Segundo aviso");
    expect(nombreEtapa("previo")).toBe("Recordatorio previo");
    expect(nombreEtapa("vencido")).toBe("Aviso de vencido");
    expect(nombreEtapa("humano")).toBe("Alerta al dueño");
    expect(nombreEstado("pago_informado")).toBe("Pago informado");
    expect(formatearFecha("2026-11-24")).toBe("24/11/2026");
  });

  it("muestra Al día sin repetir la palabra días", () => {
    expect(formatearAtraso(0)).toBe("Al día");
    expect(formatearAtraso(7)).toBe("7 días");
  });
});
