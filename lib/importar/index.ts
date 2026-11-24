import type { Deuda, Deudor, EstadoDeuda, Etapa, Moneda } from "@/lib/dominio";
import { esFechaISO } from "@/lib/fechas";
import { compararTexto } from "@/lib/orden";

const monedas = new Set<Moneda>(["UYU", "USD", "ARS", "EUR"]);

const sinonimos = {
  id: ["id"],
  nombre: ["cliente", "nombre", "deudor"],
  email: ["email", "mail", "correo"],
  telefono: ["telefono", "celular", "whatsapp"],
  concepto: ["concepto", "detalle"],
  monto: ["monto", "importe"],
  moneda: ["moneda"],
  vencimiento: ["vencimiento", "fechadevencimiento"],
  estado: ["estado"],
  consentimiento: ["consentimientowhatsapp"],
  ultimoAviso: ["ultimoaviso"],
} as const;

export interface ErrorImportacion {
  fila: number;
  motivo: string;
}

export interface AdvertenciaImportacion {
  fila: number;
  motivo: string;
}

export interface ReporteImportacion {
  deudores: Deudor[];
  deudas: Deuda[];
  filasImportadas: number;
  errores: ErrorImportacion[];
  advertencias: AdvertenciaImportacion[];
}

export function importarFilas(entrada: unknown[]): ReporteImportacion {
  const errores: ErrorImportacion[] = [];
  const advertencias: AdvertenciaImportacion[] = [];
  const deudoresPorClave = new Map<string, Deudor>();
  const deudasPorId = new Map<string, Deuda>();
  let filasImportadas = 0;

  entrada.forEach((desconocida, indice) => {
    const numeroFila = indice + 2;
    if (!esRegistro(desconocida)) {
      errores.push({ fila: numeroFila, motivo: "La fila no tiene un formato válido" });
      return;
    }

    try {
      const fila = normalizarClaves(desconocida);
      const id = requerido(fila, sinonimos.id, "id");
      const nombre = requerido(fila, sinonimos.nombre, "cliente/nombre/deudor");
      const concepto = requerido(fila, sinonimos.concepto, "concepto/detalle");
      const email = opcional(fila, sinonimos.email)?.toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email inválido");
      const telefonoCrudo = opcional(fila, sinonimos.telefono);
      const telefono = telefonoCrudo ? normalizarTelefono(telefonoCrudo) : undefined;
      const moneda = normalizarMoneda(opcional(fila, sinonimos.moneda) ?? "UYU");
      const centavos = normalizarMonto(valor(fila, sinonimos.monto));
      const vencimiento = normalizarFecha(valor(fila, sinonimos.vencimiento));
      const estado = normalizarEstado(opcional(fila, sinonimos.estado) ?? "pendiente");
      const ultimaEtapa = normalizarEtapa(opcional(fila, sinonimos.ultimoAviso));
      const consentimiento = normalizarBooleano(opcional(fila, sinonimos.consentimiento));
      const clave = email ? `email:${email}` : telefono ? `tel:${telefono}` : `nombre:${normalizarTexto(nombre)}`;
      const deudorId = `deudor-${hashCorto(clave)}`;
      const anterior = deudoresPorClave.get(clave);
      deudoresPorClave.set(clave, {
        id: deudorId,
        nombre,
        ...(email ?? anterior?.email ? { email: email ?? anterior?.email } : {}),
        ...(telefono ?? anterior?.telefono ? { telefono: telefono ?? anterior?.telefono } : {}),
        whatsappConsentimiento: Boolean(consentimiento || anterior?.whatsappConsentimiento),
        pausado: anterior?.pausado ?? false,
      });
      deudasPorId.set(id, {
        id,
        idExterno: id,
        deudorId,
        concepto,
        centavos,
        moneda,
        vencimiento,
        estado,
        ultimaEtapa,
      });
      if (!email && !telefono) {
        advertencias.push({ fila: numeroFila, motivo: "El deudor no tiene email ni teléfono" });
      }
      if (telefono && !consentimiento) {
        advertencias.push({ fila: numeroFila, motivo: "WhatsApp sin consentimiento registrado" });
      }
      filasImportadas += 1;
    } catch (error) {
      errores.push({
        fila: numeroFila,
        motivo: error instanceof Error ? error.message : "Error de importación",
      });
    }
  });

  return {
    deudores: [...deudoresPorClave.values()].sort((a, b) => compararTexto(a.id, b.id)),
    deudas: [...deudasPorId.values()].sort((a, b) => compararTexto(a.id, b.id)),
    filasImportadas,
    errores,
    advertencias,
  };
}

export function normalizarMonto(entrada: unknown): number {
  if (typeof entrada === "number") {
    if (!Number.isFinite(entrada)) throw new Error("Monto inválido");
    return aCentavos(entrada);
  }
  if (typeof entrada !== "string" || !entrada.trim()) throw new Error("Falta monto/importe");
  let limpio = entrada.replace(/[^\d,.-]/g, "");
  if (!limpio || limpio === "-") throw new Error("Monto inválido");
  const ultimaComa = limpio.lastIndexOf(",");
  const ultimoPunto = limpio.lastIndexOf(".");
  if (ultimaComa >= 0 && ultimoPunto >= 0) {
    const decimal = ultimaComa > ultimoPunto ? "," : ".";
    const miles = decimal === "," ? "." : ",";
    limpio = normalizarSeparadores(limpio.replaceAll(miles, ""), decimal);
  } else {
    const separador = ultimaComa >= 0 ? "," : ultimoPunto >= 0 ? "." : null;
    if (separador) {
      const partes = limpio.split(separador);
      const pareceDecimal = partes.at(-1)?.length !== 3;
      limpio = pareceDecimal
        ? normalizarSeparadores(limpio, separador)
        : limpio.replaceAll(separador, "");
    }
  }
  const numero = Number(limpio);
  if (!Number.isFinite(numero)) throw new Error("Monto inválido");
  return aCentavos(numero);
}

