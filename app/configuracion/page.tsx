"use client";

import { CheckCircle2, RotateCcw, Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Dialogo } from "@/components/app/dialogo";
import { useCobranza } from "@/components/app/proveedor-cobranza";
import { configCobranzaSchema, estadoCobranzaSchema } from "@/lib/almacen";
import type { EstadoCobranza } from "@/lib/almacen/tipos";
import type { ConfigCobranza, Etapa } from "@/lib/dominio";
import { plantillasPorDefecto, renderizarEstadoCuenta, renderizarPlantilla } from "@/lib/plantillas";
import { nombreEtapa } from "@/lib/presentacion";

const ETAPAS: Etapa[] = ["previo", "vencido", "aviso2", "aviso3", "humano", "gracias"];
const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export default function Configuracion() {
  const { estado, hoy, actualizar } = useCobranza();
  const [borradorLocal, setBorrador] = useState<EstadoCobranza>();
  const [sucio, setSucio] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);
  const [etapa, setEtapa] = useState<Etapa>("vencido");
  const [confirmarRestauracion, setConfirmarRestauracion] = useState(false);

  const borrador = borradorLocal ?? estado ?? undefined;
  useEffect(() => {
    const avisar = (evento: BeforeUnloadEvent) => { if (sucio) evento.preventDefault(); };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [sucio]);

  const muestra = useMemo(() => {
    if (!borrador) return null;
    const deudor = borrador.deudores[0];
    const deudas = borrador.deudas.filter((deuda) => deuda.deudorId === deudor?.id).slice(0, 2);
    return deudor && deudas.length ? renderizarPlantilla({ etapa, deudor, deudas, negocio: borrador.config.negocio, datosPago: borrador.config.datosPago, hoy, plantillas: borrador.plantillas }) : null;
  }, [borrador, etapa, hoy]);
  const muestraEstado = useMemo(() => {
    if (!borrador) return null;
    const deudor = borrador.deudores[0];
    const deudas = borrador.deudas.filter((deuda) => deuda.deudorId === deudor?.id).slice(0, 2);
    return deudor && deudas.length ? renderizarEstadoCuenta({ deudor, deudas, negocio: borrador.config.negocio, datosPago: borrador.config.datosPago, hoy, plantilla: borrador.plantillaEstadoCuenta }) : null;
  }, [borrador, hoy]);

  if (!estado || !borrador) return <main className="pagina"><p>Cargando configuración…</p></main>;

  function cambiar(transformar: (actual: EstadoCobranza) => EstadoCobranza) {
    const estadoInicial = estado;
    if (!estadoInicial) return;
    setBorrador((actual) =>
      transformar(actual ?? structuredClone(estadoInicial)),
    );
    setSucio(true);
    setGuardado(false);
    setErrores([]);
  }
  function config<K extends keyof ConfigCobranza>(clave: K, valor: ConfigCobranza[K]) { cambiar((actual) => ({ ...actual, config: { ...actual.config, [clave]: valor } })); }
  function plantilla(clave: "asunto" | "cuerpo" | "whatsapp", valor: string) { cambiar((actual) => ({ ...actual, plantillas: { ...actual.plantillas, [etapa]: { ...actual.plantillas[etapa], [clave]: valor } } })); }
  function plantillaEstado(clave: "asunto" | "cuerpo", valor: string) { cambiar((actual) => ({ ...actual, plantillaEstadoCuenta: { ...actual.plantillaEstadoCuenta, [clave]: valor } })); }

  function guardar() {
    if (!borrador) return;
    const configValidada = configCobranzaSchema.safeParse(borrador.config);
    const candidato = { ...borrador, actualizadoEl: hoy };
    const estadoValidado = estadoCobranzaSchema.safeParse(candidato);
    if (!configValidada.success || !estadoValidado.success) {
      const issues = !configValidada.success ? configValidada.error.issues : estadoValidado.success ? [] : estadoValidado.error.issues;
      setErrores([...new Set(issues.map((issue) => issue.message))]);
      return;
    }
    actualizar(estadoValidado.data);
    setBorrador(structuredClone(estadoValidado.data));
    setSucio(false);
    setGuardado(true);
  }

  function restaurar() {
    cambiar((actual) => ({ ...actual, plantillas: { ...actual.plantillas, [etapa]: structuredClone(plantillasPorDefecto[etapa]) } }));
    setConfirmarRestauracion(false);
  }

  function cambiarDia(dia: number, activo: boolean) {
    if (!borrador) return;
    const dias = activo ? [...new Set([...borrador.config.diasHabiles, dia])].sort() : borrador.config.diasHabiles.filter((valor) => valor !== dia);
    config("diasHabiles", dias);
  }

  return <main className="pagina">
    <header className="cabecera-pagina"><div><h1>Configuración</h1><p>Definí la secuencia, los días de trabajo y el tono de tus mensajes.</p>{sucio && <p className="aviso-borrador" role="status">Tenés cambios sin guardar.</p>}</div><button className="boton primario" onClick={guardar}>{guardado ? <CheckCircle2 /> : <Save />}{guardado ? "Guardado" : "Guardar cambios"}</button></header>
    {errores.length > 0 && <div className="mensaje error resumen-errores" role="alert"><div><strong>No guardamos la configuración.</strong><ul>{errores.map((error) => <li key={error}>{error}</li>)}</ul></div></div>}
    <div className="config-grid">
      <section className="tarjeta formulario"><div className="seccion-titulo"><h2>Datos generales</h2></div><label>Nombre del negocio<input value={borrador.config.negocio} onChange={(evento) => config("negocio", evento.target.value)} /></label><label>Datos de pago<textarea rows={3} value={borrador.config.datosPago} onChange={(evento) => config("datosPago", evento.target.value)} /></label><label>Email del responsable<input type="email" value={borrador.config.emailDuenio} onChange={(evento) => config("emailDuenio", evento.target.value)} /></label></section>
      <section className="tarjeta formulario"><div className="seccion-titulo"><h2>Días y alertas</h2></div><fieldset className="dias-semana"><legend>Días hábiles</legend>{DIAS.map((dia, indice) => <label key={dia}><input type="checkbox" checked={borrador.config.diasHabiles.includes(indice + 1)} onChange={(evento) => cambiarDia(indice + 1, evento.target.checked)} /> {dia}</label>)}</fieldset><label>Feriados (uno por línea)<textarea rows={5} value={borrador.config.feriados.join("\n")} onChange={(evento) => config("feriados", evento.target.value.split(/\s+/).filter(Boolean))} /><small>Usá el formato AAAA-MM-DD.</small></label><label>Alerta humana desde<input type="number" min="1" value={borrador.config.diasAlertaHumano} onChange={(evento) => config("diasAlertaHumano", Number(evento.target.value))} /><small>días de atraso</small></label></section>
      <section className="tarjeta formulario ancho"><div className="seccion-titulo"><h2>Etapas y canales</h2></div><div className="etapas-config">{borrador.config.etapas.map((item, indice) => <label key={item.id}><span>{nombreEtapa(item.id)}</span><input type="number" min={item.id === "previo" ? 1 : 0} value={item.id === "previo" ? Math.abs(item.desde) : item.desde} onChange={(evento) => config("etapas", borrador.config.etapas.map((etapaConfig, posicion) => posicion === indice ? { ...etapaConfig, desde: item.id === "previo" ? -Math.abs(Number(evento.target.value)) : Number(evento.target.value) } : etapaConfig))} /><small>{item.id === "previo" ? "días antes" : "días después"}</small></label>)}</div><div className="checks"><label><input type="checkbox" checked={borrador.config.canales.email} onChange={(evento) => config("canales", { ...borrador.config.canales, email: evento.target.checked })} /> Email</label><label><input type="checkbox" checked={borrador.config.canales.whatsapp} onChange={(evento) => config("canales", { ...borrador.config.canales, whatsapp: evento.target.checked })} /> WhatsApp</label><label><input type="checkbox" checked={borrador.config.agruparPorDeudor} onChange={(evento) => config("agruparPorDeudor", evento.target.checked)} /> Agrupar deudas por persona</label></div></section>
      <section className="tarjeta plantillas ancho"><div className="seccion-titulo"><h2>Editor de plantillas</h2><button className="boton texto" onClick={() => setConfirmarRestauracion(true)}><RotateCcw /> Restaurar</button></div><div className="tabs" role="tablist">{ETAPAS.map((item) => <button role="tab" aria-selected={etapa === item} className={etapa === item ? "activo" : ""} key={item} onClick={() => setEtapa(item)}>{nombreEtapa(item)}</button>)}</div><div className="editor-grid"><div className="formulario"><label>Asunto<input value={borrador.plantillas[etapa].asunto} onChange={(evento) => plantilla("asunto", evento.target.value)} /></label><label>Cuerpo<textarea rows={12} value={borrador.plantillas[etapa].cuerpo} onChange={(evento) => plantilla("cuerpo", evento.target.value)} /></label><label>Plantilla de WhatsApp<input value={borrador.plantillas[etapa].whatsapp} onChange={(evento) => plantilla("whatsapp", evento.target.value)} /></label><p className="ayuda">Variables: {"{nombre}, {negocio}, {detalle}, {dias}, {datos_pago}, {enlace}, {pie}"}</p></div><div className="preview-mensaje"><span>Vista previa</span><strong>{muestra?.asunto ?? "Importá una deuda para ver una vista previa"}</strong><pre>{muestra?.cuerpo}</pre></div></div><div className="subeditor"><div className="seccion-titulo"><h3>Estado de cuenta</h3></div><div className="editor-grid"><div className="formulario"><label>Asunto<input value={borrador.plantillaEstadoCuenta.asunto} onChange={(evento) => plantillaEstado("asunto", evento.target.value)} /></label><label>Cuerpo<textarea rows={8} value={borrador.plantillaEstadoCuenta.cuerpo} onChange={(evento) => plantillaEstado("cuerpo", evento.target.value)} /></label></div><div className="preview-mensaje"><span>Vista previa</span><strong>{muestraEstado?.asunto ?? "Importá una deuda para ver una vista previa"}</strong><pre>{muestraEstado?.cuerpo}</pre></div></div></div></section>
    </div>
    <Dialogo abierto={confirmarRestauracion} titulo={`Restaurar ${nombreEtapa(etapa)}`} descripcion="El texto actual de esta plantilla se reemplaza por el original. El cambio queda en borrador hasta que guardes." onCerrar={() => setConfirmarRestauracion(false)}><div className="acciones-dialogo"><button className="boton secundario" onClick={() => setConfirmarRestauracion(false)}>Cancelar</button><button className="boton primario" onClick={restaurar}>Restaurar plantilla</button></div></Dialogo>
  </main>;
}
