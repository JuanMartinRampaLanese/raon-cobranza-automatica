import { readFile } from "node:fs/promises";
import { extname } from "node:path";

import ExcelJS from "exceljs";
import Papa from "papaparse";

import { importarFilas, type ReporteImportacion } from "@/lib/importar";

export async function importarArchivo(ruta: string): Promise<ReporteImportacion> {
  const contenido = await readFile(ruta);
  return importarBuffer(contenido, extname(ruta));
}

export async function importarBuffer(
  contenido: Buffer | Uint8Array,
  extension: string,
): Promise<ReporteImportacion> {
  const tipo = extension.toLowerCase();
  if (tipo === ".csv") {
    const resultado = Papa.parse<Record<string, unknown>>(Buffer.from(contenido).toString("utf8"), {
      header: true,
      skipEmptyLines: "greedy",
    });
    if (resultado.errors.length > 0) {
      throw new Error(`CSV inválido: ${resultado.errors[0].message}`);
    }
    return importarFilas(resultado.data);
  }
  if (tipo === ".xlsx") {
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(Buffer.from(contenido) as unknown as ExcelJS.Buffer);
    const hoja = libro.worksheets[0];
    if (!hoja) throw new Error("La planilla no tiene hojas");
    const encabezados = (hoja.getRow(1).values as ExcelJS.CellValue[]).slice(1).map(valorCelda);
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

function valorCelda(valor: ExcelJS.CellValue | undefined): unknown {
  if (valor && typeof valor === "object" && "result" in valor) return valor.result;
  if (valor && typeof valor === "object" && "text" in valor) return valor.text;
  return valor ?? "";
}
