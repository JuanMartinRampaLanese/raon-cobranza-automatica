import "server-only";

import { createClient } from "@supabase/supabase-js";

import { obtenerConfigSupabasePublica } from "@/lib/supabase/config";

export function crearClienteSupabaseAdmin() {
  const { url } = obtenerConfigSupabasePublica();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("Falta SUPABASE_SECRET_KEY en el servidor");
  }
  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}
