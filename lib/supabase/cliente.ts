import { createBrowserClient } from "@supabase/ssr";

import { obtenerConfigSupabasePublica } from "@/lib/supabase/config";

export function crearClienteSupabaseNavegador() {
  const { url, publishableKey } = obtenerConfigSupabasePublica();
  return createBrowserClient(url, publishableKey);
}
