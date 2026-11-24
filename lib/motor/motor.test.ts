import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { configPorDefecto, type Deuda, type Deudor, type Etapa } from "@/lib/dominio";
import { importarBytes } from "@/lib/importar/archivo";
import { calcularEnvios } from "@/lib/motor";

const hoy = "2026-11-20";
const deudor: Deudor = {
  id: "deudor",
  nombre: "Persona Ejemplo",
  email: "persona@example.com",
  whatsappConsentimiento: false,
  pausado: false,
};

function config() {
  return {
    ...configPorDefecto(2026),
    negocio: "RAON",
    datosPago: "Cuenta de prueba",
    emailDuenio: "cobranzas@raon.test",
  };
}

function deuda(vencimiento: string, cambios: Partial<Deuda> = {}): Deuda {
  return {
    id: "deuda",
    deudorId: deudor.id,
    concepto: "Servicio",
    centavos: 10000,
    moneda: "UYU",
    vencimiento,
    estado: "pendiente",
    ultimaEtapa: null,
    ...cambios,
  };
}

describe("calcularEnvios", () => {
  it.each([
    ["2026-11-24", null],
    ["2026-11-23", "previo"],
    ["2026-11-20", "previo"],
    ["2026-11-19", "vencido"],
    ["2026-11-14", "vencido"],
    ["2026-11-13", "aviso2"],
    ["2026-11-06", "aviso2"],
    ["2026-11-05", "aviso3"],
    ["2026-10-22", "aviso3"],
    ["2026-10-21", "humano"],
  ] as [string, Etapa | null][]) (
    "respeta el límite para vencimiento %s",
    (vencimiento, etapa) => {
      const salida = calcularEnvios({
        deudores: [deudor],
        deudas: [deuda(vencimiento)],
        config: config(),
        hoy,
      });
      expect(salida.envios[0]?.etapa ?? null).toBe(etapa);
    },
  );

  it("no envía en sábado ni en feriado", () => {
    for (const fecha of ["2026-11-21", "2026-12-25"]) {
      expect(
        calcularEnvios({
          deudores: [deudor],
          deudas: [deuda("2026-11-19")],
          config: config(),
          hoy: fecha,
        }),
      ).toEqual({ envios: [], actualizaciones: [], advertencias: [] });
    }
  });

  it("el lunes se pone al día y no repite la etapa aplicada", () => {
    const inicial = deuda("2026-11-20", { ultimaEtapa: "previo" });
    const lunes = calcularEnvios({
      deudores: [deudor],
      deudas: [inicial],
      config: config(),
      hoy: "2026-11-23",
    });
    expect(lunes.envios[0].etapa).toBe("vencido");
    const repeticion = calcularEnvios({
      deudores: [deudor],
      deudas: [{ ...inicial, ultimaEtapa: lunes.actualizaciones[0].ultimaEtapa }],
      config: config(),
      hoy: "2026-11-23",
    });
    expect(repeticion.envios).toHaveLength(0);
  });

  it("no actualiza una deuda sin canal posible", () => {
    const sinContacto = { ...deudor, email: undefined };
    const salida = calcularEnvios({
      deudores: [sinContacto],
      deudas: [deuda("2026-11-19")],
      config: config(),
      hoy,
    });
    expect(salida.envios).toHaveLength(0);
    expect(salida.actualizaciones).toHaveLength(0);
    expect(salida.advertencias[0].motivo).toBe("Sin email ni WhatsApp autorizado");
  });

  it("agradece solo una deuda pagada que tuvo un aviso previo", () => {
    const sinAvisos = calcularEnvios({
      deudores: [deudor],
      deudas: [deuda("2026-11-10", { estado: "pagada", ultimaEtapa: null })],
      config: config(),
      hoy,
    });
    const conAviso = calcularEnvios({
      deudores: [deudor],
      deudas: [deuda("2026-11-10", { estado: "pagada", ultimaEtapa: "aviso2" })],
      config: config(),
      hoy,
    });

    expect(sinAvisos.envios).toEqual([]);
    expect(sinAvisos.actualizaciones).toEqual([]);
    expect(conAviso.envios[0].etapa).toBe("gracias");
  });

  it("ordena por código de carácter sin depender de localeCompare", () => {
    const original = String.prototype.localeCompare;
    let ids: string[] = [];
    String.prototype.localeCompare = () => {
      throw new Error("localeCompare no debe ejecutarse");
    };
    try {
      const otro = { ...deudor, id: "deudor-z", email: "z@example.com" };
      const salida = calcularEnvios({
        deudores: [otro, deudor],
        deudas: [
          deuda("2026-11-19", { id: "deuda-b" }),
          deuda("2026-11-13", { id: "deuda-a" }),
          deuda("2026-11-19", { id: "deuda-z", deudorId: otro.id }),
        ],
        config: config(),
        hoy,
      });
      ids = salida.envios.map((envio) => envio.deudorId);
    } finally {
      String.prototype.localeCompare = original;
    }
    expect(ids).toEqual(["deudor", "deudor-z"]);
  });

  it("es determinístico y no modifica la entrada", () => {
    const entrada = {
      deudores: [deudor],
      deudas: [deuda("2026-11-13")],
      config: config(),
      hoy,
    };
    const copia = structuredClone(entrada);
    expect(calcularEnvios(entrada)).toEqual(calcularEnvios(entrada));
    expect(entrada).toEqual(copia);
  });

  it("coincide con el resultado esperado escrito a mano", async () => {
    const csv = await readFile("test-data/deudores.csv");
    const reporte = await importarBytes(new Uint8Array(csv), ".csv");
    expect(reporte.errores).toEqual([]);
    const salida = calcularEnvios({
      deudores: reporte.deudores,
      deudas: reporte.deudas,
      config: config(),
      hoy,
    });
    const esperado = JSON.parse(
      await readFile("test-data/esperado-2026-11-20.json", "utf8"),
    ) as {
      envios: { deudaIds: string[]; etapa: Etapa; canal: string; para: string }[];
      actualizaciones: typeof salida.actualizaciones;
      advertencias: { deudaId: string; motivo: string }[];
    };
    const resumir = salida.envios
      .map(({ deudaIds, etapa, canal, para }) => ({ deudaIds, etapa, canal, para }))
      .sort(compararResumen);
    expect(resumir).toEqual(esperado.envios.sort(compararResumen));
    expect(salida.actualizaciones).toEqual(esperado.actualizaciones);
    expect(salida.advertencias.map(({ deudaId, motivo }) => ({ deudaId, motivo }))).toEqual(
      esperado.advertencias,
    );
    const agrupado = salida.envios.find((envio) => envio.deudaIds.includes("caso-15-a"));
    expect(agrupado?.cuerpo).toContain("Total: $ 12.500,00");
    expect(agrupado?.claves).toContain("caso-15-a:vencido:email");
  });
});

function compararResumen(
  a: { deudaIds: string[]; canal: string },
  b: { deudaIds: string[]; canal: string },
): number {
  return a.deudaIds.join(",").localeCompare(b.deudaIds.join(",")) || a.canal.localeCompare(b.canal);
}
