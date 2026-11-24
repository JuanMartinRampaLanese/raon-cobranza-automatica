import { describe, expect, it } from "vitest";

import { configPorDefecto } from "@/lib/dominio";
import { importarFilas } from "@/lib/importar";
import { calcularEnvios } from "@/lib/motor";
import { ejecutarN8n } from "@/n8n/adaptador";

describe("adaptador n8n", () => {
  it("detiene el lote antes de enviar si una fila es inválida", () => {
    expect(() =>
      ejecutarN8n([{ id: "sin-datos" }], "2026-11-20", configPorDefecto(2026)),
    ).toThrow("Filas inválidas: 2: Falta cliente/nombre/deudor");
  });

  it("produce los mismos mensajes que el motor", () => {
    const filas = [
      {
        id: "uno",
        cliente: "Ana",
        email: "ana@example.com",
        concepto: "Cuota",
        monto: "8500",
        moneda: "UYU",
        vencimiento: "19/11/2026",
        estado: "pendiente",
      },
    ];
    const config = { ...configPorDefecto(2026), canales: { email: true, whatsapp: false } };
    const importado = importarFilas(filas);
    const motor = calcularEnvios({
      deudores: importado.deudores,
      deudas: importado.deudas,
      config,
      hoy: "2026-11-20",
    });
    const n8n = ejecutarN8n(filas, "2026-11-20", config);
    expect(n8n.map((item) => item.json)).toEqual(
      motor.envios.map((envio) => ({
        id: envio.deudaIds.join(","),
        ids: envio.deudaIds,
        etapa: envio.etapa,
        canal: envio.canal,
        para: envio.para,
        asunto: envio.asunto ?? "",
        cuerpo: envio.cuerpo,
        fecha: "2026-11-20",
      })),
    );
  });
});
