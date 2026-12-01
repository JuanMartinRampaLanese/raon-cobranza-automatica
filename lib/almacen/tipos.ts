import type { Canal, ConfigCobranza, Deuda, Deudor, Etapa, Plantillas } from "@/lib/dominio";

export type EtapaHistorial = Etapa | "estado_cuenta";

export interface RegistroEnvio {
  id: string;
  deudorId: string;
  deudaIds: string[];
  etapa: EtapaHistorial;
  canal: Canal;
  para: string;
  asunto?: string;
  cuerpo: string;
  estado: "marcado" | "enviando" | "enviado" | "error";
  paraOriginal?: string;
  error?: string;
  idProveedor?: string;
  creadoEl: string;
}

export interface EstadoCobranza {
  version: 1;
  datosEjemplo: boolean;
  deudores: Deudor[];
  deudas: Deuda[];
  config: ConfigCobranza;
  plantillas: Plantillas;
  plantillaEstadoCuenta: { asunto: string; cuerpo: string };
  historial: RegistroEnvio[];
  actualizadoEl: string;
}
