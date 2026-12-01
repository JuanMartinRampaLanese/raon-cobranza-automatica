import { describe, expect, it, vi } from "vitest";

import {
  procesarEnvios,
  type RepositorioEjecucion,
} from "@/lib/cobranza/procesar";
import type { Envio } from "@/lib/dominio";

const envio: Envio = {
  deudorId: "persona-1",
  deudaIds: ["deuda-1"],
  etapa: "vencido",
  canal: "email",
  para: "cliente@example.com",
  asunto: "Pago pendiente",
  cuerpo: "Mensaje",
  claves: ["deuda-1:vencido:email"],
};
const actualizaciones = [
  {
    deudaId: "deuda-1",
    ultimaEtapa: "vencido" as const,
    fechaUltimaEtapa: "2026-11-28",
  },
];

describe("ejecución idempotente", () => {
  it("dos corridas iguales reservan y envían una sola vez", async () => {
    const reservas = new Set<string>();
    const marcarEnviado = vi.fn(async () => undefined);
    const aplicarActualizaciones = vi.fn(async () => undefined);
    const repositorio: RepositorioEjecucion = {
      async reservar(_mensajeId, mensaje, _destino, cambios) {
        const etapa = cambios[0]?.ultimaEtapa ?? mensaje.etapa;
        const claves = mensaje.deudaIds.map(
          (deudaId) => `${deudaId}:${etapa}:${mensaje.canal}`,
        );
        if (claves.some((clave) => reservas.has(clave))) return false;
        claves.forEach((clave) => reservas.add(clave));
        return true;
      },
      marcarEnviado,
      marcarError: vi.fn(async () => undefined),
      aplicarActualizaciones,
    };
    const enviar = vi.fn(async () => "email-proveedor-1");
    const opciones = {
      envios: [envio],
      actualizaciones,
      repositorio,
      canal: {
        preparar: () => ({
          para: envio.para,
          paraOriginal: envio.para,
          asunto: envio.asunto ?? "",
          cuerpo: envio.cuerpo,
        }),
        enviar,
      },
      generarId: vi
        .fn()
        .mockReturnValueOnce("mensaje-1")
        .mockReturnValueOnce("mensaje-2"),
    };

    expect(await procesarEnvios(opciones)).toEqual({
      enviados: 1,
      omitidos: 0,
      errores: 0,
    });
    expect(await procesarEnvios(opciones)).toEqual({
      enviados: 0,
      omitidos: 1,
      errores: 0,
    });
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(marcarEnviado).toHaveBeenCalledTimes(1);
    expect(aplicarActualizaciones).toHaveBeenCalledTimes(1);
  });

  it("no actualiza la deuda si el proveedor falla", async () => {
    const marcarError = vi.fn(async () => undefined);
    const aplicarActualizaciones = vi.fn(async () => undefined);
    const resultado = await procesarEnvios({
      envios: [envio],
      actualizaciones,
      repositorio: {
        reservar: async () => true,
        marcarEnviado: vi.fn(async () => undefined),
        marcarError,
        aplicarActualizaciones,
      },
      canal: {
        preparar: () => ({
          para: envio.para,
          paraOriginal: envio.para,
          asunto: envio.asunto ?? "",
          cuerpo: envio.cuerpo,
        }),
        enviar: async () => {
          throw new Error("proveedor caído");
        },
      },
      generarId: () => "mensaje-error",
    });
    expect(resultado).toEqual({ enviados: 0, omitidos: 0, errores: 1 });
    expect(marcarError).toHaveBeenCalledWith(
      "mensaje-error",
      "proveedor caído",
    );
    expect(aplicarActualizaciones).not.toHaveBeenCalled();
  });
});
