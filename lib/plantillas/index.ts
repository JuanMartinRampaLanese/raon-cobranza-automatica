import type { Deuda, Deudor, Etapa, Moneda, Plantillas } from "@/lib/dominio";
import { diferenciaDias } from "@/lib/fechas";
import { compararTexto } from "@/lib/orden";

const PIE = "\n\nSi ya pagaste, ignorá este mensaje.\n\nSaludos,\n{negocio}";
const MARCADOR_ENLACE_OMITIDO = "\uE000ENLACE_OMITIDO_RAON\uE001";

export const plantillasPorDefecto: Plantillas = {
  previo: {
    asunto: "Recordatorio de vencimiento — {negocio}",
    cuerpo:
      "Hola {nombre}:\n\nTe recordamos que vence {detalle}.\n\nPodés pagar a: {datos_pago}\nVer tu estado de cuenta o avisarnos que ya pagaste: {enlace}{pie}",
    whatsapp: "cobranza_previo",
  },
  vencido: {
    asunto: "Pago vencido — {negocio}",
    cuerpo:
      "Hola {nombre}:\n\nVenció {detalle}.\n\nPodés pagar a: {datos_pago}\nSi ya pagaste o querés coordinar, avisanos acá: {enlace}{pie}",
    whatsapp: "cobranza_vencido",
  },
  aviso2: {
    asunto: "Pago pendiente — {negocio}",
    cuerpo:
      "Hola {nombre}:\n\nSeguimos teniendo pendiente {detalle}.\n\n¿Tuviste algún problema con el pago? Respondé este mensaje.\nTambién podés avisarnos acá: {enlace}{pie}",
    whatsapp: "cobranza_aviso2",
  },
  aviso3: {
    asunto: "Pago pendiente hace {dias} días — {negocio}",
    cuerpo:
      "Hola {nombre}:\n\nTenemos pendiente {detalle}, con {dias} días de atraso.\n\nTe pedimos regularizarlo esta semana.\nSi necesitás coordinar una fecha, avisanos acá: {enlace}\n\nPodés pagar a: {datos_pago}{pie}",
    whatsapp: "cobranza_aviso3",
  },
  gracias: {
    asunto: "Recibimos tu pago — {negocio}",
    cuerpo:
      "Hola {nombre}:\n\nRecibimos tu pago de {detalle}. ¡Muchas gracias!\n\nSaludos,\n{negocio}",
    whatsapp: "cobranza_gracias",
  },
  humano: {
    asunto: "Llamar a {nombre}: {dias} días de atraso",
    cuerpo:
      "{nombre} debe {detalle} ({dias} días de atraso).\nTeléfono: {telefono}\nEmail: {email}\n\nYa recibió todos los avisos automáticos. Desde ahora lo gestiona una persona.",
    whatsapp: "",
  },
};

export const plantillaEstadoCuentaPorDefecto = {
  asunto: "Estado de cuenta — {negocio}",
  cuerpo: "Hola {nombre}:\n\nTe enviamos tu estado de cuenta:\n{detalle}\n\nPodés pagar a: {datos_pago}\nVer el detalle o avisarnos que ya pagaste: {enlace}{pie}",
};

interface DatosRender {
  etapa: Etapa;
  deudor: Deudor;
  deudas: Deuda[];
  negocio: string;
  datosPago: string;
  hoy: string;
  enlace?: string;
  plantillas?: Plantillas;
}

export interface PlantillaRenderizada {
  asunto: string;
  cuerpo: string;
  html: string;
  detalleWhatsapp: string;
  plantillaWhatsapp: string;
}

export function renderizarPlantilla(datos: DatosRender): PlantillaRenderizada {
  const plantilla = (datos.plantillas ?? plantillasPorDefecto)[datos.etapa];
  const enlace = datos.enlace?.trim() || undefined;
  const dias = Math.max(...datos.deudas.map((deuda) => diferenciaDias(datos.hoy, deuda.vencimiento)));
  const requierePie = datos.etapa !== "gracias" && datos.etapa !== "humano";
  const pie = requierePie ? reemplazar(PIE, { negocio: datos.negocio }) : "";
  const variables: Record<string, string> = {
    nombre: datos.deudor.nombre,
    negocio: datos.negocio,
    detalle: detalleDeudas(datos.deudas),
    dias: String(dias),
    datos_pago: datos.datosPago,
    enlace: enlace ?? MARCADOR_ENLACE_OMITIDO,
    telefono: datos.deudor.telefono ?? "Sin teléfono",
    email: datos.deudor.email ?? "Sin email",
    pie,
  };

  let asunto = reemplazar(plantilla.asunto, {
    ...variables,
    enlace: enlace ?? "",
  });
  let cuerpo = reemplazar(plantilla.cuerpo, variables);
  if (!enlace) cuerpo = quitarLineasConMarcador(cuerpo, MARCADOR_ENLACE_OMITIDO);
  if (requierePie && !plantilla.cuerpo.includes("{pie}")) cuerpo += pie;
  asunto = limpiarEspacios(asunto);
  cuerpo = limpiarEspacios(cuerpo);

  return {
    asunto,
    cuerpo,
    html: textoAHtml(cuerpo),
    detalleWhatsapp: detalleWhatsapp(datos.deudas),
    plantillaWhatsapp: plantilla.whatsapp,
  };
}

