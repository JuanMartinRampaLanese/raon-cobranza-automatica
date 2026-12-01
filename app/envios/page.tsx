"use client";

import {
  CalendarDays,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Send,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Dialogo } from "@/components/app/dialogo";
import { useCobranza } from "@/components/app/proveedor-cobranza";
import { esDiaHabil } from "@/lib/fechas";
import { calcularEnvios } from "@/lib/motor";
import { formatearFecha, nombreEtapa } from "@/lib/presentacion";
import {
  marcarComoEnviados,
  puedeMarcarComoEnviados,
  siguienteDiaHabil,
  simularHastaFecha,
} from "@/lib/simulacion";

type EstadoEnvioReal = "inicial" | "enviando" | "listo" | "error";

export default function Envios() {
  const { estado, hoy, actualizar, modoDemo, modoCuenta, recargar } = useCobranza();
  const [fechaElegida, setFechaElegida] = useState<string>();
  const [marcado, setMarcado] = useState(false);
  const [confirmarMarcado, setConfirmarMarcado] = useState(false);
  const [copias, setCopias] = useState<Record<string, "ok" | "error">>({});
  const [estadoEnvioReal, setEstadoEnvioReal] = useState<EstadoEnvioReal>("inicial");
  const [mensajeEnvioReal, setMensajeEnvioReal] = useState("");

  const calendario = useMemo(() => {
    if (!estado) {
      return {
        habil: true,
        proximo: null as string | null,
        error: undefined as string | undefined,
      };
    }
    if (estado.config.diasHabiles.length === 0) {
      return {
        habil: false,
        proximo: null,
        error: "Configurá al menos un día hábil antes de preparar envíos.",
      };
    }
    try {
      const habil = esDiaHabil(
        hoy,
        estado.config.diasHabiles,
        estado.config.feriados,
      );
      return {
        habil,
        proximo: habil ? null : siguienteDiaHabil(hoy, estado),
        error: undefined,
      };
    } catch (error) {
      return {
        habil: false,
        proximo: null,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo calcular el calendario",
      };
    }
  }, [estado, hoy]);
  const fecha = fechaElegida ?? calendario.proximo ?? hoy;
  const calculo = useMemo(() => {
    if (!estado || calendario.error) {
      return { resultado: null, error: calendario.error };
    }
    try {
      const config = modoCuenta
        ? {
            ...estado.config,
            canales: { ...estado.config.canales, whatsapp: false },
          }
        : estado.config;
      return {
        resultado:
          fecha === hoy
            ? calcularEnvios({
                deudores: estado.deudores,
                deudas: estado.deudas,
                config,
                plantillas: estado.plantillas,
                hoy: fecha,
                enlacePorDeudor: modoCuenta
                  ? () => "https://raon.uy/p/enlace-privado"
                  : undefined,
              })
            : simularHastaFecha({ ...estado, config }, hoy, fecha),
        error: undefined,
      };
    } catch (error) {
      return {
        resultado: null,
        error:
          error instanceof Error ? error.message : "No se pudo simular",
      };
    }
  }, [calendario.error, estado, fecha, hoy, modoCuenta]);
  const { resultado, error } = calculo;
  const puedeMarcar = Boolean(
    !modoCuenta &&
      estado &&
      resultado &&
      resultado.envios.length > 0 &&
      puedeMarcarComoEnviados(estado, fecha, hoy),
  );
  const puedeEnviarReal = Boolean(
    modoCuenta &&
      resultado &&
      resultado.envios.length > 0 &&
      fecha === hoy &&
      calendario.habil &&
      !calendario.error,
  );

  if (!estado || estado.deudas.length === 0) {
    return (
      <main className="pagina">
        <div className="vacio">
          <h1>No hay datos para revisar</h1>
          <p>Importá una planilla para preparar los avisos.</p>
        </div>
      </main>
    );
  }

  function marcar() {
    if (!estado || !resultado || !puedeMarcar) return;
    try {
      actualizar(marcarComoEnviados(estado, resultado, fecha, hoy));
      setMarcado(true);
      setConfirmarMarcado(false);
    } catch {
      setConfirmarMarcado(false);
    }
  }

  async function enviarAhora() {
    if (!puedeEnviarReal || estadoEnvioReal === "enviando") return;
    setEstadoEnvioReal("enviando");
    setMensajeEnvioReal("Enviando los emails preparados…");
    try {
      const respuesta = await fetch("/api/envios/enviar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      const cuerpo: unknown = await respuesta.json().catch(() => null);
      if (!respuesta.ok) {
        throw new Error(extraerError(cuerpo));
      }
      const enviados = extraerNumero(cuerpo, "enviados");
      const omitidos = extraerNumero(cuerpo, "omitidos");
      const errores = extraerNumero(cuerpo, "errores");
      setEstadoEnvioReal(errores > 0 ? "error" : "listo");
      setMensajeEnvioReal(
        `${enviados} enviados, ${omitidos} ya procesados y ${errores} con error.`,
      );
      await recargar();
    } catch (error) {
      setEstadoEnvioReal("error");
      setMensajeEnvioReal(
        error instanceof Error
          ? error.message
          : "No pudimos completar el envío. Intentá de nuevo.",
      );
    }
  }

  async function copiar(clave: string, texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopias((actual) => ({ ...actual, [clave]: "ok" }));
    } catch {
      setCopias((actual) => ({ ...actual, [clave]: "error" }));
    }
  }

  const nombre = (deudorId?: string) =>
    estado.deudores.find((deudor) => deudor.id === deudorId)?.nombre ??
    "Persona sin identificar";

  return (
    <main className="pagina">
      <header className="cabecera-pagina">
        <div>
          <h1>Envíos</h1>
          <p>Previsualizá cada mensaje antes de iniciar un envío real.</p>
        </div>
        {modoCuenta ? (
          <button
            className="boton primario"
            disabled={!puedeEnviarReal || estadoEnvioReal === "enviando"}
            onClick={() => void enviarAhora()}
          >
            <Send size={17} />
            {estadoEnvioReal === "enviando" ? "Enviando…" : "Enviar ahora"}
          </button>
        ) : (
          <button
            className="boton primario"
            disabled
            title="Disponible al conectar una cuenta"
          >
            <Send size={17} /> Envío real con cuenta
          </button>
        )}
      </header>
      {mensajeEnvioReal && (
        <div
          className={`mensaje ${estadoEnvioReal === "error" ? "error" : "info"}`}
          role={estadoEnvioReal === "error" ? "alert" : "status"}
        >
          {estadoEnvioReal === "listo" && <CheckCircle2 />}
          <span>{mensajeEnvioReal}</span>
        </div>
      )}
      {!calendario.habil && !calendario.error && (
        <div className="mensaje info">
          <CalendarDays />
          <span>
            <strong>Hoy no es día hábil.</strong>
            La próxima vista corresponde al {calendario.proximo
              ? formatearFecha(calendario.proximo)
              : "próximo día configurado"}.
          </span>
        </div>
      )}
      <section className="tarjeta simulador">
        <div>
          <label htmlFor="fecha-simulacion">Simular hasta una fecha</label>
          <p>Avanza día por día sin modificar tus datos.</p>
        </div>
        <input
          id="fecha-simulacion"
          type="date"
          min={hoy}
          value={fecha}
          onChange={(evento) => {
            setFechaElegida(evento.target.value);
            setMarcado(false);
            setEstadoEnvioReal("inicial");
            setMensajeEnvioReal("");
          }}
        />
      </section>
      {error && (
        <div className="mensaje error" role="alert">
          <strong>No pudimos preparar la vista.</strong> {error}
        </div>
      )}
      <section>
        <div className="seccion-titulo">
          <div>
            <h2>{resultado?.envios.length ?? 0} mensajes preparados</h2>
            <p>
              Vista previa del {formatearFecha(fecha)}
              {fecha !== hoy ? ", solo simulación" : ""}
            </p>
          </div>
        </div>
        {resultado && resultado.advertencias.length > 0 && (
          <div className="advertencias-envio">
            <h3>Advertencias</h3>
            <ul>
              {resultado.advertencias.map((advertencia, indice) => (
                <li
                  key={`${advertencia.deudorId}-${advertencia.deudaId}-${indice}`}
                >
                  <strong>{nombre(advertencia.deudorId)}</strong>
                  <span>{advertencia.motivo}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="envios-grid">
          {resultado?.envios.map((envio, indice) => {
            const clave = `${envio.deudorId}-${envio.canal}-${indice}`;
            return (
              <article className="tarjeta envio" key={clave}>
                <header>
                  <span className={`canal canal-${envio.canal}`}>
                    {envio.canal === "email" ? <Mail /> : <MessageCircle />}
                    {envio.canal === "email" ? "Email" : "WhatsApp"}
                  </span>
                  <span>{nombreEtapa(envio.etapa)}</span>
                </header>
                <h3>{nombre(envio.deudorId)}</h3>
                <small>Para: {envio.para}</small>
                {envio.asunto && (
                  <p className="asunto">
                    <strong>Asunto</strong>
                    {envio.asunto}
                  </p>
                )}
                <pre>{envio.cuerpo}</pre>
                <p className="estado-copia" role="status">
                  {copias[clave] === "ok"
                    ? "Copiado"
                    : copias[clave] === "error"
                      ? "No pudimos copiar. Seleccioná el texto manualmente."
                      : ""}
                </p>
                <footer>
                  <button
                    className="boton icono"
                    aria-label={`Copiar mensaje para ${nombre(envio.deudorId)}`}
                    onClick={() => void copiar(clave, envio.cuerpo)}
                  >
                    <Copy />
                  </button>
                  {!modoDemo && !modoCuenta &&
                    (envio.canal === "email" ? (
                      <a
                        className="boton secundario"
                        href={`mailto:${envio.para}?subject=${encodeURIComponent(envio.asunto ?? "")}&body=${encodeURIComponent(envio.cuerpo)}`}
                      >
                        <ExternalLink /> Abrir correo
                      </a>
                    ) : (
                      <a
                        className="boton secundario"
                        target="_blank"
                        rel="noreferrer"
                        href={`https://wa.me/${envio.para.replace(/\D/g, "")}?text=${encodeURIComponent(envio.cuerpo)}`}
                      >
                        <ExternalLink /> Abrir WhatsApp
                      </a>
                    ))}
                </footer>
              </article>
            );
          })}
        </div>
        {resultado?.envios.length === 0 && !error && (
          <div className="vacio-linea">
            No hay mensajes que correspondan para esta fecha.
          </div>
        )}
      </section>
      {resultado && resultado.envios.length > 0 && !modoCuenta && (
        <div className="barra-accion">
          <div>
            {marcado ? (
              <>
                <CheckCircle2 /> Envíos registrados en el historial.
              </>
            ) : fecha === hoy && calendario.habil ? (
              "Abrí cada canal, enviá y después registrá el lote."
            ) : (
              "Esta vista es una simulación y no puede modificar tus datos."
            )}
          </div>
          <button
            className="boton primario"
            disabled={marcado || !puedeMarcar}
            onClick={() => setConfirmarMarcado(true)}
          >
            Marcar {resultado.envios.length} como enviados
          </button>
        </div>
      )}
      <Dialogo
        abierto={confirmarMarcado}
        titulo="Marcar envíos como realizados"
        descripcion={`Se van a registrar ${resultado?.envios.length ?? 0} mensajes del día de hoy y se actualizarán sus etapas.`}
        onCerrar={() => setConfirmarMarcado(false)}
      >
        <div className="acciones-dialogo">
          <button
            className="boton secundario"
            onClick={() => setConfirmarMarcado(false)}
          >
            Cancelar
          </button>
          <button className="boton primario" onClick={marcar}>
            Marcar como enviados
          </button>
        </div>
      </Dialogo>
    </main>
  );
}

function extraerError(cuerpo: unknown): string {
  if (
    cuerpo &&
    typeof cuerpo === "object" &&
    "error" in cuerpo &&
    typeof cuerpo.error === "string"
  ) {
    return cuerpo.error;
  }
  return "No pudimos completar el envío. Intentá de nuevo.";
}

function extraerNumero(cuerpo: unknown, campo: string): number {
  if (
    cuerpo &&
    typeof cuerpo === "object" &&
    campo in cuerpo &&
    typeof cuerpo[campo as keyof typeof cuerpo] === "number"
  ) {
    return cuerpo[campo as keyof typeof cuerpo] as number;
  }
  return 0;
}
