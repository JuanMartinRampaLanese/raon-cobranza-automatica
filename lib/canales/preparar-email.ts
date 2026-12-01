import type { Envio } from "@/lib/dominio";

export interface ConfigPruebaEmail {
  modoPrueba: boolean;
  emailPrueba?: string;
}

export interface EmailPreparado {
  para: string;
  paraOriginal: string;
  asunto: string;
  cuerpo: string;
  texto: string;
  html: string;
}

export function prepararEmail(
  envio: Envio,
  config: ConfigPruebaEmail,
): EmailPreparado {
  if (envio.canal !== "email") {
    throw new Error("El canal de este mensaje no es email");
  }
  if (config.modoPrueba && !config.emailPrueba?.trim()) {
    throw new Error("MODO_PRUEBA requiere EMAIL_PRUEBA");
  }
  const asuntoOriginal = envio.asunto ?? "Aviso de cobranza";
  return {
    para: config.modoPrueba ? config.emailPrueba!.trim() : envio.para,
    paraOriginal: envio.para,
    asunto: config.modoPrueba
      ? `[PRUEBA → ${envio.para}] ${asuntoOriginal}`
      : asuntoOriginal,
    cuerpo: envio.cuerpo,
    texto: envio.cuerpo,
    html: envio.html ?? textoAHtml(envio.cuerpo),
  };
}

function textoAHtml(texto: string): string {
  const escapado = texto
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
  return `<p>${escapado.replaceAll("\n\n", "</p><p>").replaceAll("\n", "<br>")}</p>`;
}
