"use client";

import { CalendarDays, CheckCircle2, Copy, ExternalLink, Mail, MessageCircle, Send } from "lucide-react";
import { useMemo, useState } from "react";
import { useCobranza } from "@/components/app/proveedor-cobranza";
import { esDiaHabil } from "@/lib/fechas";
import { calcularEnvios } from "@/lib/motor";
import { marcarComoEnviados, siguienteDiaHabil, simularHastaFecha } from "@/lib/simulacion";

export default function Envios() {
  const { estado, hoy, actualizar, modoDemo } = useCobranza();
  const [fechaElegida, setFechaElegida] = useState<string>(); const [marcado, setMarcado] = useState(false);
  const habil = estado ? esDiaHabil(hoy, estado.config.diasHabiles, estado.config.feriados) : true;
  const proximo = estado && !habil ? siguienteDiaHabil(hoy, estado) : null;
  const fecha = fechaElegida ?? proximo ?? hoy;
  const calculo = useMemo(() => { if (!estado) return { resultado: null, error: undefined }; try { return { resultado: fecha === hoy ? calcularEnvios({ deudores: estado.deudores, deudas: estado.deudas, config: estado.config, plantillas: estado.plantillas, hoy: fecha }) : simularHastaFecha(estado, hoy, fecha), error: undefined }; } catch (e) { return { resultado: null, error: e instanceof Error ? e.message : "No se pudo simular" }; } }, [estado, fecha, hoy]);
  const { resultado, error } = calculo;
  if (!estado) return <main className="pagina"><div className="vacio"><h1>No hay datos para revisar</h1><p>Importá una planilla o cargá la demo.</p></div></main>;
  function marcar() { if (!estado || !resultado || resultado.envios.length === 0 || !window.confirm(`¿Marcar ${resultado.envios.length} envíos como realizados?`)) return; actualizar(marcarComoEnviados(estado, resultado, fecha)); setMarcado(true); }
  async function copiar(texto: string) { await navigator.clipboard.writeText(texto); }
  return <main className="pagina"><header className="cabecera-pagina"><div><p className="eyebrow">Bandeja diaria</p><h1>Envíos</h1><p>Previsualizá cada mensaje y registrá solamente lo que realmente enviaste.</p></div><button className="boton primario" disabled={modoDemo} title={modoDemo ? "Deshabilitado en modo demo" : undefined}><Send size={17} /> Enviar ahora</button></header>
    {!habil && <div className="mensaje info"><CalendarDays /><span><strong>Hoy no es día hábil.</strong>La próxima ejecución corresponde al {proximo}.</span></div>}
    <section className="tarjeta simulador"><div><label htmlFor="fecha-simulacion">Simular hasta una fecha</label><p>Avanza día por día sin modificar tus datos.</p></div><input id="fecha-simulacion" type="date" min={hoy} value={fecha} onChange={(e) => { setFechaElegida(e.target.value); setMarcado(false); }} /></section>
    {error && <div className="mensaje error">{error}</div>}
    <section><div className="seccion-titulo"><div><p className="eyebrow">Vista previa · {fecha}</p><h2>{resultado?.envios.length ?? 0} mensajes preparados</h2></div>{resultado && resultado.advertencias.length > 0 && <span>{resultado.advertencias.length} advertencias</span>}</div><div className="envios-grid">{resultado?.envios.map((envio, indice) => <article className="tarjeta envio" key={`${envio.deudorId}-${envio.canal}-${indice}`}><header><span className={`canal canal-${envio.canal}`}>{envio.canal === "email" ? <Mail /> : <MessageCircle />}{envio.canal}</span><span>{envio.etapa}</span></header><h3>{estado.deudores.find((d) => d.id === envio.deudorId)?.nombre}</h3><small>Para: {envio.para}</small>{envio.asunto && <p className="asunto"><strong>Asunto</strong>{envio.asunto}</p>}<pre>{envio.cuerpo}</pre><footer><button className="boton icono" aria-label="Copiar mensaje" onClick={() => void copiar(envio.cuerpo)}><Copy /></button>{!modoDemo && (envio.canal === "email" ? <a className="boton secundario" href={`mailto:${envio.para}?subject=${encodeURIComponent(envio.asunto ?? "")}&body=${encodeURIComponent(envio.cuerpo)}`}><ExternalLink /> Abrir correo</a> : <a className="boton secundario" target="_blank" rel="noreferrer" href={`https://wa.me/${envio.para.replace(/\D/g, "")}?text=${encodeURIComponent(envio.cuerpo)}`}><ExternalLink /> Abrir WhatsApp</a>)}</footer></article>)}</div>{resultado?.envios.length === 0 && <div className="vacio-linea">No hay mensajes que correspondan para esta fecha.</div>}</section>
    {resultado && resultado.envios.length > 0 && <div className="barra-accion"><div>{marcado ? <><CheckCircle2 /> Envíos registrados en el historial.</> : "Abrí cada canal, enviá y después registrá el lote."}</div><button className="boton primario" disabled={marcado} onClick={marcar}>Marcar {resultado.envios.length} como enviados</button></div>}
  </main>;
}
