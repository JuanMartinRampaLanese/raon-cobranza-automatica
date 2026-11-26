import type { Deuda, EstadoDeuda, Etapa } from "@/lib/dominio";
import { diferenciaDias } from "@/lib/fechas";

const ETAPAS: Record<Etapa | "estado_cuenta", string> = {
  previo: "Recordatorio previo",
  vencido: "Aviso de vencido",
  aviso2: "Segundo aviso",
  aviso3: "Tercer aviso",
  humano: "Alerta al dueño",
  gracias: "Agradecimiento",
  estado_cuenta: "Estado de cuenta",
};
const ESTADOS: Record<EstadoDeuda, string> = {
  pendiente: "Pendiente",
  pagada: "Pagada",
  pausada: "Pausada",
  pago_informado: "Pago informado",
};

export function nombreEtapa(etapa: Etapa | "estado_cuenta"): string { return ETAPAS[etapa]; }
export function nombreEstado(estado: EstadoDeuda): string { return ESTADOS[estado]; }
export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}
export function formatearDias(dias: number): string { return `${dias} ${dias === 1 ? "día" : "días"}`; }
export function formatearAtraso(dias: number): string { return dias <= 0 ? "Al día" : formatearDias(dias); }
export function formatearAtrasoDeuda(deuda: Deuda, hoy: string): string {
  if (deuda.estado !== "pagada") return formatearAtraso(diferenciaDias(hoy, deuda.vencimiento));
  if (!deuda.pagadaEl) return "—";
  const diasAlPagar = diferenciaDias(deuda.pagadaEl, deuda.vencimiento);
  return diasAlPagar > 0 ? `Pagó con ${formatearDias(diasAlPagar)}` : "—";
}
