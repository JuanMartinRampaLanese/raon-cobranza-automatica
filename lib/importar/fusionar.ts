import type { EstadoCobranza } from "@/lib/almacen/tipos";
import { crearEstadoVacio } from "@/lib/almacen";
import type { AdvertenciaImportacion, ReporteImportacion } from "@/lib/importar";

export function fusionarImportacion(estado: EstadoCobranza, reporte: ReporteImportacion): { estado: EstadoCobranza; advertencias: AdvertenciaImportacion[] } {
  const deudasAnteriores = new Map(estado.deudas.map((deuda) => [deuda.id, deuda]));
  const destinoDeudor = new Map<string, string>();
  for (const importada of reporte.deudas) {
    const anterior = deudasAnteriores.get(importada.id);
    if (anterior) destinoDeudor.set(importada.deudorId, anterior.deudorId);
  }
  const deudores = new Map(estado.deudores.map((deudor) => [deudor.id, deudor]));
  for (const importado of reporte.deudores) {
    const id = destinoDeudor.get(importado.id) ?? importado.id;
    const anterior = deudores.get(id);
    deudores.set(id, { ...anterior, ...importado, id, pausado: anterior?.pausado ?? importado.pausado });
  }
  const advertencias = [...reporte.advertencias];
  const deudas = new Map(estado.deudas.map((deuda) => [deuda.id, deuda]));
  for (const importada of reporte.deudas) {
    const anterior = deudas.get(importada.id);
    if (!anterior) { deudas.set(importada.id, importada); continue; }
    const estadoProtegido = ["pagada", "pausada", "pago_informado"].includes(anterior.estado) && importada.estado === "pendiente";
    if (estadoProtegido) advertencias.push({ fila: 0, motivo: `${importada.id}: se conservó el estado ${anterior.estado} de la aplicación` });
    deudas.set(importada.id, {
      ...anterior, ...importada, deudorId: anterior.deudorId,
      estado: estadoProtegido ? anterior.estado : importada.estado,
      ultimaEtapa: importada.ultimaEtapa ?? anterior.ultimaEtapa,
      ...(anterior.fechaUltimaEtapa ? { fechaUltimaEtapa: anterior.fechaUltimaEtapa } : {}),
      ...(anterior.pagadaEl ? { pagadaEl: anterior.pagadaEl } : {}),
    });
  }
  return { estado: { ...estado, datosEjemplo: false, deudores: [...deudores.values()], deudas: [...deudas.values()] }, advertencias };
}

export function aplicarImportacion(estado: EstadoCobranza | null, reporte: ReporteImportacion, hoy: string): { estado: EstadoCobranza; advertencias: AdvertenciaImportacion[]; reemplazoEjemplo: boolean } {
  const base = estado ?? crearEstadoVacio(hoy);
  if (base.datosEjemplo) {
    return {
      estado: { ...base, datosEjemplo: false, deudores: reporte.deudores, deudas: reporte.deudas, historial: [], actualizadoEl: hoy },
      advertencias: reporte.advertencias,
      reemplazoEjemplo: true,
    };
  }
  const fusion = fusionarImportacion(base, reporte);
  return { ...fusion, estado: { ...fusion.estado, actualizadoEl: hoy }, reemplazoEjemplo: false };
}
