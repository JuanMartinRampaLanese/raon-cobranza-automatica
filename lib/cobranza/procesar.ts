import type { Envio, Etapa } from "@/lib/dominio";

export interface ActualizacionEnvio {
  deudaId: string;
  ultimaEtapa: Etapa;
  fechaUltimaEtapa: string;
}

export interface DestinoReservado {
  para: string;
  paraOriginal: string;
  asunto: string;
  cuerpo: string;
}

export interface RepositorioEjecucion {
  reservar(
    mensajeId: string,
    envio: Envio,
    destino: DestinoReservado,
    actualizaciones: ActualizacionEnvio[],
  ): Promise<boolean>;
  marcarEnviado(mensajeId: string, idProveedor: string): Promise<void>;
  marcarError(mensajeId: string, error: string): Promise<void>;
  aplicarActualizaciones(actualizaciones: ActualizacionEnvio[]): Promise<void>;
}

export interface CanalEjecucion {
  preparar(envio: Envio): DestinoReservado;
  enviar(
    envio: Envio,
    destino: DestinoReservado,
    mensajeId: string,
  ): Promise<string>;
}

export interface ResumenEjecucion {
  enviados: number;
  omitidos: number;
  errores: number;
}

export async function procesarEnvios({
  envios,
  actualizaciones,
  repositorio,
  canal,
  generarId = () => crypto.randomUUID(),
}: {
  envios: Envio[];
  actualizaciones: ActualizacionEnvio[];
  repositorio: RepositorioEjecucion;
  canal: CanalEjecucion;
  generarId?: () => string;
}): Promise<ResumenEjecucion> {
  const resumen: ResumenEjecucion = { enviados: 0, omitidos: 0, errores: 0 };
  for (const envio of envios) {
    const mensajeId = generarId();
    const delMensaje = actualizaciones.filter((actualizacion) =>
      envio.deudaIds.includes(actualizacion.deudaId),
    );
    let destino: DestinoReservado;
    try {
      destino = canal.preparar(envio);
    } catch {
      resumen.errores += 1;
      continue;
    }
    const reservado = await repositorio.reservar(
      mensajeId,
      envio,
      destino,
      delMensaje,
    );
    if (!reservado) {
      resumen.omitidos += 1;
      continue;
    }
    try {
      const idProveedor = await canal.enviar(envio, destino, mensajeId);
      await repositorio.marcarEnviado(mensajeId, idProveedor);
      await repositorio.aplicarActualizaciones(delMensaje);
      resumen.enviados += 1;
    } catch (error) {
      await repositorio.marcarError(
        mensajeId,
        error instanceof Error ? error.message : "Error desconocido del canal",
      );
      resumen.errores += 1;
    }
  }
  return resumen;
}
