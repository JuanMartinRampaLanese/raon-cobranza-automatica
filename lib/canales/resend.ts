import "server-only";

import { z } from "zod";

import type { EmailPreparado } from "@/lib/canales/preparar-email";

const respuestaSchema = z.object({ id: z.string().min(1) });

export async function enviarConResend(
  email: EmailPreparado,
  replyTo: string,
  idempotencyKey: string,
): Promise<string> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    throw new Error("Faltan RESEND_API_KEY o EMAIL_FROM en el servidor");
  }
  const respuesta = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({
      from,
      to: [email.para],
      reply_to: replyTo,
      subject: email.asunto,
      text: email.texto,
      html: email.html,
    }),
  });
  const cuerpo: unknown = await respuesta.json().catch(() => null);
  if (!respuesta.ok) {
    const mensaje = z.object({ message: z.string() }).safeParse(cuerpo);
    throw new Error(
      mensaje.success ? mensaje.data.message : `Resend respondió ${respuesta.status}`,
    );
  }
  return respuestaSchema.parse(cuerpo).id;
}
