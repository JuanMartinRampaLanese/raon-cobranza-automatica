"use client";

import { CheckCircle2, Handshake } from "lucide-react";
import { useState } from "react";

type Estado = "inicial" | "coordinar" | "enviando" | "listo" | "error";

export function AccionesDeudor({ token }: { token: string }) {
  const [estado, setEstado] = useState<Estado>("inicial");
  const [mensaje, setMensaje] = useState("");
  const [respuesta, setRespuesta] = useState("");

  async function enviar(
    tipo: "pago_informado" | "coordinar",
  ) {
    setEstado("enviando");
    setRespuesta("");
    const resultado = await fetch(`/api/publico/${encodeURIComponent(token)}/accion`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipo,
        ...(tipo === "coordinar" && mensaje.trim() ? { mensaje: mensaje.trim() } : {}),
      }),
    });
    if (!resultado.ok) {
      setEstado("error");
      setRespuesta("No pudimos registrar el aviso. Intentá de nuevo.");
      return;
    }
    setEstado("listo");
    setRespuesta(
      tipo === "pago_informado"
        ? "Avisamos que ya pagaste. El negocio va a confirmar el pago."
        : "Mandamos tu pedido. El negocio se va a poner en contacto.",
    );
  }

  if (estado === "listo") {
    return <div className="accion-publica-lista" role="status"><CheckCircle2 aria-hidden="true" /><p>{respuesta}</p></div>;
  }

  return (
    <section className="acciones-publicas" aria-labelledby="titulo-acciones">
      <div>
        <h2 id="titulo-acciones">Avisale al negocio</h2>
        <p>Elegí una opción. La cobranza automática se pausa cuando pedís coordinar o informás un pago.</p>
      </div>
      <div className="acciones-publicas-botones">
        <button
          className="boton primario"
          disabled={estado === "enviando"}
          onClick={() => void enviar("pago_informado")}
        >
          <CheckCircle2 aria-hidden="true" /> Ya pagué
        </button>
        <button
          className="boton secundario"
          disabled={estado === "enviando"}
          onClick={() => setEstado("coordinar")}
        >
          <Handshake aria-hidden="true" /> Quiero coordinar
        </button>
      </div>
      {estado === "coordinar" && (
        <form
          className="coordinar-form"
          onSubmit={(evento) => {
            evento.preventDefault();
            void enviar("coordinar");
          }}
        >
          <label htmlFor="mensaje-coordinar">Mensaje opcional</label>
          <textarea
            id="mensaje-coordinar"
            maxLength={1000}
            rows={4}
            value={mensaje}
            onChange={(evento) => setMensaje(evento.target.value)}
            placeholder="Por ejemplo, qué fecha te sirve."
          />
          <div>
            <button type="button" className="boton secundario" onClick={() => setEstado("inicial")}>Cancelar</button>
            <button className="boton primario">Mandar pedido</button>
          </div>
        </form>
      )}
      <p className={estado === "error" ? "estado-formulario error-texto" : "estado-formulario"} role="status">
        {estado === "enviando" ? "Mandando aviso…" : respuesta}
      </p>
    </section>
  );
}
