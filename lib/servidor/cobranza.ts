import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { leerEstadoOrganizacion } from "@/lib/almacen/supabase";
import { modoPruebaActivo } from "@/lib/canales/modo-prueba";
import { prepararEmail } from "@/lib/canales/preparar-email";
import { enviarConResend } from "@/lib/canales/resend";
import {
  procesarEnvios,
  type RepositorioEjecucion,
  type ResumenEjecucion,
} from "@/lib/cobranza/procesar";
import { crearTokenDeudor } from "@/lib/enlaces/token";
import { hoyEnMontevideo } from "@/lib/fechas";
import { calcularEnvios } from "@/lib/motor";
import { crearClienteSupabaseAdmin } from "@/lib/supabase/admin";

const organizacionSchema = z.object({
  id: z.string().uuid(),
  activada_el: z.string().nullable(),
});

export interface ResultadoOrganizacion extends ResumenEjecucion {
  organizacionId: string;
  advertencias: number;
}

export async function ejecutarCobranzaDiaria(): Promise<ResultadoOrganizacion[]> {
  const admin = crearClienteSupabaseAdmin();
  const consulta = await admin
    .from("organizaciones")
    .select("id, activada_el")
    .not("activada_el", "is", null)
    .order("id");
  if (consulta.error) throw new Error(consulta.error.message);
  const organizaciones = z.array(organizacionSchema).parse(consulta.data ?? []);
  const resultados: ResultadoOrganizacion[] = [];
  for (const organizacion of organizaciones) {
    resultados.push(await ejecutarCobranzaOrganizacion(organizacion.id, { admin }));
  }
  return resultados;
}

export async function ejecutarCobranzaOrganizacion(
  organizacionId: string,
  opciones: { activar?: boolean; admin?: SupabaseClient } = {},
): Promise<ResultadoOrganizacion> {
  const admin = opciones.admin ?? crearClienteSupabaseAdmin();
  if (opciones.activar) {
    const activacion = await admin
      .from("organizaciones")
      .update({ activada_el: new Date().toISOString() })
      .eq("id", organizacionId)
      .is("activada_el", null);
    if (activacion.error) throw new Error(activacion.error.message);
  }

  const estado = await leerEstadoOrganizacion(admin, organizacionId);
  const hoy = hoyEnMontevideo();
  const config = {
    ...estado.config,
    canales: { ...estado.config.canales, whatsapp: false },
  };
  const preliminar = calcularEnvios({
    deudores: estado.deudores,
    deudas: estado.deudas,
    config,
    plantillas: estado.plantillas,
    hoy,
  });
  const deudoresConEnvio = [
    ...new Set(
      preliminar.envios
        .filter((envio) => envio.etapa !== "humano")
        .map((envio) => envio.deudorId),
    ),
  ];
  const enlaces = new Map<string, string>();
  for (const deudorId of deudoresConEnvio) {
    enlaces.set(
      deudorId,
      await crearEnlaceDeudor(admin, organizacionId, deudorId),
    );
  }
  const calculo = calcularEnvios({
    deudores: estado.deudores,
    deudas: estado.deudas,
    config,
    plantillas: estado.plantillas,
    hoy,
    enlacePorDeudor: (deudorId) => enlaces.get(deudorId),
  });

  const repositorio = crearRepositorio(admin, organizacionId);
  const modoPrueba = modoPruebaActivo();
  const resumen = await procesarEnvios({
    envios: calculo.envios,
    actualizaciones: calculo.actualizaciones,
    repositorio,
    canal: {
      preparar(envio) {
        if (envio.canal !== "email") {
          throw new Error("WhatsApp todavía no está habilitado");
        }
        return prepararEmail(envio, {
          modoPrueba,
          emailPrueba: process.env.EMAIL_PRUEBA,
        });
      },
      enviar(envio, destino, mensajeId) {
        return enviarConResend(
          {
            para: destino.para,
            paraOriginal: destino.paraOriginal,
            asunto: destino.asunto,
            cuerpo: envio.cuerpo,
            texto: envio.cuerpo,
            html: envio.html ?? "",
          },
          estado.config.emailDuenio,
          mensajeId,
        );
      },
    },
  });
  return {
    organizacionId,
    advertencias: calculo.advertencias.length,
    ...resumen,
  };
}

function crearRepositorio(
  admin: SupabaseClient,
  organizacionId: string,
): RepositorioEjecucion {
  return {
    async reservar(mensajeId, envio, destino, actualizaciones) {
      const porDeuda = new Map(
        actualizaciones.map((actualizacion) => [
          actualizacion.deudaId,
          actualizacion.ultimaEtapa,
        ]),
      );
      const filas = envio.deudaIds.map((deudaId) => ({
        mensaje_id: mensajeId,
        organizacion_id: organizacionId,
        deuda_id: deudaId,
        deudor_id: envio.deudorId,
        etapa: porDeuda.get(deudaId) ?? envio.etapa,
        canal: envio.canal,
        para: destino.para,
        para_original: destino.paraOriginal,
        asunto: destino.asunto,
        cuerpo: destino.cuerpo,
        estado: "enviando",
      }));
      const reserva = await admin.from("envios").insert(filas);
      if (reserva.error?.code === "23505") return false;
      if (reserva.error) throw new Error(reserva.error.message);
      return true;
    },
    async marcarEnviado(mensajeId, idProveedor) {
      const resultado = await admin
        .from("envios")
        .update({
          estado: "enviado",
          id_proveedor: idProveedor,
          actualizado_el: new Date().toISOString(),
        })
        .eq("mensaje_id", mensajeId);
      if (resultado.error) throw new Error(resultado.error.message);
    },
    async marcarError(mensajeId, error) {
      const resultado = await admin
        .from("envios")
        .update({
          estado: "error",
          error: error.slice(0, 1000),
          actualizado_el: new Date().toISOString(),
        })
        .eq("mensaje_id", mensajeId);
      if (resultado.error) throw new Error(resultado.error.message);
    },
    async aplicarActualizaciones(actualizaciones) {
      await Promise.all(
        actualizaciones.map(async (actualizacion) => {
          const resultado = await admin
            .from("deudas")
            .update({
              ultima_etapa: actualizacion.ultimaEtapa,
              fecha_ultima_etapa: actualizacion.fechaUltimaEtapa,
              actualizado_el: new Date().toISOString(),
            })
            .eq("organizacion_id", organizacionId)
            .eq("id", actualizacion.deudaId);
          if (resultado.error) throw new Error(resultado.error.message);
        }),
      );
    },
  };
}

async function crearEnlaceDeudor(
  admin: SupabaseClient,
  organizacionId: string,
  deudorId: string,
): Promise<string> {
  const { token, hash: tokenHash } = crearTokenDeudor();
  const vence = new Date();
  vence.setUTCDate(vence.getUTCDate() + 60);
  const resultado = await admin.from("enlaces_deudor").insert({
    organizacion_id: organizacionId,
    deudor_id: deudorId,
    token_hash: tokenHash,
    vence_el: vence.toISOString(),
  });
  if (resultado.error) throw new Error(resultado.error.message);
  return `${obtenerUrlApp()}/p/${token}`;
}

function obtenerUrlApp(): string {
  const valor =
    process.env.APP_URL ??
    process.env.URL ??
    process.env.DEPLOY_PRIME_URL ??
    "http://localhost:3000";
  return valor.replace(/\/$/, "");
}
