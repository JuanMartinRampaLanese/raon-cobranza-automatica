import type {
  Advertencia,
  ConfigCobranza,
  Deuda,
  Deudor,
  Envio,
  Etapa,
  Plantillas,
} from "@/lib/dominio";
import { esDiaHabil, diferenciaDias, esFechaISO } from "@/lib/fechas";
import { compararTexto } from "@/lib/orden";
import { renderizarPlantilla } from "@/lib/plantillas";

interface EntradaMotor {
  deudores: Deudor[];
  deudas: Deuda[];
  config: ConfigCobranza;
  hoy: string;
  plantillas?: Plantillas;
  enlacePorDeudor?: (deudorId: string) => string | undefined;
}

interface Actualizacion {
  deudaId: string;
  ultimaEtapa: Etapa;
  fechaUltimaEtapa: string;
}

interface SalidaMotor {
  envios: Envio[];
  actualizaciones: Actualizacion[];
  advertencias: Advertencia[];
}

interface Candidato {
  deudor: Deudor;
  deuda: Deuda;
  etapa: Etapa;
}

const orden: Record<Etapa, number> = {
  previo: 0,
  vencido: 1,
  aviso2: 2,
  aviso3: 3,
  humano: 4,
  gracias: 5,
};

export function calcularEnvios(entrada: EntradaMotor): SalidaMotor {
  if (!esFechaISO(entrada.hoy)) throw new Error("hoy debe tener formato AAAA-MM-DD");
  if (!esDiaHabil(entrada.hoy, entrada.config.diasHabiles, entrada.config.feriados)) {
    return { envios: [], actualizaciones: [], advertencias: [] };
  }

  const deudores = new Map(entrada.deudores.map((deudor) => [deudor.id, deudor]));
  const advertencias: Advertencia[] = [];
  const candidatos: Candidato[] = [];

  for (const deuda of entrada.deudas.slice().sort((a, b) => compararTexto(a.id, b.id))) {
    const deudor = deudores.get(deuda.deudorId);
    if (!deudor) {
      advertencias.push({ deudaId: deuda.id, motivo: "Deudor inexistente" });
      continue;
    }
    const etapa = siguienteEtapa(deuda, deudor, entrada.config, entrada.hoy);
    if (etapa) candidatos.push({ deudor, deuda, etapa });
  }

  const grupos = agruparCandidatos(candidatos, entrada.config.agruparPorDeudor);
  const envios: Envio[] = [];
  const actualizaciones = new Map<string, Actualizacion>();

  for (const grupo of grupos) {
    const etapaMensaje = grupo.reduce(
      (mayor, actual) => (orden[actual.etapa] > orden[mayor] ? actual.etapa : mayor),
      grupo[0].etapa,
    );
    const deudor = grupo[0].deudor;
    const deudasDetalle =
      etapaMensaje === "humano" || etapaMensaje === "gracias"
        ? grupo.map(({ deuda }) => deuda)
        : entrada.deudas.filter(
            (deuda) => deuda.deudorId === deudor.id && deuda.estado === "pendiente",
          );
    const render = renderizarPlantilla({
      etapa: etapaMensaje,
      deudor,
      deudas: deudasDetalle,
      negocio: entrada.config.negocio,
      datosPago: entrada.config.datosPago,
      hoy: entrada.hoy,
      enlace: entrada.enlacePorDeudor?.(deudor.id),
      plantillas: entrada.plantillas,
    });
    const canales = canalesPosibles(etapaMensaje, deudor, entrada.config);

    if (canales.length === 0) {
      advertencias.push({
        deudorId: deudor.id,
        ...(grupo.length === 1 ? { deudaId: grupo[0].deuda.id } : {}),
        motivo: "Sin email ni WhatsApp autorizado",
      });
      continue;
    }

    for (const canal of canales) {
      const para =
        etapaMensaje === "humano"
          ? entrada.config.emailDuenio
          : canal === "email"
            ? deudor.email!
            : deudor.telefono!;
      envios.push({
        deudorId: deudor.id,
        deudaIds: grupo.map(({ deuda }) => deuda.id).sort(),
        etapa: etapaMensaje,
        canal,
        para,
        ...(canal === "email" ? { asunto: render.asunto, html: render.html } : {}),
        cuerpo: render.cuerpo,
        ...(canal === "whatsapp"
          ? {
              whatsapp: {
                plantilla: render.plantillaWhatsapp,
                variables: [
                  deudor.nombre,
                  render.detalleWhatsapp,
                  entrada.config.datosPago,
                  entrada.enlacePorDeudor?.(deudor.id) ?? "",
                ],
              },
            }
          : {}),
        claves: grupo
          .map(({ deuda, etapa }) => `${deuda.id}:${etapa}:${canal}`)
          .sort(),
      });
    }
    for (const candidato of grupo) {
      actualizaciones.set(candidato.deuda.id, {
        deudaId: candidato.deuda.id,
        ultimaEtapa: candidato.etapa,
        fechaUltimaEtapa: entrada.hoy,
      });
    }
  }

  return {
    envios: envios.sort(compararEnvios),
    actualizaciones: [...actualizaciones.values()].sort((a, b) => compararTexto(a.deudaId, b.deudaId)),
    advertencias: advertencias.sort(
      (a, b) =>
        compararTexto(a.deudorId ?? "", b.deudorId ?? "") ||
        compararTexto(a.deudaId ?? "", b.deudaId ?? "") ||
        compararTexto(a.motivo, b.motivo),
    ),
  };
}

