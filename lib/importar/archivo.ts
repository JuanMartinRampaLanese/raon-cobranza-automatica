import type ExcelJSTipos from "exceljs";

import { importarFilas, type ReporteImportacion } from "@/lib/importar";

const LIMITE_ARCHIVO_BYTES = 5 * 1024 * 1024;

export async function importarBytes(
  contenido: Uint8Array,
  extension: string,
): Promise<ReporteImportacion> {
  if (contenido.byteLength > LIMITE_ARCHIVO_BYTES) {
    throw new Error("El archivo supera el límite de 5 MB");
  }
  const tipo = extension.toLowerCase();
  if (tipo === ".xls") {
    throw new Error("Guardalo como .xlsx o .csv y volvé a subirlo");
  }
  if (tipo === ".csv") {
    const { default: Papa } = await import("papaparse");
    const resultado = Papa.parse<Record<string, unknown>>(decodificarCsv(contenido), {
      header: true,
      skipEmptyLines: "greedy",
    });
    if (resultado.errors.length > 0) {
      throw new Error(`CSV inválido: ${resultado.errors[0].message}`);
    }
    return importarFilas(resultado.data);
  }
  if (tipo === ".xlsx") {
    const { default: ExcelJS } = await import("exceljs");
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(contenido as unknown as Parameters<typeof libro.xlsx.load>[0]);
    const hoja = libro.worksheets[0];
    if (!hoja) throw new Error("La planilla no tiene hojas");
    const encabezados = (hoja.getRow(1).values as ExcelJSTipos.CellValue[]).slice(1).map(valorCelda);
    const filas: Record<string, unknown>[] = [];
    hoja.eachRow((fila, numero) => {
      if (numero === 1) return;
      const objeto: Record<string, unknown> = {};
      encabezados.forEach((encabezado, indice) => {
        if (encabezado) objeto[String(encabezado)] = valorCelda(fila.getCell(indice + 1).value);
      });
      filas.push(objeto);
    });
    return importarFilas(filas);
  }
  throw new Error("Formato no admitido: usá un archivo .csv o .xlsx");
}

function decodificarCsv(contenido: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(contenido);
  } catch {
    return new TextDecoder("windows-1252").decode(contenido);
  }
}

function valorCelda(valor: ExcelJSTipos.CellValue | undefined): unknown {
  if (valor && typeof valor === "object" && "result" in valor) return valor.result;
  if (valor && typeof valor === "object" && "text" in valor) return valor.text;
  return valor ?? "";
}