export function renderizarEstadoCuenta(datos: Omit<DatosRender, "etapa" | "plantillas"> & { plantilla?: { asunto: string; cuerpo: string } }): Pick<PlantillaRenderizada, "asunto" | "cuerpo" | "html"> {
  const plantilla = datos.plantilla ?? plantillaEstadoCuentaPorDefecto;
  const enlace = datos.enlace?.trim() || undefined;
  const pie = reemplazar(PIE, { negocio: datos.negocio });
  const variables = { nombre: datos.deudor.nombre, negocio: datos.negocio, detalle: detalleDeudas(datos.deudas), datos_pago: datos.datosPago, enlace: enlace ?? MARCADOR_ENLACE_OMITIDO, pie };
  const asunto = limpiarEspacios(reemplazar(plantilla.asunto, { ...variables, enlace: enlace ?? "" }));
  let cuerpo = reemplazar(plantilla.cuerpo, variables);
  if (!enlace) cuerpo = quitarLineasConMarcador(cuerpo, MARCADOR_ENLACE_OMITIDO);
  cuerpo = limpiarEspacios(cuerpo);
  return { asunto, cuerpo, html: textoAHtml(cuerpo) };
}

export function formatearMonto(centavos: number, moneda: Moneda): string {
  if (!Number.isSafeInteger(centavos)) throw new Error("El monto debe ser un entero en centavos");
  const numero = new Intl.NumberFormat("es-UY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(centavos / 100);
  const simbolo: Record<Moneda, string> = { UYU: "$", USD: "US$", ARS: "AR$", EUR: "€" };
  return `${simbolo[moneda]} ${numero}`;
}

export function formatearFecha(fecha: string): string {
  const [anio, mes, dia] = fecha.split("-");
  return `${dia}/${mes}/${anio}`;
}

export function detalleDeudas(deudas: Deuda[]): string {
  if (deudas.length === 1) return detalleSimple(deudas[0]);
  const lineas = deudas
    .slice()
    .sort((a, b) => compararTexto(a.vencimiento, b.vencimiento) || compararTexto(a.id, b.id))
    .map((deuda) => `- ${detalleSimple(deuda)}`);
  const totales = totalPorMoneda(deudas)
    .map(([moneda, centavos]) => formatearMonto(centavos, moneda))
    .join("; ");
  return `${lineas.join("\n")}\nTotal: ${totales}`;
}

export function detalleWhatsapp(deudas: Deuda[]): string {
  if (deudas.length === 1) return detalleSimple(deudas[0]);
  const totales = totalPorMoneda(deudas)
    .map(([moneda, centavos]) => formatearMonto(centavos, moneda))
    .join(" y ");
  return `${deudas.length} pagos pendientes por ${totales}`;
}

function detalleSimple(deuda: Deuda): string {
  return `${deuda.concepto} por ${formatearMonto(deuda.centavos, deuda.moneda)} (vencimiento ${formatearFecha(deuda.vencimiento)})`;
}

function totalPorMoneda(deudas: Deuda[]): [Moneda, number][] {
  const totales = new Map<Moneda, number>();
  for (const deuda of deudas) totales.set(deuda.moneda, (totales.get(deuda.moneda) ?? 0) + deuda.centavos);
  return [...totales.entries()].sort(([a], [b]) => compararTexto(a, b));
}

function reemplazar(texto: string, variables: Record<string, string>): string {
  return texto.replace(/\{([a-z_]+)\}/g, (original, clave: string) => variables[clave] ?? original);
}

function quitarLineasConMarcador(texto: string, marcador: string): string {
  return texto
    .split("\n")
    .filter((linea) => !linea.includes(marcador))
    .join("\n");
}

function limpiarEspacios(texto: string): string {
  return texto.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function textoAHtml(texto: string): string {
  const escapado = texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
  return `<p>${escapado.replaceAll("\n\n", "</p><p>").replaceAll("\n", "<br>")}</p>`;
}
