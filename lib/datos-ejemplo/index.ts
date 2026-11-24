import type { EstadoCobranza, RegistroEnvio } from "@/lib/almacen/tipos";
import { configPorDefecto, type Deuda, type Deudor, type Etapa } from "@/lib/dominio";
import { plantillaEstadoCuentaPorDefecto, plantillasPorDefecto } from "@/lib/plantillas";

export function crearDatosEjemplo(hoy: string): EstadoCobranza {
  const anio = Number(hoy.slice(0, 4));
  const deudores: Deudor[] = [
    deudor("ana", "Ana Pereira", "ana@ejemplo.test"), deudor("bruno", "Bruno Costa", "bruno@ejemplo.test"),
    deudor("carla", "Carla Méndez", "carla@ejemplo.test", "+59899123456", true), deudor("diego", "Diego Sosa", "diego@ejemplo.test", "+59899234567", false),
    deudor("elena", "Elena Rivas", "elena@ejemplo.test"), { ...deudor("fabian", "Fabián López", "fabian@ejemplo.test"), pausado: true },
    deudor("gina", "Gina Silva", "gina@ejemplo.test"), deudor("hugo", "Hugo Ramos", "hugo@ejemplo.test"),
  ];
  const deudas: Deuda[] = [
    deuda("deuda-ana", "ana", "Honorarios del mes", 850000, sumarDias(hoy, 3)),
    deuda("deuda-bruno", "bruno", "Cuota mensual", 420000, sumarDias(hoy, -1)),
    deuda("deuda-carla-a", "carla", "Servicio A", 500000, sumarDias(hoy, -1)),
    deuda("deuda-carla-b", "carla", "Servicio B", 750000, sumarDias(hoy, -7), { ultimaEtapa: "vencido" }),
    deuda("deuda-diego", "diego", "Consulta", 410000, sumarDias(hoy, -15), { ultimaEtapa: "aviso2" }),
    deuda("deuda-elena", "elena", "Suscripción en dólares", 12000, sumarDias(hoy, -31), { moneda: "USD", ultimaEtapa: "aviso3" }),
    deuda("deuda-fabian", "fabian", "Asesoría pausada", 930000, sumarDias(hoy, -10), { ultimaEtapa: "vencido" }),
    deuda("deuda-gina", "gina", "Pago informado", 270000, sumarDias(hoy, -8), { estado: "pago_informado", ultimaEtapa: "vencido" }),
    deuda("deuda-hugo-actual", "hugo", "Servicio cobrado", 680000, sumarDias(hoy, -12), { estado: "pagada", ultimaEtapa: "gracias", pagadaEl: sumarDias(hoy, -2) }),
    deuda("deuda-hugo-anterior", "hugo", "Servicio anterior", 610000, sumarDias(primerDiaMesAnterior(hoy), -8), { estado: "pagada", ultimaEtapa: "gracias", pagadaEl: primerDiaMesAnterior(hoy) }),
  ];
  const historial: RegistroEnvio[] = [
    registro("hist-1", "bruno", ["deuda-bruno"], "previo", "bruno@ejemplo.test", sumarDias(hoy, -4)),
    registro("hist-2", "carla", ["deuda-carla-b"], "vencido", "carla@ejemplo.test", sumarDias(hoy, -6)),
    registro("hist-3", "diego", ["deuda-diego"], "aviso2", "diego@ejemplo.test", sumarDias(hoy, -6)),
  ];
  return { version: 1, deudores, deudas, config: { ...configPorDefecto(anio), negocio: "RAON Demo", emailDuenio: "cobranzas@raon.test" }, plantillas: structuredClone(plantillasPorDefecto), plantillaEstadoCuenta: structuredClone(plantillaEstadoCuentaPorDefecto), historial, actualizadoEl: hoy };
}

export function sumarDias(fecha: string, dias: number): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

function primerDiaMesAnterior(fecha: string): string { const [anio, mes] = fecha.split("-").map(Number); return new Date(Date.UTC(anio, mes - 2, 1)).toISOString().slice(0, 10); }
function deudor(id: string, nombre: string, email: string, telefono?: string, consentimiento = false): Deudor { return { id, nombre, email, ...(telefono ? { telefono } : {}), whatsappConsentimiento: consentimiento, pausado: false }; }
function deuda(id: string, deudorId: string, concepto: string, centavos: number, vencimiento: string, cambios: Partial<Deuda> = {}): Deuda { return { id, deudorId, concepto, centavos, moneda: "UYU", vencimiento, estado: "pendiente", ultimaEtapa: null, ...cambios }; }
function registro(id: string, deudorId: string, deudaIds: string[], etapa: Etapa, para: string, fecha: string): RegistroEnvio { return { id, deudorId, deudaIds, etapa, canal: "email", para, asunto: "Aviso de ejemplo", cuerpo: "Mensaje registrado con datos inventados.", estado: "marcado", creadoEl: `${fecha}T12:00:00.000Z` }; }
