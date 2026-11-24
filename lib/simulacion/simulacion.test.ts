import { describe, expect, it } from "vitest";

import { crearDatosEjemplo, sumarDias } from "@/lib/datos-ejemplo";
import { crearEstadoCuenta, marcarComoEnviados, simularHastaFecha } from "@/lib/simulacion";

describe("simulación y modo manual", () => {
  it("aplica etapas día por día sin mutar el estado original", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    const copia = structuredClone(estado);
    const salida = simularHastaFecha(estado, "2026-11-24", sumarDias("2026-11-24", 8));
    expect(salida.envios.length).toBeGreaterThan(0);
    expect(salida.deudasFinales).not.toEqual(estado.deudas);
    expect(estado).toEqual(copia);
  });

  it("limita la simulación a 366 días", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    expect(() => simularHastaFecha(estado, "2026-11-24", sumarDias("2026-11-24", 367))).toThrow("366 días");
  });

  it("marca envíos y registra el historial", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    const salida = simularHastaFecha(estado, "2026-11-24", "2026-11-24");
    const actualizado = marcarComoEnviados(estado, salida, "2026-11-24");
    expect(actualizado.historial.length).toBe(estado.historial.length + salida.envios.length);
    expect(actualizado.historial.at(-1)?.estado).toBe("marcado");
  });

  it("registra un estado de cuenta sin cambiar etapas", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    estado.plantillaEstadoCuenta.asunto = "Resumen personal — {nombre}";
    const etapas = estado.deudas.map((deuda) => deuda.ultimaEtapa);
    const resultado = crearEstadoCuenta(estado, "carla", "email", "2026-11-24");
    expect(resultado.estado.deudas.map((deuda) => deuda.ultimaEtapa)).toEqual(etapas);
    expect(resultado.estado.historial.at(-1)?.etapa).toBe("estado_cuenta");
    expect(resultado.envio.asunto).toBe("Resumen personal — Carla Méndez");
  });
});
