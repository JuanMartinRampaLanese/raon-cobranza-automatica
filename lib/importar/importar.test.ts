import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import { importarBuffer } from "@/lib/importar/archivo";
import { importarFilas, normalizarFecha, normalizarMonto, normalizarTelefono } from "@/lib/importar";

describe("importación", () => {
  it("normaliza montos, fechas y teléfonos", () => {
    expect(normalizarMonto("$ 8.500,50")).toBe(850050);
    expect(normalizarMonto("8.500")).toBe(850000);
    expect(normalizarFecha("20/11/2026")).toBe("2026-11-20");
    expect(normalizarFecha(46346)).toBe("2026-11-20");
    expect(normalizarTelefono("099 123 456")).toBe("+59899123456");
  });

  it("detecta sinónimos, agrupa deudores y reporta filas inválidas", () => {
    const reporte = importarFilas([
      {
        ID: "a",
        Cliente: "Ana",
        Correo: "ANA@example.com",
        Detalle: "Cuota 1",
        Importe: "100",
        "Fecha de vencimiento": "20/11/2026",
        Estado: "pendiente",
      },
      {
        ID: "b",
        Nombre: "Ana",
        Mail: "ana@example.com",
        Concepto: "Cuota 2",
        Monto: "200",
        Vencimiento: "2026-11-21",
        Estado: "pagó",
      },
      { ID: "c", Cliente: "Sin monto" },
    ]);
    expect(reporte.filasImportadas).toBe(2);
    expect(reporte.deudores).toHaveLength(1);
    expect(reporte.deudas[1].estado).toBe("pagada");
    expect(reporte.errores).toEqual([{ fila: 4, motivo: "Falta concepto/detalle" }]);
  });

  it("lee CSV y XLSX con el mismo resultado", async () => {
    const csv = Buffer.from(
      "id,cliente,email,concepto,monto,vencimiento,estado\nuno,Ana,ana@example.com,Cuota,8500,20/11/2026,pendiente",
    );
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet("Deudas");
    hoja.addRow(["id", "cliente", "email", "concepto", "monto", "vencimiento", "estado"]);
    hoja.addRow(["uno", "Ana", "ana@example.com", "Cuota", 8500, "20/11/2026", "pendiente"]);
    const xlsx = await libro.xlsx.writeBuffer();
    const desdeCsv = await importarBuffer(csv, ".csv");
    const desdeXlsx = await importarBuffer(new Uint8Array(xlsx), ".xlsx");
    expect(desdeXlsx.deudas).toEqual(desdeCsv.deudas);
  });
});
