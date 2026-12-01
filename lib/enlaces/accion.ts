import { z } from "zod";

export const accionPortalSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("pago_informado") }).strict(),
  z
    .object({
      tipo: z.literal("coordinar"),
      mensaje: z.string().trim().max(1000).optional(),
    })
    .strict(),
]);

export type AccionPortal = z.infer<typeof accionPortalSchema>;
