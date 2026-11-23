export type Moneda = "UYU" | "USD" | "ARS" | "EUR";
export type EstadoDeuda = "pendiente" | "pagada" | "pausada" | "pago_informado";
export type Etapa = "previo" | "vencido" | "aviso2" | "aviso3" | "humano" | "gracias";
export type Canal = "email" | "whatsapp";

export interface Deudor {
  id: string;
  idExterno?: string;
  nombre: string;
  email?: string;
  telefono?: string;
  whatsappConsentimiento: boolean;
  pausado: boolean;
}

export interface Deuda {
  id: string;
  idExterno?: string;
  deudorId: string;
  concepto: string;
  centavos: number;
  moneda: Moneda;
  vencimiento: string;
  estado: EstadoDeuda;
  ultimaEtapa: Etapa | null;
  fechaUltimaEtapa?: string;
  pagadaEl?: string;
}

export interface ConfigCobranza {
  negocio: string;
  datosPago: string;
  emailDuenio: string;
  etapas: { id: "previo" | "vencido" | "aviso2" | "aviso3"; desde: number }[];
  diasAlertaHumano: number;
  diasHabiles: number[];
  feriados: string[];
  canales: { email: boolean; whatsapp: boolean };
  agruparPorDeudor: boolean;
}

export interface Envio {
  deudorId: string;
  deudaIds: string[];
  etapa: Etapa;
  canal: Canal;
  para: string;
  asunto?: string;
  cuerpo: string;
  html?: string;
  whatsapp?: { plantilla: string; variables: string[] };
  claves: string[];
}

export interface Advertencia {
  deudorId?: string;
  deudaId?: string;
  motivo: string;
}

export interface Plantilla {
  asunto: string;
  cuerpo: string;
  whatsapp: string;
}

export type Plantillas = Record<Etapa, Plantilla>;

export const ORDEN_ETAPAS: Etapa[] = [
  "previo",
  "vencido",
  "aviso2",
  "aviso3",
  "humano",
  "gracias",
];

export function configPorDefecto(anio = Number(new Date().toISOString().slice(0, 4))): ConfigCobranza {
  return {
    negocio: "Mi negocio",
    datosPago: "BROU, cuenta 000000000-00000, a nombre de Mi negocio",
    emailDuenio: "duenio@example.com",
    etapas: [
      { id: "previo", desde: -3 },
      { id: "vencido", desde: 1 },
      { id: "aviso2", desde: 7 },
      { id: "aviso3", desde: 15 },
    ],
    diasAlertaHumano: 30,
    diasHabiles: [1, 2, 3, 4, 5],
    feriados: feriadosFijos(anio),
    canales: { email: true, whatsapp: true },
    agruparPorDeudor: true,
  };
}

function feriadosFijos(anio: number): string[] {
  return [anio, anio + 1].flatMap((valor) =>
    ["01-01", "05-01", "07-18", "08-25", "12-25"].map(
      (mesDia) => `${valor}-${mesDia}`,
    ),
  );
}
