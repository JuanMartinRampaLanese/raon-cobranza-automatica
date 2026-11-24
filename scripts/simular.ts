import { resolve } from "node:path";

import { z } from "zod";

import { configPorDefecto } from "@/lib/dominio";
import { esFechaISO } from "@/lib/fechas";
import { importarArchivo } from "@/lib/importar/archivo-cli";
import { calcularEnvios } from "@/lib/motor";

const argumentosSchema = z.object({
  archivo: z.string().min(1),
  fecha: z.string().refine(esFechaISO, "Usá una fecha con formato AAAA-MM-DD"),
});

async function principal(): Promise<void> {
  const argumentos = argumentosSchema.safeParse(leerArgumentos(process.argv.slice(2)));
  if (!argumentos.success) {
    console.error("Uso: npm run simular -- --archivo ruta.csv --fecha AAAA-MM-DD");
    console.error(z.prettifyError(argumentos.error));
    process.exitCode = 1;
    return;
  }

  const reporte = await importarArchivo(resolve(argumentos.data.archivo));
  if (reporte.errores.length > 0) {
    console.error("No se pudo importar todo el archivo:");
    for (const error of reporte.errores) console.error(`- Fila ${error.fila}: ${error.motivo}`);
    process.exitCode = 1;
    return;
  }

  const anio = Number(argumentos.data.fecha.slice(0, 4));
  const config = {
    ...configPorDefecto(anio),
    negocio: "RAON Demo",
    emailDuenio: "cobranzas@raon.test",
  };
  const salida = calcularEnvios({
    deudores: reporte.deudores,
    deudas: reporte.deudas,
    config,
    hoy: argumentos.data.fecha,
  });

  console.log(`Simulación del ${argumentos.data.fecha}: ${salida.envios.length} mensaje(s)`);
  for (const envio of salida.envios) {
    console.log(`\n[${envio.etapa.toUpperCase()} · ${envio.canal}] Para: ${envio.para}`);
    if (envio.asunto) console.log(`Asunto: ${envio.asunto}`);
    console.log(envio.cuerpo);
  }
  if (salida.advertencias.length > 0) {
    console.log("\nAdvertencias:");
    for (const aviso of salida.advertencias) {
      console.log(`- ${aviso.deudaId ?? aviso.deudorId ?? "general"}: ${aviso.motivo}`);
    }
  }
}

function leerArgumentos(argumentos: string[]): Record<string, string> {
  const salida: Record<string, string> = {};
  for (let indice = 0; indice < argumentos.length; indice += 1) {
    const clave = argumentos[indice];
    if (clave?.startsWith("--") && argumentos[indice + 1]) {
      salida[clave.slice(2)] = argumentos[indice + 1];
      indice += 1;
    }
  }
  return salida;
}

principal().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Error inesperado");
  process.exitCode = 1;
});
