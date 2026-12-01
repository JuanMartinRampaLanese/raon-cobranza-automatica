import { z } from "zod";

import {
  configCobranzaSchema,
  estadoCobranzaSchema,
  type Almacen,
  type ResultadoEscritura,
  type ResultadoLectura,
} from "@/lib/almacen";
import type { EstadoCobranza, EtapaHistorial, RegistroEnvio } from "@/lib/almacen/tipos";
import type { Etapa } from "@/lib/dominio";
import { ORDEN_ETAPAS } from "@/lib/dominio";
import { plantillaEstadoCuentaPorDefecto, plantillasPorDefecto } from "@/lib/plantillas";
import { crearClienteSupabaseNavegador } from "@/lib/supabase/cliente";

type ClienteSupabase = ReturnType<typeof crearClienteSupabaseNavegador>;

const miembroSchema = z.object({ organizacion_id: z.string().uuid() });
const organizacionSchema = z.object({
  nombre: z.string(),
  config: z.unknown(),
  actualizado_el: z.string(),
});
const deudorFilaSchema = z.object({
  id: z.string(),
  id_externo: z.string().nullable(),
  nombre: z.string(),
  email: z.string().nullable(),
  telefono: z.string().nullable(),
  whatsapp_consentimiento_el: z.string().nullable(),
  pausado: z.boolean(),
});
const deudaFilaSchema = z.object({
  id: z.string(),
  id_externo: z.string().nullable(),
  deudor_id: z.string(),
  concepto: z.string(),
  centavos: z.coerce.number().int().nonnegative(),
  moneda: z.enum(["UYU", "USD", "ARS", "EUR"]),
  vencimiento: z.string(),
  estado: z.enum(["pendiente", "pagada", "pausada", "pago_informado"]),
  ultima_etapa: z.enum(["previo", "vencido", "aviso2", "aviso3", "humano", "gracias"]).nullable(),
  fecha_ultima_etapa: z.string().nullable(),
  pagada_el: z.string().nullable(),
});
const plantillaFilaSchema = z.object({
  etapa: z.enum(["previo", "vencido", "aviso2", "aviso3", "humano", "gracias", "estado_cuenta"]),
  asunto: z.string(),
  cuerpo: z.string(),
  whatsapp: z.string(),
});
const envioFilaSchema = z.object({
  id: z.string(),
  mensaje_id: z.string(),
  deuda_id: z.string(),
  deudor_id: z.string(),
  etapa: z.enum(["previo", "vencido", "aviso2", "aviso3", "humano", "gracias", "estado_cuenta"]),
  canal: z.enum(["email", "whatsapp"]),
  para: z.string(),
  para_original: z.string(),
  asunto: z.string().nullable(),
  cuerpo: z.string(),
  estado: z.enum(["enviando", "enviado", "error"]),
  error: z.string().nullable(),
  id_proveedor: z.string().nullable(),
  creado_el: z.string(),
});

export function crearAlmacenSupabase(
  cliente: ClienteSupabase = crearClienteSupabaseNavegador(),
): Almacen {
  return {
    async leer() {
      try {
        return await leerEstado(cliente);
      } catch (error) {
        return {
          estado: null,
          aviso:
            error instanceof Error
              ? error.message
              : "No pudimos leer los datos de la cuenta.",
        };
      }
    },
    async guardar(estado) {
      try {
        await guardarEstado(cliente, estado);
        return { guardado: true };
      } catch (error) {
        return resultadoError(error);
      }
    },
    async borrar() {
      const organizacionId = await obtenerOrganizacionId(cliente);
      const deuda = await cliente.from("deudas").delete().eq("organizacion_id", organizacionId);
      if (deuda.error) throw new Error(deuda.error.message);
      const deudor = await cliente.from("deudores").delete().eq("organizacion_id", organizacionId);
      if (deudor.error) throw new Error(deudor.error.message);
    },
  };
}

async function leerEstado(cliente: ClienteSupabase): Promise<ResultadoLectura> {
  const organizacionId = await obtenerOrganizacionId(cliente);
  return { estado: await leerEstadoOrganizacion(cliente, organizacionId) };
}

