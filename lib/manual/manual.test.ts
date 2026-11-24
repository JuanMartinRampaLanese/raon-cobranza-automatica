import { describe, expect, it } from "vitest";

import { crearDatosEjemplo } from "@/lib/datos-ejemplo";
import { alternarPausaDeuda, validarEdicionManual, validarFechaPago } from "@/lib/manual";

describe("acciones manuales", () => {
  const base = { concepto: "Servicio", monto: "1.250,50", moneda: "UYU" as const, vencimiento: "2026-12-10", email: "cliente@ejemplo.test", telefono: "099123456", whatsappConsentimiento: true };

  it("normaliza el monto y valida fecha y contacto al editar", () => {
    const resultado = validarEdicionManual(base);
    expect(resultado.ok && resultado.valor.centavos).toBe(125050);
    expect(resultado.ok && resultado.valor.telefono).toBe("+59899123456");
  });

  it("rechaza monto y fechas manuales inválidas", () => {
    const resultado = validarEdicionManual({ ...base, monto: "no es monto", vencimiento: "2026-02-31" });
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) expect(resultado.errores).toMatchObject({ monto: "Monto inválido", vencimiento: "Elegí una fecha válida" });
    expect(validarFechaPago("2026-02-31")).toBe("Elegí una fecha válida");
  });

  it("reanuda una deuda importada como pausada sin cambiar al deudor", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    const deuda = { ...estado.deudas[0], estado: "pausada" as const };
    expect(alternarPausaDeuda(deuda).estado).toBe("pendiente");
    expect(estado.deudores.find((deudor) => deudor.id === deuda.deudorId)?.pausado).toBe(false);
  });
});
