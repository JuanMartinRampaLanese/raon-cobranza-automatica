import type { ConfigCobranza } from "@/lib/dominio";
import { importarFilas } from "@/lib/importar";
import { calcularEnvios } from "@/lib/motor";

export interface SalidaN8n {
  json: {
    id: string;
    ids: string[];
    etapa: string;
    canal: string;
    para: string;
    asunto: string;
    cuerpo: string;
    fecha: string;
  };
}

export function ejecutarN8n(
  filas: unknown[],
  fecha: string,
  config: ConfigCobranza,
): SalidaN8n[] {
  const reporte = importarFilas(filas);
  if (reporte.errores.length > 0) {
    throw new Error(
      `Filas inválidas: ${reporte.errores.map((error) => `${error.fila}: ${error.motivo}`).join("; ")}`,
    );
  }
  const salida = calcularEnvios({
    deudores: reporte.deudores,
    deudas: reporte.deudas,
    config,
    hoy: fecha,
  });
  return salida.envios.map((envio) => ({
    json: {
      id: envio.deudaIds.join(","),
      ids: envio.deudaIds,
      etapa: envio.etapa,
      canal: envio.canal,
      para: envio.para,
      asunto: envio.asunto ?? "",
      cuerpo: envio.cuerpo,
      fecha,
    },
  }));
}