export async function leerEstadoOrganizacion(
  cliente: ClienteSupabase,
  organizacionId: string,
): Promise<EstadoCobranza> {
  const [organizacion, deudores, deudas, plantillas, envios] = await Promise.all([
    cliente.from("organizaciones").select("nombre, config, actualizado_el").eq("id", organizacionId).single(),
    cliente.from("deudores").select("id, id_externo, nombre, email, telefono, whatsapp_consentimiento_el, pausado").eq("organizacion_id", organizacionId).order("id"),
    cliente.from("deudas").select("id, id_externo, deudor_id, concepto, centavos, moneda, vencimiento, estado, ultima_etapa, fecha_ultima_etapa, pagada_el").eq("organizacion_id", organizacionId).order("id"),
    cliente.from("plantillas").select("etapa, asunto, cuerpo, whatsapp").eq("organizacion_id", organizacionId),
    cliente.from("envios").select("id, mensaje_id, deuda_id, deudor_id, etapa, canal, para, para_original, asunto, cuerpo, estado, error, id_proveedor, creado_el").eq("organizacion_id", organizacionId).order("creado_el"),
  ]);
  for (const consulta of [organizacion, deudores, deudas, plantillas, envios]) {
    if (consulta.error) throw new Error(consulta.error.message);
  }

  const filaOrganizacion = organizacionSchema.parse(organizacion.data);
  const config = configCobranzaSchema.parse(filaOrganizacion.config);
  const filasPlantillas = z.array(plantillaFilaSchema).parse(plantillas.data ?? []);
  const conjuntoPlantillas = structuredClone(plantillasPorDefecto);
  let plantillaEstadoCuenta = structuredClone(plantillaEstadoCuentaPorDefecto);
  for (const fila of filasPlantillas) {
    if (fila.etapa === "estado_cuenta") {
      plantillaEstadoCuenta = { asunto: fila.asunto, cuerpo: fila.cuerpo };
    } else {
      conjuntoPlantillas[fila.etapa] = {
        asunto: fila.asunto,
        cuerpo: fila.cuerpo,
        whatsapp: fila.whatsapp,
      };
    }
  }

  const candidato: EstadoCobranza = {
    version: 1,
    datosEjemplo: false,
    deudores: z.array(deudorFilaSchema).parse(deudores.data ?? []).map((fila) => ({
      id: fila.id,
      ...(fila.id_externo ? { idExterno: fila.id_externo } : {}),
      nombre: fila.nombre,
      ...(fila.email ? { email: fila.email } : {}),
      ...(fila.telefono ? { telefono: fila.telefono } : {}),
      whatsappConsentimiento: Boolean(fila.whatsapp_consentimiento_el),
      pausado: fila.pausado,
    })),
    deudas: z.array(deudaFilaSchema).parse(deudas.data ?? []).map((fila) => ({
      id: fila.id,
      ...(fila.id_externo ? { idExterno: fila.id_externo } : {}),
      deudorId: fila.deudor_id,
      concepto: fila.concepto,
      centavos: fila.centavos,
      moneda: fila.moneda,
      vencimiento: fila.vencimiento,
      estado: fila.estado,
      ultimaEtapa: fila.ultima_etapa,
      ...(fila.fecha_ultima_etapa ? { fechaUltimaEtapa: fila.fecha_ultima_etapa } : {}),
      ...(fila.pagada_el ? { pagadaEl: fila.pagada_el } : {}),
    })),
    config: { ...config, negocio: config.negocio || filaOrganizacion.nombre },
    plantillas: conjuntoPlantillas,
    plantillaEstadoCuenta,
    historial: agruparHistorial(z.array(envioFilaSchema).parse(envios.data ?? [])),
    actualizadoEl: filaOrganizacion.actualizado_el.slice(0, 10),
  };
  return estadoCobranzaSchema.parse(candidato);
}

