import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { configPorDefecto } from "@/lib/dominio";
import { resolverRedireccionSegura } from "@/lib/auth/redireccion";
import { hoyEnMontevideo } from "@/lib/fechas";
import { crearClienteSupabaseServidor } from "@/lib/supabase/servidor";

const consultaSchema = z.object({
  code: z.string().min(1).optional(),
  token_hash: z.string().min(1).optional(),
  type: z.enum(["email", "invite", "magiclink"]).optional(),
  next: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const consulta = consultaSchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const errorUrl = new URL("/acceso?error=auth", request.url);
  if (!consulta.success || (!consulta.data.code && !consulta.data.token_hash)) {
    return NextResponse.redirect(errorUrl);
  }

  const supabase = await crearClienteSupabaseServidor();
  const resultado = consulta.data.code
    ? await supabase.auth.exchangeCodeForSession(consulta.data.code)
    : await supabase.auth.verifyOtp({
        token_hash: consulta.data.token_hash!,
        type: consulta.data.type ?? "email",
      });
  if (resultado.error) return NextResponse.redirect(errorUrl);

  const hoy = hoyEnMontevideo();
  const config = configPorDefecto(Number(hoy.slice(0, 4)));
  const { error } = await supabase.rpc("asegurar_organizacion", {
    p_nombre: "Mi negocio",
    p_config: {
      ...config,
      canales: { ...config.canales, whatsapp: false },
    },
  });
  if (error) return NextResponse.redirect(errorUrl);

  return NextResponse.redirect(
    resolverRedireccionSegura(consulta.data.next, request.url),
  );
}
