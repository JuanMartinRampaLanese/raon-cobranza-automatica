import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { configCobranzaSchema } from "@/lib/almacen";
import { modoPruebaActivo } from "@/lib/canales/modo-prueba";
import { prepararEmail } from "@/lib/canales/preparar-email";
import { enviarConResend } from "@/lib/canales/resend";
import type { Deuda, Moneda } from "@/lib/dominio";
import type { AccionPortal } from "@/lib/enlaces/accion";
import { procesarAccionConEfectos } from "@/lib/enlaces/procesar-accion";
import { hashTokenDeudor, tokenDeudorSchema } from "@/lib/enlaces/token";
import { crearClienteSupabaseAdmin } from "@/lib/supabase/admin";

const enlaceSchema = z.object({
  organizacion_id: z.string().uuid(),
  deudor_id: z.string(),
  vence_el: z.string(),
});
const deudorSchema = z.object({ nombre: z.string(), pausado: z.boolean() });
const deudaSchema = z.object({
  id: z.string(),
  deudor_id: z.string(),
  concepto: z.string(),
  centavos: z.coerce.number().int(),
  moneda: z.enum(["UYU", "USD", "ARS", "EUR"]),
  vencimiento: z.string(),
  estado: z.enum(["pendiente", "pagada", "pausada", "pago_informado"]),
  ultima_etapa: z.enum(["previo", "vencido", "aviso2", "aviso3", "humano", "gracias"]).nullable(),
  fecha_ultima_etapa: z.string().nullable(),
  pagada_el: z.string().nullable(),
});
const organizacionSchema = z.object({
  nombre: z.string(),
  config: z.unknown(),
});

export interface PortalDeudor {
  organizacionId: string;
  deudorId: string;
  negocio: string;
  nombre: string;
  datosPago: string;
  emailDuenio: string;
  deudas: Pick<Deuda, "id" | "concepto" | "centavos" | "moneda" | "vencimiento" | "estado">[];
}

export async function buscarPortalDeudor(
  token: string,
): Promise<PortalDeudor | null> {
  if (!tokenDeudorSchema.safeParse(token).success) return null;
  const admin = crearClienteSupabaseAdmin();
  const enlace = await admin
    .from("enlaces_deudor")
    .select("organizacion_id, deudor_id, vence_el")
    .eq("token_hash", hashTokenDeudor(token))
    .gt("vence_el", new Date().toISOString())
    .maybeSingle();
  if (enlace.error || !enlace.data) return null;
  const filaEnlace = enlaceSchema.parse(enlace.data);
  const [organizacion, deudor, deudas] = await Promise.all([
    admin
      .from("organizaciones")
      .select("nombre, config")
      .eq("id", filaEnlace.organizacion_id)
      .single(),
    admin
      .from("deudores")
      .select("nombre, pausado")
      .eq("organizacion_id", filaEnlace.organizacion_id)
      .eq("id", filaEnlace.deudor_id)
      .single(),
    admin
      .from("deudas")
      .select("id, deudor_id, concepto, centavos, moneda, vencimiento, estado, ultima_etapa, fecha_ultima_etapa, pagada_el")
      .eq("organizacion_id", filaEnlace.organizacion_id)
      .eq("deudor_id", filaEnlace.deudor_id)
      .in("estado", ["pendiente", "pausada", "pago_informado"])
      .order("vencimiento"),
  ]);
  if (organizacion.error || deudor.error || deudas.error) return null;
  const filaOrganizacion = organizacionSchema.parse(organizacion.data);
  const config = configCobranzaSchema.parse(filaOrganizacion.config);
  const filaDeudor = deudorSchema.parse(deudor.data);
  const filasDeuda = z.array(deudaSchema).parse(deudas.data ?? []);
  return {
    organizacionId: filaEnlace.organizacion_id,
    deudorId: filaEnlace.deudor_id,
    negocio: config.negocio || filaOrganizacion.nombre,
    nombre: filaDeudor.nombre,
    datosPago: config.datosPago,
    emailDuenio: config.emailDuenio,
    deudas: filasDeuda.map((deuda) => ({
      id: deuda.id,
      concepto: deuda.concepto,
      centavos: deuda.centavos,
      moneda: deuda.moneda as Moneda,
      vencimiento: deuda.vencimiento,
      estado: deuda.estado,
    })),
  };
}

