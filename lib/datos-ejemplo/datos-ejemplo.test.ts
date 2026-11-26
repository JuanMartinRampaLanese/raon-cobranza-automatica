import { describe, expect, it } from "vitest";

import { estadoCobranzaSchema } from "@/lib/almacen";
import { crearDatosEjemplo } from "@/lib/datos-ejemplo";

describe("datos de ejemplo", () => {
  it("son válidos, relativos a hoy y cubren los estados y canales", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    expect(estadoCobranzaSchema.safeParse(estado).success).toBe(true);
    expect(estado.deudas.some((deuda) => deuda.vencimiento === "2026-11-27")).toBe(true);
    expect(new Set(estado.deudas.map((deuda) => deuda.estado))).toEqual(new Set(["pendiente", "pagada", "pago_informado"]));
    expect(estado.deudores.some((deudor) => deudor.pausado)).toBe(true);
    expect(estado.deudores.some((deudor) => deudor.whatsappConsentimiento)).toBe(true);
    expect(estado.deudores.some((deudor) => deudor.telefono && !deudor.whatsappConsentimiento)).toBe(true);
    expect(estado.config.negocio).toBe("RAON Demo");
    expect(estado.config.datosPago).toContain("a nombre de RAON Demo");
    expect(estado.config.datosPago).not.toContain("Mi negocio");
  });
});
