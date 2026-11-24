import { describe, expect, it } from "vitest";

import { crearDatosEjemplo } from "@/lib/datos-ejemplo";
import { aplicarImportacion, fusionarImportacion } from "@/lib/importar/fusionar";
import { importarFilas } from "@/lib/importar";

describe("reimportación", () => {
  it("preserva etapas, pagos, estados protegidos y pausas", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    const anterior = estado.deudas.find((deuda) => deuda.id === "deuda-hugo-actual")!;
    const reporte = importarFilas([{ id: anterior.id, cliente: "Hugo Ramos", email: "hugo@ejemplo.test", concepto: "Servicio actualizado", monto: "7000", vencimiento: "12/11/2026", estado: "pendiente" }]);
    const resultado = fusionarImportacion(estado, reporte);
    const fusionada = resultado.estado.deudas.find((deuda) => deuda.id === anterior.id)!;
    expect(fusionada.estado).toBe("pagada");
    expect(fusionada.ultimaEtapa).toBe("gracias");
    expect(fusionada.pagadaEl).toBe(anterior.pagadaEl);
    expect(resultado.advertencias[0].motivo).toContain("se conservó el estado pagada");
    expect(resultado.estado.deudores.find((deudor) => deudor.id === "fabian")?.pausado).toBe(true);
    expect(fusionada.deudorId).toBe("hugo");
    expect(resultado.estado.deudores.filter((deudor) => deudor.nombre === "Hugo Ramos")).toHaveLength(1);
  });

  it("crea un estado válido al importar sin datos previos", () => {
    const reporte = importarFilas([{ id: "FAC-1", cliente: "Ana", email: "ana@ejemplo.test", concepto: "Servicio", monto: "1200", vencimiento: "24/12/2026" }]);
    const resultado = aplicarImportacion(null, reporte, "2026-11-24");
    expect(resultado.estado.deudas).toHaveLength(1);
    expect(resultado.estado.datosEjemplo).toBe(false);
    expect(resultado.reemplazoEjemplo).toBe(false);
  });

  it("reemplaza los datos de ejemplo en vez de mezclarlos", () => {
    const reporte = importarFilas([{ id: "FAC-2", cliente: "Propio", email: "propio@ejemplo.test", concepto: "Servicio", monto: "2400", vencimiento: "24/12/2026" }]);
    const resultado = aplicarImportacion(crearDatosEjemplo("2026-11-24"), reporte, "2026-11-24");
    expect(resultado.reemplazoEjemplo).toBe(true);
    expect(resultado.estado.deudas.map((deuda) => deuda.id)).toEqual(["FAC-2"]);
    expect(resultado.estado.historial).toEqual([]);
  });
});
