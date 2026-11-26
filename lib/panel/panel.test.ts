import { describe, expect, it } from "vitest";

import { crearDatosEjemplo } from "@/lib/datos-ejemplo";
import { calcularMetricas, filtrarDeudas, TRAMOS } from "@/lib/panel";

describe("panel", () => {
  const hoy = "2026-11-24";
  const estado = crearDatosEjemplo(hoy);

  it("calcula métricas y los cinco tramos sin mezclar monedas", () => {
    const metricas = calcularMetricas(estado.deudas, hoy);
    expect(metricas.deudoresMorosos).toBeGreaterThan(0);
    expect(metricas.cobradoMes.UYU).toBe(680000);
    expect(metricas.pendiente.USD).toBe(12000);
    expect(metricas.tramos.map((tramo) => tramo.id)).toEqual(["al_dia", "1_7", "8_15", "16_30", "mas_30"]);
    expect(TRAMOS.map((tramo) => tramo.etapa)).toEqual(["previo", "vencido", "aviso2", "aviso3", "humano"]);
  });

  it("combina filtros de estado, tramo, deudor y moneda", () => {
    const resultado = filtrarDeudas(estado.deudas, hoy, { estado: "pendiente", tramo: "1_7", deudorId: "carla", moneda: "UYU" });
    expect(resultado.map((deuda) => deuda.id)).toEqual(["deuda-carla-a", "deuda-carla-b"]);
  });
});
