import { readFile } from "node:fs/promises";

import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";

import { importarBytes } from "@/lib/importar/archivo";
import { importarFilas, normalizarFecha, normalizarMonto, normalizarTelefono } from "@/lib/importar";

describe("importación", () => {
  it("normaliza montos, fechas y teléfonos", () => {
    expect(normalizarMonto("$ 8.500,50")).toBe(850050);
    expect(normalizarMonto("8.500")).toBe(850000);
    expect(normalizarMonto("1.234,56")).toBe(123456);
    expect(normalizarMonto("1,234.56")).toBe(123456);
    expect(normalizarFecha("20/11/2026")).toBe("2026-11-20");
    expect(normalizarFecha(46346)).toBe("2026-11-20");
    expect(normalizarTelefono("099 123 456")).toBe("+59899123456");
    expect(normalizarTelefono("99123456")).toBe("+59899123456");
    expect(normalizarTelefono("24001234")).toBe("+59824001234");
  });

  it("acepta el estado pagado", () => {
    const reporte = importarFilas([
      {
        id: "pagado",
        cliente: "Ana",
        concepto: "Cuota",
        monto: "100",
        vencimiento: "20/11/2026",
        estado: "pagado",
      },
    ]);
    expect(reporte.errores).toEqual([]);
    expect(reporte.deudas[0].estado).toBe("pagada");
  });

  it("lee CSV de Windows-1252 y detecta el separador", async () => {
    const csv = codificarWindows1252(
      "id;cliente;Teléfono;concepto;monto;vencimiento;estado\nuno;José;99123456;Cuota;8500;20/11/2026;pendiente",
    );
    const reporte = await importarBytes(csv, ".csv");
    expect(reporte.errores).toEqual([]);
    expect(reporte.deudores[0]).toMatchObject({ nombre: "José", telefono: "+59899123456" });
  });

  it("explica cómo convertir un archivo .xls", async () => {
    await expect(importarBytes(new Uint8Array(), ".xls")).rejects.toThrow(
      "Guardalo como .xlsx o .csv y volvé a subirlo",
    );
  });

  it("rechaza archivos mayores a 5 MB", async () => {
    await expect(importarBytes(new Uint8Array(5 * 1024 * 1024 + 1), ".csv")).rejects.toThrow(
      "El archivo supera el límite de 5 MB",
    );
  });

  it("mantiene la lectura de bytes portable y las dependencias dinámicas", async () => {
    const codigo = await readFile("lib/importar/archivo.ts", "utf8");
    expect(codigo).not.toContain("node:fs");
    expect(codigo).not.toMatch(/\bBuffer\b/);
    expect(codigo).toContain('await import("papaparse")');
    expect(codigo).toContain('await import("exceljs")');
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
    const csv = new TextEncoder().encode(
      "id,cliente,email,concepto,monto,vencimiento,estado\nuno,Ana,ana@example.com,Cuota,8500,20/11/2026,pendiente",
    );
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet("Deudas");
    hoja.addRow(["id", "cliente", "email", "concepto", "monto", "vencimiento", "estado"]);
    hoja.addRow(["uno", "Ana", "ana@example.com", "Cuota", 8500, "20/11/2026", "pendiente"]);
    const xlsx = await libro.xlsx.writeBuffer();
    const desdeCsv = await importarBytes(csv, ".csv");
    const desdeXlsx = await importarBytes(new Uint8Array(xlsx), ".xlsx");
    expect(desdeXlsx.deudas).toEqual(desdeCsv.deudas);
  });
});

function codificarWindows1252(texto: string): Uint8Array {
  return Uint8Array.from(
    [...texto].map((caracter) => {
      const codigo = caracter.charCodeAt(0);
      if (codigo > 255) throw new Error(`Carácter no soportado en el fixture: ${caracter}`);
      return codigo;
    }),
  );
}
