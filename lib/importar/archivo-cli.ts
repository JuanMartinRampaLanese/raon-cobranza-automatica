import { readFile } from "node:fs/promises";
import { extname } from "node:path";

import { importarBytes } from "@/lib/importar/archivo";
import type { ReporteImportacion } from "@/lib/importar";

export async function importarArchivo(ruta: string): Promise<ReporteImportacion> {
  const contenido = await readFile(ruta);
  return importarBytes(new Uint8Array(contenido), extname(ruta));
}
