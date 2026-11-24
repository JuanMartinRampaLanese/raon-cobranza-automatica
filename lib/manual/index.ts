import type { Deuda, Moneda } from "@/lib/dominio";
import { esFechaISO } from "@/lib/fechas";
import { normalizarMonto, normalizarTelefono } from "@/lib/importar";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface EdicionManual {
  concepto: string;
  monto: string;
  moneda: Moneda;
  vencimiento: string;
  email: string;
  telefono: string;
  whatsappConsentimiento: boolean;
}

export type ResultadoEdicion =
  | { ok: true; valor: EdicionManual & { centavos: number; telefono: string } }
  | { ok: false; errores: Partial<Record<keyof EdicionManual, string>> };

export function validarFechaPago(fecha: string): string | undefined {
  return esFechaISO(fecha) ? undefined : "Elegí una fecha válida";
}

export function validarEdicionManual(entrada: EdicionManual): ResultadoEdicion {
  const errores: Partial<Record<keyof EdicionManual, string>> = {};
  let centavos = 0;
  let telefono = "";
  if (!entrada.concepto.trim()) errores.concepto = "Escribí un concepto";
  try {
    centavos = normalizarMonto(entrada.monto);
    if (centavos <= 0) errores.monto = "El monto debe ser mayor que cero";
  } catch (error) {
    errores.monto = error instanceof Error ? error.message : "Monto inválido";
  }
  if (!esFechaISO(entrada.vencimiento)) errores.vencimiento = "Elegí una fecha válida";
  if (entrada.email.trim() && !EMAIL.test(entrada.email.trim())) errores.email = "Escribí un email válido";
  if (entrada.telefono.trim()) {
    try { telefono = normalizarTelefono(entrada.telefono); }
    catch (error) { errores.telefono = error instanceof Error ? error.message : "Teléfono inválido"; }
  }
  if (Object.keys(errores).length) return { ok: false, errores };
  return { ok: true, valor: { ...entrada, concepto: entrada.concepto.trim(), email: entrada.email.trim(), telefono, centavos } };
}

export function alternarPausaDeuda(deuda: Deuda): Deuda {
  if (deuda.estado === "pausada") return { ...deuda, estado: "pendiente" };
  if (deuda.estado === "pendiente") return { ...deuda, estado: "pausada" };
  return deuda;
}
