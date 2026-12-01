import { describe, expect, it } from "vitest";

import { agruparHistorial } from "@/lib/almacen/supabase";

describe("adaptación del historial Supabase", () => {
  it("agrupa filas de un mismo mensaje y conserva el destinatario original", () => {
    const base = {
      id: "fila-1",
      mensaje_id: "mensaje-1",
      deuda_id: "deuda-1",
      deudor_id: "persona-1",
      etapa: "vencido" as const,
      canal: "email" as const,
      para: "pruebas@example.com",
      para_original: "cliente@example.com",
      asunto: "Pago pendiente",
      cuerpo: "Mensaje agrupado",
      estado: "enviado" as const,
      error: null,
      id_proveedor: "email-1",
      creado_el: "2026-11-28T12:00:00.000Z",
    };
    const historial = agruparHistorial([
      base,
      {
        ...base,
        id: "fila-2",
        deuda_id: "deuda-2",
        etapa: "aviso2",
      },
    ]);
    expect(historial).toHaveLength(1);
    expect(historial[0]).toMatchObject({
      id: "mensaje-1",
      deudaIds: ["deuda-1", "deuda-2"],
      etapa: "aviso2",
      para: "cliente@example.com",
      paraOriginal: "cliente@example.com",
      estado: "enviado",
      idProveedor: "email-1",
    });
  });
});
