import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { accionPortalSchema } from "@/lib/enlaces/accion";
import { registrarAccionPortal } from "@/lib/servidor/portal-deudor";

const parametrosSchema = z.object({ token: z.string().min(1) });

export async function POST(
  request: NextRequest,
  contexto: { params: Promise<{ token: string }> },
) {
  const [parametros, cuerpo] = await Promise.all([
    contexto.params,
    request.json().catch(() => null) as Promise<unknown>,
  ]);
  const token = parametrosSchema.safeParse(parametros);
  const accion = accionPortalSchema.safeParse(cuerpo);
  if (!token.success || !accion.success) {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  try {
    const registrado = await registrarAccionPortal(
      token.data.token,
      accion.data,
    );
    if (!registrado) {
      return NextResponse.json(
        { error: "El enlace no es válido o venció" },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "No pudimos registrar el aviso" },
      { status: 500 },
    );
  }
}
