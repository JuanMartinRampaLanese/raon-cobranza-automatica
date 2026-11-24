import type { EstadoCobranza, RegistroEnvio } from "@/lib/almacen/tipos";
import type { Canal, Deuda, Envio } from "@/lib/dominio";
import { diferenciaDias, esDiaHabil, sumarDias } from "@/lib/fechas";
import { calcularEnvios } from "@/lib/motor";
import { renderizarEstadoCuenta } from "@/lib/plantillas";

type Salida = ReturnType<typeof calcularEnvios>;

export function simularHastaFecha(estado: EstadoCobranza, desde: string, hasta: string): Salida & { deudasFinales: Deuda[] } {
  const dias = diferenciaDias(hasta, desde);
  if (dias < 0) throw new Error("La fecha simulada no puede ser anterior a hoy");
  if (dias > 366) throw new Error("La simulación admite hasta 366 días");
  let deudas = structuredClone(estado.deudas);
  let objetivo: Salida = { envios: [], actualizaciones: [], advertencias: [] };
  for (let indice = 0; indice <= dias; indice += 1) {
    const fecha = sumarDias(desde, indice);
    const salida = calcularEnvios({ deudores: estado.deudores, deudas, config: estado.config, plantillas: estado.plantillas, hoy: fecha });
    if (fecha === hasta) objetivo = salida;
    deudas = aplicarActualizaciones(deudas, salida.actualizaciones);
  }
  return { ...objetivo, deudasFinales: deudas };
}

export function siguienteDiaHabil(fecha: string, estado: Pick<EstadoCobranza, "config">): string {
  for (let dias = 1; dias <= 14; dias += 1) { const candidata = sumarDias(fecha, dias); if (esDiaHabil(candidata, estado.config.diasHabiles, estado.config.feriados)) return candidata; }
  throw new Error("No se encontró un día hábil próximo");
}

export function puedeMarcarComoEnviados(estado: Pick<EstadoCobranza, "config">, fecha: string, hoy: string): boolean {
  return fecha === hoy && esDiaHabil(hoy, estado.config.diasHabiles, estado.config.feriados);
}

export function marcarComoEnviados(estado: EstadoCobranza, salida: Salida, fecha: string, hoy: string): EstadoCobranza {
  if (!puedeMarcarComoEnviados(estado, fecha, hoy)) throw new Error("Solo podés marcar envíos del día real cuando es hábil");
  const nuevos = salida.envios.map((envio, indice): RegistroEnvio => ({ id: `marcado:${fecha}:${indice}:${envio.claves.join("|")}`, deudorId: envio.deudorId, deudaIds: envio.deudaIds, etapa: envio.etapa, canal: envio.canal, para: envio.para, ...(envio.asunto ? { asunto: envio.asunto } : {}), cuerpo: envio.cuerpo, estado: "marcado", creadoEl: `${fecha}T12:00:00.000Z` }));
  return { ...estado, deudas: aplicarActualizaciones(estado.deudas, salida.actualizaciones), historial: [...estado.historial, ...nuevos].slice(-3000), actualizadoEl: fecha };
}

export function prepararEstadoCuenta(estado: EstadoCobranza, deudorId: string, canal: Canal, fecha: string): Envio {
  const deudor = estado.deudores.find((item) => item.id === deudorId);
  if (!deudor) throw new Error("Deudor inexistente");
  const deudas = estado.deudas.filter((deuda) => deuda.deudorId === deudorId && deuda.estado !== "pagada");
  if (!deudas.length) throw new Error("El deudor no tiene deudas activas");
  const para = canal === "email" ? deudor.email : deudor.telefono;
  if (!para || (canal === "whatsapp" && !deudor.whatsappConsentimiento)) throw new Error("Canal no disponible");
  const render = renderizarEstadoCuenta({ deudor, deudas, negocio: estado.config.negocio, datosPago: estado.config.datosPago, hoy: fecha, plantilla: estado.plantillaEstadoCuenta });
  const envio: Envio = { deudorId, deudaIds: deudas.map((deuda) => deuda.id), etapa: "vencido", canal, para, ...(canal === "email" ? { asunto: render.asunto, html: render.html } : {}), cuerpo: render.cuerpo, claves: [] };
  return envio;
}

export function marcarEstadoCuentaEnviado(estado: EstadoCobranza, envio: Envio, fecha: string): EstadoCobranza {
  const registro: RegistroEnvio = { id: `estado:${fecha}:${envio.deudorId}:${envio.canal}:${estado.historial.length}`, deudorId: envio.deudorId, deudaIds: envio.deudaIds, etapa: "estado_cuenta", canal: envio.canal, para: envio.para, ...(envio.asunto ? { asunto: envio.asunto } : {}), cuerpo: envio.cuerpo, estado: "marcado", creadoEl: `${fecha}T12:00:00.000Z` };
  return { ...estado, historial: [...estado.historial, registro].slice(-3000), actualizadoEl: fecha };
}

function aplicarActualizaciones(deudas: Deuda[], actualizaciones: Salida["actualizaciones"]): Deuda[] {
  const porId = new Map(actualizaciones.map((actualizacion) => [actualizacion.deudaId, actualizacion]));
  return deudas.map((deuda) => { const actualizacion = porId.get(deuda.id); return actualizacion ? { ...deuda, ultimaEtapa: actualizacion.ultimaEtapa, fechaUltimaEtapa: actualizacion.fechaUltimaEtapa } : deuda; });
}