function siguienteEtapa(
  deuda: Deuda,
  deudor: Deudor,
  config: ConfigCobranza,
  hoy: string,
): Etapa | null {
  if (deuda.estado === "pagada") {
    return deuda.ultimaEtapa && deuda.ultimaEtapa !== "gracias" ? "gracias" : null;
  }
  if (deuda.estado === "pausada" || deuda.estado === "pago_informado" || deudor.pausado) return null;
  if (deuda.estado !== "pendiente") return null;

  const dias = diferenciaDias(hoy, deuda.vencimiento);
  if (dias >= config.diasAlertaHumano) return deuda.ultimaEtapa === "humano" ? null : "humano";

  const etapa = config.etapas
    .filter((candidata) => candidata.desde <= dias)
    .sort((a, b) => b.desde - a.desde)[0]?.id;
  if (!etapa) return null;
  if (deuda.ultimaEtapa && orden[etapa] <= orden[deuda.ultimaEtapa]) return null;
  return etapa;
}

function agruparCandidatos(candidatos: Candidato[], agrupar: boolean): Candidato[][] {
  const grupos = new Map<string, Candidato[]>();
  for (const candidato of candidatos) {
    const individual = candidato.etapa === "gracias" || candidato.etapa === "humano";
    const clave = agrupar && !individual ? candidato.deudor.id : `${candidato.deudor.id}:${candidato.deuda.id}`;
    grupos.set(clave, [...(grupos.get(clave) ?? []), candidato]);
  }
  return [...grupos.values()].sort((a, b) => {
    const porDeudor = compararTexto(a[0].deudor.id, b[0].deudor.id);
    if (porDeudor) return porDeudor;
    const etapaA = Math.max(...a.map((item) => orden[item.etapa]));
    const etapaB = Math.max(...b.map((item) => orden[item.etapa]));
    return etapaA - etapaB || compararTexto(a[0].deuda.id, b[0].deuda.id);
  });
}

function canalesPosibles(etapa: Etapa, deudor: Deudor, config: ConfigCobranza): ("email" | "whatsapp")[] {
  if (etapa === "humano") return config.emailDuenio ? ["email"] : [];
  const canales: ("email" | "whatsapp")[] = [];
  if (config.canales.email && deudor.email) canales.push("email");
  if (
    config.canales.whatsapp &&
    deudor.telefono &&
    deudor.whatsappConsentimiento
  ) {
    canales.push("whatsapp");
  }
  return canales;
}

function compararEnvios(a: Envio, b: Envio): number {
  return (
    compararTexto(a.deudorId, b.deudorId) ||
    orden[a.etapa] - orden[b.etapa] ||
    compararTexto(a.canal, b.canal) ||
    compararTexto(a.deudaIds.join(","), b.deudaIds.join(","))
  );
}
