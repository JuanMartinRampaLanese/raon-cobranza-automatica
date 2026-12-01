import { z } from "zod";

import type { EstadoCobranza } from "@/lib/almacen/tipos";
import { configPorDefecto } from "@/lib/dominio";
import { esFechaISO } from "@/lib/fechas";
import { plantillaEstadoCuentaPorDefecto, plantillasPorDefecto } from "@/lib/plantillas";

export const CLAVE_ALMACEN = "raon-cobranza:v1";
const MAX_HISTORIAL = 3000;

const etapaSchema = z.enum(["previo", "vencido", "aviso2", "aviso3", "humano", "gracias"]);
const monedaSchema = z.enum(["UYU", "USD", "ARS", "EUR"]);
const estadoDeudaSchema = z.enum(["pendiente", "pagada", "pausada", "pago_informado"]);
const deudorSchema = z.object({ id: z.string().min(1), idExterno: z.string().optional(), nombre: z.string().min(1), email: z.string().optional(), telefono: z.string().optional(), whatsappConsentimiento: z.boolean(), pausado: z.boolean() });
const fechaSchema = z.string().refine(esFechaISO, "Usá una fecha válida con formato AAAA-MM-DD");
const deudaSchema = z.object({ id: z.string().min(1), idExterno: z.string().optional(), deudorId: z.string().min(1), concepto: z.string().min(1), centavos: z.number().int().nonnegative(), moneda: monedaSchema, vencimiento: fechaSchema, estado: estadoDeudaSchema, ultimaEtapa: etapaSchema.nullable(), fechaUltimaEtapa: fechaSchema.optional(), pagadaEl: fechaSchema.optional() });
const ETAPAS_CONFIG = ["previo", "vencido", "aviso2", "aviso3"] as const;
export const configCobranzaSchema = z.object({
  negocio: z.string().trim().min(1, "Escribí el nombre del negocio"),
  datosPago: z.string().trim().min(1, "Escribí los datos de pago"),
  emailDuenio: z.email("Escribí un email válido"),
  etapas: z.array(z.object({ id: z.enum(ETAPAS_CONFIG), desde: z.number().int() })).length(4),
  diasAlertaHumano: z.number().int().positive(),
  diasHabiles: z.array(z.number().int().min(1).max(7)).min(1, "Elegí al menos un día hábil"),
  feriados: z.array(fechaSchema),
  canales: z.object({ email: z.boolean(), whatsapp: z.boolean() }),
  agruparPorDeudor: z.boolean(),
}).superRefine((config, contexto) => {
  const ids = config.etapas.map((etapa) => etapa.id);
  if (ids.some((id, indice) => id !== ETAPAS_CONFIG[indice])) contexto.addIssue({ code: "custom", path: ["etapas"], message: "Las etapas deben mantener el orden previo, vencido, aviso 2 y aviso 3" });
  const dias = config.etapas.map((etapa) => etapa.desde);
  if (dias[0] >= 0 || dias.some((dia, indice) => indice > 0 && dia - dias[indice - 1] < 1) || config.diasAlertaHumano - dias.at(-1)! < 1) contexto.addIssue({ code: "custom", path: ["etapas"], message: "Separá cada etapa por al menos un día y dejá el aviso previo antes del vencimiento" });
  if (new Set(config.diasHabiles).size !== config.diasHabiles.length) contexto.addIssue({ code: "custom", path: ["diasHabiles"], message: "No repitas días hábiles" });
});
const plantillaSchema = z.object({ asunto: z.string(), cuerpo: z.string(), whatsapp: z.string() });
const plantillasSchema = z.object({ previo: plantillaSchema, vencido: plantillaSchema, aviso2: plantillaSchema, aviso3: plantillaSchema, humano: plantillaSchema, gracias: plantillaSchema });
const registroSchema = z.object({ id: z.string(), deudorId: z.string(), deudaIds: z.array(z.string()), etapa: z.enum(["previo", "vencido", "aviso2", "aviso3", "humano", "gracias", "estado_cuenta"]), canal: z.enum(["email", "whatsapp"]), para: z.string(), asunto: z.string().optional(), cuerpo: z.string(), estado: z.enum(["marcado", "enviando", "enviado", "error"]), paraOriginal: z.string().optional(), error: z.string().optional(), idProveedor: z.string().optional(), creadoEl: z.string() });

export const estadoCobranzaSchema: z.ZodType<EstadoCobranza> = z.object({ version: z.literal(1), datosEjemplo: z.boolean().default(false), deudores: z.array(deudorSchema), deudas: z.array(deudaSchema), config: configCobranzaSchema, plantillas: plantillasSchema, plantillaEstadoCuenta: z.object({ asunto: z.string(), cuerpo: z.string() }).default({ asunto: "Estado de cuenta — {negocio}", cuerpo: "Hola {nombre}:\n\nTe enviamos tu estado de cuenta:\n{detalle}\n\nPodés pagar a: {datos_pago}\nVer el detalle o avisarnos que ya pagaste: {enlace}{pie}" }), historial: z.array(registroSchema), actualizadoEl: fechaSchema });

export function crearEstadoVacio(hoy: string): EstadoCobranza {
  return {
    version: 1,
    datosEjemplo: false,
    deudores: [],
    deudas: [],
    config: configPorDefecto(Number(hoy.slice(0, 4))),
    plantillas: structuredClone(plantillasPorDefecto),
    plantillaEstadoCuenta: structuredClone(plantillaEstadoCuentaPorDefecto),
    historial: [],
    actualizadoEl: hoy,
  };
}

export interface ResultadoLectura { estado: EstadoCobranza | null; aviso?: string }
export interface ResultadoEscritura { guardado: boolean; aviso?: string }
export interface Almacen {
  leer(): Promise<ResultadoLectura>;
  guardar(estado: EstadoCobranza): Promise<ResultadoEscritura>;
  borrar(): Promise<void>;
}
interface StorageMinimo { getItem(clave: string): string | null; setItem(clave: string, valor: string): void; removeItem(clave: string): void }

export function crearAlmacenLocal(storage?: StorageMinimo): Almacen {
  let memoria: EstadoCobranza | null = null;
  let disponible = Boolean(storage);
  return {
    async leer() {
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
    async guardar(estado) {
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
    async borrar() {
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