async function guardarEstado(
  cliente: ClienteSupabase,
  estadoSinValidar: EstadoCobranza,
): Promise<void> {
  const estado = estadoCobranzaSchema.parse(estadoSinValidar);
  const organizacionId = await obtenerOrganizacionId(cliente);
  const ahora = new Date().toISOString();
  const organizacion = await cliente
    .from("organizaciones")
    .update({
      nombre: estado.config.negocio,
      config: estado.config,
      actualizado_el: ahora,
    })
    .eq("id", organizacionId);
  if (organizacion.error) throw new Error(organizacion.error.message);

  if (estado.deudores.length > 0) {
    const deudores = await cliente.from("deudores").upsert(
      estado.deudores.map((deudor) => ({
      organizacion_id: organizacionId,
      id: deudor.id,
      id_externo: deudor.idExterno ?? null,
      nombre: deudor.nombre,
      email: deudor.email ?? null,
      telefono: deudor.telefono ?? null,
      whatsapp_consentimiento_el: deudor.whatsappConsentimiento ? ahora : null,
      pausado: deudor.pausado,
      actualizado_el: ahora,
    })),
      { onConflict: "organizacion_id,id" },
    );
    if (deudores.error) throw new Error(deudores.error.message);
  }

  if (estado.deudas.length > 0) {
    const deudas = await cliente.from("deudas").upsert(
      estado.deudas.map((deuda) => ({
      organizacion_id: organizacionId,
      id: deuda.id,
      id_externo: deuda.idExterno ?? null,
      deudor_id: deuda.deudorId,
      concepto: deuda.concepto,
      centavos: deuda.centavos,
      moneda: deuda.moneda,
      vencimiento: deuda.vencimiento,
      estado: deuda.estado,
      ultima_etapa: deuda.ultimaEtapa,
      fecha_ultima_etapa: deuda.fechaUltimaEtapa ?? null,
      pagada_el: deuda.pagadaEl ?? null,
      actualizado_el: ahora,
    })),
      { onConflict: "organizacion_id,id" },
    );
    if (deudas.error) throw new Error(deudas.error.message);
  }

  await borrarAusentes(cliente, "deudas", organizacionId, estado.deudas.map(({ id }) => id));
  await borrarAusentes(cliente, "deudores", organizacionId, estado.deudores.map(({ id }) => id));

  const filasPlantilla = [
    ...Object.entries(estado.plantillas).map(([etapa, plantilla]) => ({
      organizacion_id: organizacionId,
      etapa,
      ...plantilla,
      actualizado_el: ahora,
    })),
    {
      organizacion_id: organizacionId,
      etapa: "estado_cuenta",
      asunto: estado.plantillaEstadoCuenta.asunto,
      cuerpo: estado.plantillaEstadoCuenta.cuerpo,
      whatsapp: "",
      actualizado_el: ahora,
    },
  ];
  const plantillas = await cliente
    .from("plantillas")
    .upsert(filasPlantilla, { onConflict: "organizacion_id,etapa" });
  if (plantillas.error) throw new Error(plantillas.error.message);
}

async function borrarAusentes(
  cliente: ClienteSupabase,
  tabla: "deudas" | "deudores",
  organizacionId: string,
  presentes: string[],
) {
  const consulta = await cliente
    .from(tabla)
    .select("id")
    .eq("organizacion_id", organizacionId);
  if (consulta.error) throw new Error(consulta.error.message);
  const ids = z.array(z.object({ id: z.string() })).parse(consulta.data ?? [])
    .map(({ id }) => id)
    .filter((id) => !presentes.includes(id));
  if (ids.length === 0) return;
  const borrado = await cliente
    .from(tabla)
    .delete()
    .eq("organizacion_id", organizacionId)
    .in("id", ids);
  if (borrado.error) throw new Error(borrado.error.message);
}

async function obtenerOrganizacionId(cliente: ClienteSupabase): Promise<string> {
  const consulta = await cliente
    .from("miembros")
    .select("organizacion_id")
    .order("creado_el")
    .limit(1)
    .maybeSingle();
  if (consulta.error) throw new Error(consulta.error.message);
  if (!consulta.data) throw new Error("La cuenta todavía no tiene una organización.");
  return miembroSchema.parse(consulta.data).organizacion_id;
}

export function agruparHistorial(
  filas: z.infer<typeof envioFilaSchema>[],
): RegistroEnvio[] {
  const grupos = new Map<string, z.infer<typeof envioFilaSchema>[]>();
  for (const fila of filas) {
    const grupo = grupos.get(fila.mensaje_id) ?? [];
    grupo.push(fila);
    grupos.set(fila.mensaje_id, grupo);
  }
  return [...grupos.entries()].map(([mensajeId, grupo]) => {
    const primera = grupo[0];
    const etapa = grupo.reduce<EtapaHistorial>(
      (mayor, fila) => etapaMayor(mayor, fila.etapa),
      primera.etapa,
    );
    return {
      id: mensajeId,
      deudorId: primera.deudor_id,
      deudaIds: grupo.map((fila) => fila.deuda_id),
      etapa,
      canal: primera.canal,
      para: primera.para_original,
      paraOriginal: primera.para_original,
      ...(primera.asunto ? { asunto: primera.asunto } : {}),
      cuerpo: primera.cuerpo,
      estado: primera.estado,
      ...(primera.error ? { error: primera.error } : {}),
      ...(primera.id_proveedor ? { idProveedor: primera.id_proveedor } : {}),
      creadoEl: primera.creado_el,
    };
  });
}

function etapaMayor(a: EtapaHistorial, b: EtapaHistorial): EtapaHistorial {
  if (a === "estado_cuenta" || b === "estado_cuenta") return "estado_cuenta";
  return ORDEN_ETAPAS.indexOf(b as Etapa) > ORDEN_ETAPAS.indexOf(a as Etapa)
    ? b
    : a;
}

function resultadoError(error: unknown): ResultadoEscritura {
  return {
    guardado: false,
    aviso:
      error instanceof Error
        ? `No pudimos guardar en la cuenta: ${error.message}`
        : "No pudimos guardar en la cuenta.",
  };
}
