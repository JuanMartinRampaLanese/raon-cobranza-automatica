import { describe, expect, it } from "vitest";

import { crearDatosEjemplo } from "@/lib/datos-ejemplo";
import { sumarDias } from "@/lib/fechas";
import { marcarComoEnviados, marcarEstadoCuentaEnviado, prepararEstadoCuenta, simularHastaFecha } from "@/lib/simulacion";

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
    const actualizado = marcarComoEnviados(estado, salida, "2026-11-24", "2026-11-24");
    expect(actualizado.historial.length).toBe(estado.historial.length + salida.envios.length);
    expect(actualizado.historial.at(-1)?.estado).toBe("marcado");
  });

  it("bloquea el marcado de una fecha simulada", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    const salida = simularHastaFecha(estado, "2026-11-24", "2026-11-25");
    expect(() => marcarComoEnviados(estado, salida, "2026-11-25", "2026-11-24")).toThrow("día real");
  });

  it("prepara el estado de cuenta y solo lo registra al marcarlo enviado", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    estado.plantillaEstadoCuenta.asunto = "Resumen personal — {nombre}";
    const etapas = estado.deudas.map((deuda) => deuda.ultimaEtapa);
    const envio = prepararEstadoCuenta(estado, "carla", "email", "2026-11-24");
    expect(estado.historial.at(-1)?.etapa).not.toBe("estado_cuenta");
    const actualizado = marcarEstadoCuentaEnviado(estado, envio, "2026-11-24");
    expect(actualizado.deudas.map((deuda) => deuda.ultimaEtapa)).toEqual(etapas);
    expect(actualizado.historial.at(-1)?.etapa).toBe("estado_cuenta");
    expect(envio.asunto).toBe("Resumen personal — Carla Méndez");
  });
});