export async function registrarAccionPortal(
  token: string,
  accion: AccionPortal,
): Promise<boolean> {
  const portal = await buscarPortalDeudor(token);
  if (!portal) return false;
  const admin = crearClienteSupabaseAdmin();
  await procesarAccionConEfectos({
    aplicarCambio: () => aplicarAccionPortal(admin, portal, accion),
    registrarEvento: () => registrarEventoPortal(admin, portal, accion),
    notificar: () => notificarAccionPortal(portal, accion),
  });
  return true;
}

async function aplicarAccionPortal(
  admin: SupabaseClient,
  portal: PortalDeudor,
  accion: AccionPortal,
): Promise<boolean> {
  if (accion.tipo === "pago_informado") {
    const actualizacion = await admin
      .from("deudas")
      .update({ estado: "pago_informado", actualizado_el: new Date().toISOString() })
      .eq("organizacion_id", portal.organizacionId)
      .eq("deudor_id", portal.deudorId)
      .in("estado", ["pendiente", "pausada"])
      .select("id");
    if (actualizacion.error) throw new Error(actualizacion.error.message);
    return z.array(z.object({ id: z.string() })).parse(actualizacion.data ?? [])
      .length > 0;
  } else {
    const actualizacion = await admin
      .from("deudores")
      .update({ pausado: true, actualizado_el: new Date().toISOString() })
      .eq("organizacion_id", portal.organizacionId)
      .eq("id", portal.deudorId)
      .eq("pausado", false)
      .select("id");
    if (actualizacion.error) throw new Error(actualizacion.error.message);
    return z.array(z.object({ id: z.string() })).parse(actualizacion.data ?? [])
      .length > 0;
  }
}

async function registrarEventoPortal(
  admin: SupabaseClient,
  portal: PortalDeudor,
  accion: AccionPortal,
): Promise<void> {
  const evento = await admin.from("eventos").insert({
    organizacion_id: portal.organizacionId,
    deudor_id: portal.deudorId,
    tipo: accion.tipo,
    datos:
      accion.tipo === "coordinar"
        ? { mensaje: accion.mensaje?.trim() || null }
        : { deuda_ids: portal.deudas.map((deuda) => deuda.id) },
  });
  if (evento.error) throw new Error(evento.error.message);
}

async function notificarAccionPortal(
  portal: PortalDeudor,
  accion: AccionPortal,
): Promise<void> {
  const asunto =
    accion.tipo === "pago_informado"
      ? `${portal.nombre} informó un pago`
      : `${portal.nombre} quiere coordinar`;
  const cuerpo =
    accion.tipo === "pago_informado"
      ? `${portal.nombre} marcó “Ya pagué” en su estado de cuenta. Confirmá el pago antes de cerrar las deudas.`
      : `${portal.nombre} pidió coordinar el pago.${accion.mensaje?.trim() ? `\n\nMensaje: ${accion.mensaje.trim()}` : ""}`;
  const preparado = prepararEmail(
    {
      deudorId: portal.deudorId,
      deudaIds: portal.deudas.map((deuda) => deuda.id),
      etapa: "humano",
      canal: "email",
      para: portal.emailDuenio,
      asunto,
      cuerpo,
      claves: [],
    },
    {
      modoPrueba: modoPruebaActivo(),
      emailPrueba: process.env.EMAIL_PRUEBA,
    },
  );
  await enviarConResend(
    preparado,
    portal.emailDuenio,
    `evento-${crypto.randomUUID()}`,
  );
}
