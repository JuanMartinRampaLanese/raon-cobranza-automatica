import { z } from "zod";

import type { EstadoCobranza } from "@/lib/almacen/tipos";

export const CLAVE_ALMACEN = "raon-cobranza:v1";
const MAX_HISTORIAL = 3000;

const etapaSchema = z.enum(["previo", "vencido", "aviso2", "aviso3", "humano", "gracias"]);
const monedaSchema = z.enum(["UYU", "USD", "ARS", "EUR"]);
const estadoDeudaSchema = z.enum(["pendiente", "pagada", "pausada", "pago_informado"]);
const deudorSchema = z.object({ id: z.string().min(1), idExterno: z.string().optional(), nombre: z.string().min(1), email: z.string().optional(), telefono: z.string().optional(), whatsappConsentimiento: z.boolean(), pausado: z.boolean() });
const deudaSchema = z.object({ id: z.string().min(1), idExterno: z.string().optional(), deudorId: z.string().min(1), concepto: z.string().min(1), centavos: z.number().int().nonnegative(), moneda: monedaSchema, vencimiento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), estado: estadoDeudaSchema, ultimaEtapa: etapaSchema.nullable(), fechaUltimaEtapa: z.string().optional(), pagadaEl: z.string().optional() });
const configSchema = z.object({ negocio: z.string(), datosPago: z.string(), emailDuenio: z.string(), etapas: z.array(z.object({ id: z.enum(["previo", "vencido", "aviso2", "aviso3"]), desde: z.number() })), diasAlertaHumano: z.number(), diasHabiles: z.array(z.number().int()), feriados: z.array(z.string()), canales: z.object({ email: z.boolean(), whatsapp: z.boolean() }), agruparPorDeudor: z.boolean() });
const plantillaSchema = z.object({ asunto: z.string(), cuerpo: z.string(), whatsapp: z.string() });
const plantillasSchema = z.object({ previo: plantillaSchema, vencido: plantillaSchema, aviso2: plantillaSchema, aviso3: plantillaSchema, humano: plantillaSchema, gracias: plantillaSchema });
const registroSchema = z.object({ id: z.string(), deudorId: z.string(), deudaIds: z.array(z.string()), etapa: z.enum(["previo", "vencido", "aviso2", "aviso3", "humano", "gracias", "estado_cuenta"]), canal: z.enum(["email", "whatsapp"]), para: z.string(), asunto: z.string().optional(), cuerpo: z.string(), estado: z.literal("marcado"), creadoEl: z.string() });

export const estadoCobranzaSchema: z.ZodType<EstadoCobranza> = z.object({ version: z.literal(1), deudores: z.array(deudorSchema), deudas: z.array(deudaSchema), config: configSchema, plantillas: plantillasSchema, plantillaEstadoCuenta: z.object({ asunto: z.string(), cuerpo: z.string() }).default({ asunto: "Estado de cuenta — {negocio}", cuerpo: "Hola {nombre}:\n\nTe enviamos tu estado de cuenta:\n{detalle}\n\nPodés pagar a: {datos_pago}\nVer el detalle o avisarnos que ya pagaste: {enlace}{pie}" }), historial: z.array(registroSchema), actualizadoEl: z.string() });

export interface ResultadoLectura { estado: EstadoCobranza | null; aviso?: string }
export interface ResultadoEscritura { guardado: boolean; aviso?: string }
export interface Almacen { leer(): ResultadoLectura; guardar(estado: EstadoCobranza): ResultadoEscritura; borrar(): void }
interface StorageMinimo { getItem(clave: string): string | null; setItem(clave: string, valor: string): void; removeItem(clave: string): void }

export function crearAlmacenLocal(storage?: StorageMinimo): Almacen {
  let memoria: EstadoCobranza | null = null;
  let disponible = Boolean(storage);
  return {
    leer() {
      if (!disponible || !storage) return { estado: memoria, aviso: avisoMemoria() };
      try {
        const crudo = storage.getItem(CLAVE_ALMACEN);
        if (!crudo) return { estado: memoria };
        const resultado = estadoCobranzaSchema.safeParse(JSON.parse(crudo));
        if (!resultado.success) {
          storage.removeItem(CLAVE_ALMACEN);
          memoria = null;
          return { estado: null, aviso: "Los datos guardados no eran válidos y se empezó de cero." };
        }
        memoria = limitarHistorial(resultado.data);
        return { estado: memoria };
      } catch {
        disponible = false;
        return { estado: memoria, aviso: avisoMemoria() };
      }
    },
    guardar(estado) {
      memoria = limitarHistorial(estadoCobranzaSchema.parse(estado));
      if (!disponible || !storage) return { guardado: false, aviso: avisoMemoria() };
      try {
        storage.setItem(CLAVE_ALMACEN, JSON.stringify(memoria));
        return { guardado: true };
      } catch {
        disponible = false;
        return { guardado: false, aviso: avisoMemoria() };
      }
    },
    borrar() {
      memoria = null;
      try { storage?.removeItem(CLAVE_ALMACEN); } catch { disponible = false; }
    },
  };
}

export function limitarHistorial(estado: EstadoCobranza): EstadoCobranza {
  return estado.historial.length <= MAX_HISTORIAL ? estado : { ...estado, historial: estado.historial.slice(-MAX_HISTORIAL) };
}

function avisoMemoria(): string {
  return "El navegador no permitió guardar. Los cambios siguen disponibles mientras esta pestaña esté abierta.";
}
