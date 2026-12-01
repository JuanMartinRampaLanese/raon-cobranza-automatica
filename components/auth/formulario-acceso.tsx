"use client";

import { Mail } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import {
  crearOpcionesOtp,
  mensajeErrorAcceso,
} from "@/lib/auth/acceso";
import { crearClienteSupabaseNavegador } from "@/lib/supabase/cliente";
import { hayConfigSupabasePublica } from "@/lib/supabase/config";

type EstadoEnvio = "inicial" | "enviando" | "enviado" | "error";

export function FormularioAcceso() {
  const parametros = useSearchParams();
  const [email, setEmail] = useState("");
  const [estado, setEstado] = useState<EstadoEnvio>("inicial");
  const [mensaje, setMensaje] = useState(
    parametros.get("error") === "auth"
      ? "El enlace no es válido o ya venció. Pedí uno nuevo."
      : "",
  );
  const configurado = hayConfigSupabasePublica();

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!configurado || estado === "enviando") return;
    setEstado("enviando");
    setMensaje("");

    const siguiente = parametros.get("next");
    const callback = new URL("/auth/callback", window.location.origin);
    if (siguiente?.startsWith("/") && !siguiente.startsWith("//")) {
      callback.searchParams.set("next", siguiente);
    }
    const supabase = crearClienteSupabaseNavegador();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: crearOpcionesOtp(callback.toString()),
    });
    if (error) {
      setEstado("error");
      setMensaje(mensajeErrorAcceso(error));
      return;
    }
    setEstado("enviado");
    setMensaje("Te mandamos un enlace. Revisá tu correo para entrar.");
  }

  return (
    <form className="formulario-acceso" onSubmit={enviar} aria-busy={estado === "enviando"}>
      <label htmlFor="email-acceso">Email del negocio</label>
      <div className="campo-con-icono">
        <Mail aria-hidden="true" />
        <input
          id="email-acceso"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(evento) => setEmail(evento.target.value)}
          required
          aria-describedby="estado-acceso"
          aria-invalid={estado === "error" || undefined}
          disabled={!configurado || estado === "enviando" || estado === "enviado"}
        />
      </div>
      <button
        className="boton primario"
        type="submit"
        disabled={!configurado || estado === "enviando" || estado === "enviado"}
      >
        {estado === "enviando" ? "Mandando enlace…" : estado === "enviado" ? "Enlace enviado" : "Mandar enlace de acceso"}
      </button>
      <p id="estado-acceso" className={estado === "error" || !configurado ? "estado-formulario error-texto" : "estado-formulario"} role={estado === "error" ? "alert" : "status"}>
        {!configurado ? "Falta configurar Supabase para habilitar cuentas." : mensaje}
      </p>
    </form>
  );
}
