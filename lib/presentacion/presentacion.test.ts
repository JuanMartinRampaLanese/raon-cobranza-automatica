import { describe, expect, it } from "vitest";

import type { Deuda } from "@/lib/dominio";
import { formatearAtraso, formatearAtrasoDeuda, formatearFecha, formatearDias, nombreEstado, nombreEtapa } from "@/lib/presentacion";

describe("presentación del dominio", () => {
  it("usa nombres legibles y fechas uruguayas", () => {
    expect(nombreEtapa("aviso2")).toBe("Segundo aviso");
    expect(nombreEtapa("previo")).toBe("Recordatorio previo");
    expect(nombreEtapa("vencido")).toBe("Aviso de vencido");
    expect(nombreEtapa("humano")).toBe("Alerta al dueño");
    expect(nombreEstado("pago_informado")).toBe("Pago informado");
    expect(formatearFecha("2026-11-24")).toBe("24/11/2026");
  });

  it("muestra Al día y respeta singular y plural", () => {
    expect(formatearAtraso(0)).toBe("Al día");
    expect(formatearAtraso(1)).toBe("1 día");
    expect(formatearAtraso(7)).toBe("7 días");
    expect(formatearDias(0)).toBe("0 días");
  });

  it("calcula el atraso de una deuda pagada con la fecha de pago", () => {
    const deuda: Deuda = {
      id: "deuda-1",
      deudorId: "deudor-1",
      concepto: "Servicio",
      centavos: 10000,
      moneda: "UYU",
      vencimiento: "2026-11-20",
      estado: "pagada",
      ultimaEtapa: "gracias",
      pagadaEl: "2026-11-21",
    };
    expect(formatearAtrasoDeuda(deuda, "2026-12-20")).toBe("Pagó con 1 día");
    expect(formatearAtrasoDeuda({ ...deuda, pagadaEl: "2026-11-27" }, "2026-12-20")).toBe("Pagó con 7 días");
    expect(formatearAtrasoDeuda({ ...deuda, pagadaEl: "2026-11-20" }, "2026-12-20")).toBe("—");
    expect(formatearAtrasoDeuda({ ...deuda, pagadaEl: undefined }, "2026-12-20")).toBe("—");
  });
});
