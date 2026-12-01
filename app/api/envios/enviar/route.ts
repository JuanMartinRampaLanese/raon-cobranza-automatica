import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { ejecutarCobranzaOrganizacion } from "@/lib/servidor/cobranza";
import { crearClienteSupabaseServidor } from "@/lib/supabase/servidor";

const cuerpoSchema = z.object({}).strict();

export async function POST(request: NextRequest) {
  const cuerpo: unknown = await request.json().catch(() => null);
  if (!cuerpoSchema.safeParse(cuerpo).success) {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  const supabase = await crearClienteSupabaseServidor();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  const miembro = await supabase
    .from("miembros")
    .select("organizacion_id")
    .order("creado_el")
    .limit(1)
    .maybeSingle();
  const validado = z
    .object({ organizacion_id: z.string().uuid() })
    .safeParse(miembro.data);
  if (miembro.error || !validado.success) {
    return NextResponse.json(
      { error: "La cuenta no tiene una organización" },
      { status: 403 },
    );
  }
  try {
    const resultado = await ejecutarCobranzaOrganizacion(
      validado.data.organizacion_id,
      { activar: true },
    );
    return NextResponse.json(resultado);
  } catch {
    return NextResponse.json(
      { error: "No pudimos completar los envíos" },
      { status: 500 },
    );
  }
}
