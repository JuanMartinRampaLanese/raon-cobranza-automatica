"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { crearClienteSupabaseNavegador } from "@/lib/supabase/cliente";

export function BotonSalir() {
  const router = useRouter();
  const [saliendo, setSaliendo] = useState(false);

  async function salir() {
    setSaliendo(true);
    await crearClienteSupabaseNavegador().auth.signOut();
    router.replace("/acceso");
    router.refresh();
  }

  return (
    <button className="salir-cuenta" onClick={() => void salir()} disabled={saliendo}>
      <LogOut aria-hidden="true" />
      {saliendo ? "Saliendo…" : "Cerrar sesión"}
    </button>
  );
}