export function normalizarFecha(entrada: unknown): string {
  if (entrada instanceof Date && !Number.isNaN(entrada.getTime())) {
    return `${entrada.getUTCFullYear()}-${dos(entrada.getUTCMonth() + 1)}-${dos(entrada.getUTCDate())}`;
  }
  if (typeof entrada === "number" && Number.isFinite(entrada)) {
    const fecha = new Date(Date.UTC(1899, 11, 30) + Math.round(entrada) * 86_400_000);
    return `${fecha.getUTCFullYear()}-${dos(fecha.getUTCMonth() + 1)}-${dos(fecha.getUTCDate())}`;
  }
  if (typeof entrada !== "string") throw new Error("Falta vencimiento");
  const texto = entrada.trim();
  if (esFechaISO(texto)) return texto;
  const ddmmaa = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto);
  if (ddmmaa) {
    const fecha = `${ddmmaa[3]}-${dos(Number(ddmmaa[2]))}-${dos(Number(ddmmaa[1]))}`;
    if (esFechaISO(fecha)) return fecha;
  }
  throw new Error("Fecha de vencimiento inválida");
}

export function normalizarTelefono(entrada: string): string {
  const tieneMas = entrada.trim().startsWith("+");
  let digitos = entrada.replace(/\D/g, "");
  if (digitos.startsWith("00")) digitos = digitos.slice(2);
  if (/^0\d{8}$/.test(digitos)) digitos = `598${digitos.slice(1)}`;
  if (!tieneMas && /^\d{8}$/.test(digitos)) digitos = `598${digitos}`;
  if (!tieneMas && /^598\d{8}$/.test(digitos)) return `+${digitos}`;
  if (digitos.length < 8 || digitos.length > 15) throw new Error("Teléfono inválido");
  return `+${digitos}`;
}

function normalizarClaves(fila: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fila).map(([clave, dato]) => [normalizarTexto(clave), dato]));
}

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function valor(
  fila: Record<string, unknown>,
  claves: readonly string[],
): unknown {
  for (const clave of claves) if (fila[clave] !== undefined && fila[clave] !== null && fila[clave] !== "") return fila[clave];
  return undefined;
}

function opcional(fila: Record<string, unknown>, claves: readonly string[]): string | undefined {
  const dato = valor(fila, claves);
  return dato === undefined ? undefined : String(dato).trim() || undefined;
}

function requerido(fila: Record<string, unknown>, claves: readonly string[], etiqueta: string): string {
  const dato = opcional(fila, claves);
  if (!dato) throw new Error(`Falta ${etiqueta}`);
  return dato;
}

function normalizarTexto(texto: string): string {
  return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function normalizarMoneda(entrada: string): Moneda {
  const moneda = entrada.trim().toUpperCase() as Moneda;
  if (!monedas.has(moneda)) throw new Error(`Moneda no admitida: ${entrada}`);
  return moneda;
}

function normalizarEstado(entrada: string): EstadoDeuda {
  const estado = normalizarTexto(entrada);
  if (estado === "pendiente") return "pendiente";
  if (["pago", "pagada", "pagado"].includes(estado)) return "pagada";
  if (["pausado", "pausada"].includes(estado)) return "pausada";
  if (estado === "pagoinformado") return "pago_informado";
  throw new Error(`Estado no admitido: ${entrada}`);
}

function normalizarEtapa(entrada: string | undefined): Etapa | null {
  if (!entrada) return null;
  const etapa = normalizarTexto(entrada);
  const equivalencias: Record<string, Etapa> = {
    previo: "previo",
    vencido: "vencido",
    aviso1: "vencido",
    aviso2: "aviso2",
    aviso3: "aviso3",
    humano: "humano",
    gracias: "gracias",
  };
  if (!equivalencias[etapa]) throw new Error(`Último aviso no admitido: ${entrada}`);
  return equivalencias[etapa];
}

function normalizarBooleano(entrada: string | undefined): boolean {
  if (!entrada) return false;
  return ["si", "true", "1"].includes(normalizarTexto(entrada));
}

function aCentavos(numero: number): number {
  const centavos = Math.round(numero * 100);
  if (!Number.isSafeInteger(centavos) || centavos < 0) throw new Error("Monto inválido");
  return centavos;
}

function normalizarSeparadores(texto: string, separadorDecimal: string): string {
  const posicion = texto.lastIndexOf(separadorDecimal);
  const entero = texto.slice(0, posicion).replaceAll(separadorDecimal, "");
  return `${entero}.${texto.slice(posicion + 1)}`;
}

function dos(numero: number): string {
  return String(numero).padStart(2, "0");
}

function hashCorto(texto: string): string {
  let hash = 2_166_136_261;
  for (const caracter of texto) {
    hash ^= caracter.charCodeAt(0);
    hash = Math.imul(hash, 16_777_619);
  }
  return (hash >>> 0).toString(36);
}
