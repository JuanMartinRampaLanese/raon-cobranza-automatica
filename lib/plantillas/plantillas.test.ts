import { describe, expect, it } from "vitest";

import type { Deuda, Deudor } from "@/lib/dominio";
import { detalleDeudas, detalleWhatsapp, formatearMonto, renderizarPlantilla } from "@/lib/plantillas";

const deudor: Deudor = {
  id: "d1",
  nombre: "Ana Ejemplo",
  email: "ana@example.com",
  whatsappConsentimiento: false,
  pausado: false,
};

const deuda = (id: string, centavos: number, moneda: Deuda["moneda"] = "UYU"): Deuda => ({
  id,
  deudorId: "d1",
  concepto: `Honorarios ${id}`,
  centavos,
  moneda,
  vencimiento: "2026-11-13",
  estado: "pendiente",
  ultimaEtapa: null,
});

describe("plantillas", () => {
  it("formatea montos y detalle simple en es-UY", () => {
    expect(formatearMonto(850000, "UYU")).toBe("$ 8.500,00");
    expect(formatearMonto(12000, "USD")).toBe("US$ 120,00");
    expect(detalleDeudas([deuda("octubre", 850000)])).toContain(
      "Honorarios octubre por $ 8.500,00 (vencimiento 13/11/2026)",
    );
  });

  it("arma detalle agrupado y resumen de WhatsApp", () => {
    const deudas = [deuda("a", 500000), deuda("b", 750000)];
    expect(detalleDeudas(deudas)).toContain("Total: $ 12.500,00");
    expect(detalleWhatsapp(deudas)).toBe("2 pagos pendientes por $ 12.500,00");
  });

  it("agrega el pie obligatorio y omite la línea del enlace cuando no existe", () => {
    const salida = renderizarPlantilla({
      etapa: "vencido",
      deudor,
      deudas: [deuda("octubre", 850000)],
      negocio: "RAON",
      datosPago: "Cuenta de prueba",
      hoy: "2026-11-20",
    });
    expect(salida.cuerpo).toContain("Si ya pagaste, ignorá este mensaje.");
    expect(salida.cuerpo).not.toContain("avisanos acá:");
    expect(salida.html).toContain("<p>");
  });

  it("no agrega el pie en agradecimiento ni alerta humana", () => {
    for (const etapa of ["gracias", "humano"] as const) {
      const salida = renderizarPlantilla({
        etapa,
        deudor,
        deudas: [deuda("x", 10000)],
        negocio: "RAON",
        datosPago: "Cuenta",
        hoy: "2026-11-20",
      });
      expect(salida.cuerpo).not.toContain("Si ya pagaste");
    }
  });
});
