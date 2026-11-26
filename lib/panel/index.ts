import type { Deuda, EstadoDeuda, Etapa, Moneda } from "@/lib/dominio";
import { diferenciaDias } from "@/lib/fechas";

export type TramoAtraso = "al_dia" | "1_7" | "8_15" | "16_30" | "mas_30";
export const TRAMOS: { id: TramoAtraso; etiqueta: string; etapa: Exclude<Etapa, "gracias"> }[] = [
  { id: "al_dia", etiqueta: "Al día", etapa: "previo" },
  { id: "1_7", etiqueta: "1–7", etapa: "vencido" },
  { id: "8_15", etiqueta: "8–15", etapa: "aviso2" },
  { id: "16_30", etiqueta: "16–30", etapa: "aviso3" },
  { id: "mas_30", etiqueta: "Más de 30", etapa: "humano" },
];

export interface FiltrosDeuda { estado?: EstadoDeuda | "todos"; tramo?: TramoAtraso | "todos"; deudorId?: string | "todos"; moneda?: Moneda | "todas" }

export function tramoDeDeuda(deuda: Deuda, hoy: string): TramoAtraso {
  const dias = diferenciaDias(hoy, deuda.vencimiento);
  if (dias <= 0) return "al_dia";
  if (dias <= 7) return "1_7";
  if (dias <= 15) return "8_15";
  if (dias <= 30) return "16_30";
  return "mas_30";
}

export function calcularMetricas(deudas: Deuda[], hoy: string) {
  const activas = deudas.filter((deuda) => deuda.estado !== "pagada");
  const vencidas = activas.filter((deuda) => diferenciaDias(hoy, deuda.vencimiento) > 0);
  const pagadasMes = deudas.filter((deuda) => deuda.estado === "pagada" && deuda.pagadaEl?.slice(0, 7) === hoy.slice(0, 7));
  const atrasos = deudas.filter((deuda) => deuda.estado === "pagada" && deuda.pagadaEl).map((deuda) => Math.max(0, diferenciaDias(deuda.pagadaEl!, deuda.vencimiento)));
  return {
    pendiente: totalesPorMoneda(activas), vencido: totalesPorMoneda(vencidas), cobradoMes: totalesPorMoneda(pagadasMes),
    deudoresMorosos: new Set(vencidas.map((deuda) => deuda.deudorId)).size,
    promedioDiasAtraso: atrasos.length ? Math.round(atrasos.reduce((total, dias) => total + dias, 0) / atrasos.length) : 0,
    tramos: TRAMOS.map((tramo) => { const items = activas.filter((deuda) => tramoDeDeuda(deuda, hoy) === tramo.id); return { ...tramo, cantidad: items.length, totales: totalesPorMoneda(items) }; }),
  };
}

export function filtrarDeudas(deudas: Deuda[], hoy: string, filtros: FiltrosDeuda): Deuda[] {
  return deudas.filter((deuda) =>
    (!filtros.estado || filtros.estado === "todos" || deuda.estado === filtros.estado) &&
    (!filtros.tramo || filtros.tramo === "todos" || tramoDeDeuda(deuda, hoy) === filtros.tramo) &&
    (!filtros.deudorId || filtros.deudorId === "todos" || deuda.deudorId === filtros.deudorId) &&
    (!filtros.moneda || filtros.moneda === "todas" || deuda.moneda === filtros.moneda));
}

function totalesPorMoneda(deudas: Deuda[]): Partial<Record<Moneda, number>> {
  return deudas.reduce<Partial<Record<Moneda, number>>>((totales, deuda) => ({ ...totales, [deuda.moneda]: (totales[deuda.moneda] ?? 0) + deuda.centavos }), {});
}
