import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { obtenerConfigSupabasePublica } from "@/lib/supabase/config";

export async function crearClienteSupabaseServidor() {
  const { url, publishableKey } = obtenerConfigSupabasePublica();
  const almacenCookies = await cookies();

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return almacenCookies.getAll();
      },
      setAll(cookiesAEscribir) {
        try {
          cookiesAEscribir.forEach(({ name, value, options }) =>
            almacenCookies.set(name, value, options),
          );
        } catch {
          // Un Server Component no puede escribir cookies. proxy.ts las refresca.
        }
      },
    },
  });
}
