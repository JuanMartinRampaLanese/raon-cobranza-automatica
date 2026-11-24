"use client";

import { Check, CircleDollarSign, Copy, ExternalLink, History, Pause, Pencil, Play, ReceiptText, Trash2 } from "lucide-react";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Dialogo } from "@/components/app/dialogo";
import { useCobranza } from "@/components/app/proveedor-cobranza";
import type { Envio, EstadoDeuda, Moneda } from "@/lib/dominio";
import { diferenciaDias } from "@/lib/fechas";
import { alternarPausaDeuda, validarEdicionManual, validarFechaPago, type EdicionManual } from "@/lib/manual";
import { calcularMetricas, filtrarDeudas, TRAMOS, type TramoAtraso } from "@/lib/panel";
import { formatearMonto } from "@/lib/plantillas";
import { formatearFecha, nombreEstado, nombreEtapa } from "@/lib/presentacion";
import { marcarEstadoCuentaEnviado, prepararEstadoCuenta } from "@/lib/simulacion";

type Filtros = { estado: EstadoDeuda | "todos"; tramo: TramoAtraso | "todos"; deudorId: string; moneda: Moneda | "todas" };
type Modal = { tipo: "pagar" | "editar" | "eliminar"; deudaId: string } | { tipo: "estado"; deudorId: string; envio?: Envio; error?: string } | null;

function Totales({ valores }: { valores: Partial<Record<Moneda, number>> }) {
  const entradas = Object.entries(valores) as [Moneda, number][];
  return <>{entradas.length ? entradas.map(([moneda, valor]) => <span key={moneda}>{formatearMonto(valor, moneda)}</span>) : <span>—</span>}</>;
}

export default function Panel() {
  const { estado, listo, hoy, actualizar, modoDemo } = useCobranza();
  const [filtros, setFiltros] = useState<Filtros>({ estado: "todos", tramo: "todos", deudorId: "todos", moneda: "todas" });
  const [historialDe, setHistorialDe] = useState<string>();
  const [modal, setModal] = useState<Modal>(null);
  const [fechaPago, setFechaPago] = useState(hoy);
  const [errorPago, setErrorPago] = useState<string>();
  const [edicion, setEdicion] = useState<EdicionManual>();
  const [erroresEdicion, setErroresEdicion] = useState<Partial<Record<keyof EdicionManual, string>>>({});
  const [copiado, setCopiado] = useState<"ok" | "error">();
  const [estadoMarcado, setEstadoMarcado] = useState(false);
  const metricas = useMemo(() => estado ? calcularMetricas(estado.deudas, hoy) : null, [estado, hoy]);
  const deudas = useMemo(() => estado ? filtrarDeudas(estado.deudas, hoy, filtros) : [], [estado, filtros, hoy]);

  if (!listo) return <main className="pagina"><p>Cargando datos…</p></main>;
  if (!estado || !metricas || estado.deudas.length === 0) return <main className="pagina"><Vacio /></main>;

  const estadoActual = estado;
  const nombre = (id: string) => estadoActual.deudores.find((deudor) => deudor.id === id)?.nombre ?? id;

  function cambiarDeuda(id: string, cambios: Record<string, unknown>) {
    actualizar((actual) => ({ ...actual, deudas: actual.deudas.map((deuda) => deuda.id === id ? { ...deuda, ...cambios } : deuda), actualizadoEl: hoy }));
  }

  function abrirPago(deudaId: string) { setFechaPago(hoy); setErrorPago(undefined); setModal({ tipo: "pagar", deudaId }); }
  function guardarPago() {
    if (!modal || modal.tipo !== "pagar") return;
    const error = validarFechaPago(fechaPago);
    if (error) { setErrorPago(error); return; }
    cambiarDeuda(modal.deudaId, { estado: "pagada", pagadaEl: fechaPago });
    setModal(null);
  }

  function abrirEdicion(deudaId: string) {
    const deuda = estadoActual.deudas.find((item) => item.id === deudaId);
    const deudor = deuda && estadoActual.deudores.find((item) => item.id === deuda.deudorId);
    if (!deuda || !deudor) return;
    setEdicion({ concepto: deuda.concepto, monto: String(deuda.centavos / 100), moneda: deuda.moneda, vencimiento: deuda.vencimiento, email: deudor.email ?? "", telefono: deudor.telefono ?? "", whatsappConsentimiento: deudor.whatsappConsentimiento });
    setErroresEdicion({});
    setModal({ tipo: "editar", deudaId });
  }

  function guardarEdicion() {
    if (!modal || modal.tipo !== "editar" || !edicion) return;
    const resultado = validarEdicionManual(edicion);
    if (!resultado.ok) { setErroresEdicion(resultado.errores); return; }
    actualizar((actual) => {
      const deuda = actual.deudas.find((item) => item.id === modal.deudaId);
      if (!deuda) return actual;
      return {
        ...actual,
        deudas: actual.deudas.map((item) => item.id === deuda.id ? { ...item, concepto: resultado.valor.concepto, centavos: resultado.valor.centavos, moneda: resultado.valor.moneda, vencimiento: resultado.valor.vencimiento } : item),
        deudores: actual.deudores.map((item) => item.id === deuda.deudorId ? { ...item, email: resultado.valor.email || undefined, telefono: resultado.valor.telefono || undefined, whatsappConsentimiento: resultado.valor.whatsappConsentimiento } : item),
        actualizadoEl: hoy,
      };
    });
    setModal(null);
  }

  function eliminar() {
    if (!modal || modal.tipo !== "eliminar") return;
    actualizar((actual) => ({ ...actual, deudas: actual.deudas.filter((deuda) => deuda.id !== modal.deudaId), actualizadoEl: hoy }));
    setModal(null);
  }

  function pausarDeuda(deudaId: string) {
    const deuda = estadoActual.deudas.find((item) => item.id === deudaId);
    if (!deuda || !["pendiente", "pausada"].includes(deuda.estado)) return;
    cambiarDeuda(deudaId, { estado: alternarPausaDeuda(deuda).estado });
  }

  function pausarDeudor(deudorId: string) {
    actualizar((actual) => ({ ...actual, deudores: actual.deudores.map((deudor) => deudor.id === deudorId ? { ...deudor, pausado: !deudor.pausado } : deudor), actualizadoEl: hoy }));
  }

  function abrirEstadoCuenta(deudorId: string) {
    const deudor = estadoActual.deudores.find((item) => item.id === deudorId);
    const canal = deudor?.email ? "email" : "whatsapp";
    setCopiado(undefined);
    setEstadoMarcado(false);
    try { setModal({ tipo: "estado", deudorId, envio: prepararEstadoCuenta(estadoActual, deudorId, canal, hoy) }); }
    catch (error) { setModal({ tipo: "estado", deudorId, error: error instanceof Error ? error.message : "No se pudo preparar el estado de cuenta" }); }
  }

  async function copiarEstado(envio: Envio) {
    try { await navigator.clipboard.writeText(envio.cuerpo); setCopiado("ok"); }
    catch { setCopiado("error"); }
  }

  function abrirCanal(envio: Envio) {
    if (modoDemo) return;
    if (envio.canal === "email") window.location.href = `mailto:${envio.para}?subject=${encodeURIComponent(envio.asunto ?? "")}&body=${encodeURIComponent(envio.cuerpo)}`;
    else window.open(`https://wa.me/${envio.para.replace(/\D/g, "")}?text=${encodeURIComponent(envio.cuerpo)}`, "_blank", "noopener,noreferrer");
  }

  function marcarEstado(envio: Envio) {
    actualizar((actual) => marcarEstadoCuentaEnviado(actual, envio, hoy));
    setEstadoMarcado(true);
  }

  return <main className="pagina">
    <header className="cabecera-pagina"><div><h1>Panel de cobranza</h1><p>Situación al {formatearFecha(hoy)}</p></div></header>

    <section className="metricas" aria-label="Resumen de cobranza"><article><small>Pendiente</small><strong><Totales valores={metricas.pendiente} /></strong></article><article><small>Vencido</small><strong><Totales valores={metricas.vencido} /></strong></article><article><small>Cobrado este mes</small><strong><Totales valores={metricas.cobradoMes} /></strong></article><article><small>Deudores morosos</small><strong>{metricas.deudoresMorosos}</strong></article><article><small>Promedio de atraso</small><strong>{metricas.promedioDiasAtraso} días</strong></article></section>

    <section className="regla-seccion"><div className="seccion-titulo"><h2>Regla de atraso</h2><span>Seleccioná un tramo para filtrar</span></div><div className="marcas-regla" aria-hidden="true">{[estado.config.etapas[0]?.desde, estado.config.etapas[1]?.desde, estado.config.etapas[2]?.desde, estado.config.etapas[3]?.desde, estado.config.diasAlertaHumano].map((dia, indice) => <span key={`${dia}-${indice}`} style={{ left: `${Math.max(0, Math.min(100, ((dia + 3) / 33) * 100))}%` }}>{dia < 0 ? `−${Math.abs(dia)}` : dia}</span>)}</div><div className="regla-atraso">{metricas.tramos.map((tramo) => <button key={tramo.id} className={`segmento segmento-${tramo.id} ${filtros.tramo === tramo.id ? "seleccionado" : ""}`} style={{ "--peso": Math.max(tramo.cantidad, 0.35) } as CSSProperties} aria-pressed={filtros.tramo === tramo.id} onClick={() => setFiltros({ ...filtros, tramo: filtros.tramo === tramo.id ? "todos" : tramo.id })}><span>{tramo.etiqueta}</span><strong>{tramo.cantidad}</strong><small><Totales valores={tramo.totales} /></small></button>)}</div></section>

    <section className="tarjeta tabla-seccion"><div className="seccion-titulo"><h2>Detalle de deudas</h2><span>{deudas.length} resultados</span></div><div className="filtros"><select aria-label="Estado" value={filtros.estado} onChange={(evento) => setFiltros({ ...filtros, estado: evento.target.value as Filtros["estado"] })}><option value="todos">Todos los estados</option><option value="pendiente">Pendiente</option><option value="pago_informado">Pago informado</option><option value="pausada">Pausada</option><option value="pagada">Pagada</option></select><select aria-label="Deudor" value={filtros.deudorId} onChange={(evento) => setFiltros({ ...filtros, deudorId: evento.target.value })}><option value="todos">Todos los deudores</option>{estado.deudores.map((deudor) => <option value={deudor.id} key={deudor.id}>{deudor.nombre}</option>)}</select><select aria-label="Moneda" value={filtros.moneda} onChange={(evento) => setFiltros({ ...filtros, moneda: evento.target.value as Filtros["moneda"] })}><option value="todas">Todas las monedas</option>{["UYU", "USD", "ARS", "EUR"].map((moneda) => <option key={moneda}>{moneda}</option>)}</select><select aria-label="Tramo" value={filtros.tramo} onChange={(evento) => setFiltros({ ...filtros, tramo: evento.target.value as Filtros["tramo"] })}><option value="todos">Todos los tramos</option>{TRAMOS.map((tramo) => <option value={tramo.id} key={tramo.id}>{tramo.etiqueta}</option>)}</select></div>
      <div className="tabla-scroll"><table><thead><tr><th>Deudor</th><th>Concepto</th><th>Monto</th><th>Vencimiento</th><th>Atraso</th><th>Estado</th><th>Último aviso</th><th>Acciones</th></tr></thead><tbody>{deudas.map((deuda) => { const deudor = estado.deudores.find((item) => item.id === deuda.deudorId); const atraso = diferenciaDias(hoy, deuda.vencimiento); return <tr key={deuda.id}><td><button className="enlace" onClick={() => setHistorialDe(deuda.deudorId)}>{nombre(deuda.deudorId)}</button>{deudor?.pausado && <small className="chip">Deudor pausado</small>}</td><td>{deuda.concepto}</td><td className="numero">{formatearMonto(deuda.centavos, deuda.moneda)}</td><td className="numero">{formatearFecha(deuda.vencimiento)}</td><td>{atraso <= 0 ? "Al día" : `${atraso} días`}</td><td><span className={`estado estado-${deuda.estado}`}>{nombreEstado(deuda.estado)}</span></td><td>{deuda.ultimaEtapa ? nombreEtapa(deuda.ultimaEtapa) : "Sin avisos"}</td><td><div className="acciones-fila"><button className="accion-icono" aria-label={`Marcar pagada la deuda de ${nombre(deuda.deudorId)}`} title="Marcar pagada" onClick={() => abrirPago(deuda.id)}><CircleDollarSign /></button>{["pendiente", "pausada"].includes(deuda.estado) && <button className="accion-icono" aria-label={`${deuda.estado === "pausada" ? "Reanudar" : "Pausar"} deuda de ${nombre(deuda.deudorId)}`} title={deuda.estado === "pausada" ? "Reanudar deuda" : "Pausar deuda"} onClick={() => pausarDeuda(deuda.id)}>{deuda.estado === "pausada" ? <Play /> : <Pause />}</button>}<button className="accion-icono" aria-label={`Editar deuda de ${nombre(deuda.deudorId)}`} title="Editar deuda" onClick={() => abrirEdicion(deuda.id)}><Pencil /></button><button className="accion-icono" aria-label={`Ver historial de ${nombre(deuda.deudorId)}`} title="Ver historial" onClick={() => setHistorialDe(historialDe === deuda.deudorId ? undefined : deuda.deudorId)}><History /></button><button className="accion-icono" aria-label={`Preparar estado de cuenta de ${nombre(deuda.deudorId)}`} title="Estado de cuenta" onClick={() => abrirEstadoCuenta(deuda.deudorId)}><ReceiptText /></button><button className="accion-icono peligro" aria-label={`Eliminar deuda de ${nombre(deuda.deudorId)}`} title="Eliminar deuda" onClick={() => setModal({ tipo: "eliminar", deudaId: deuda.id })}><Trash2 /></button></div></td></tr>; })}</tbody></table></div>
    </section>

    {historialDe && <section className="tarjeta historial"><div className="seccion-titulo"><div><h2>Historial de {nombre(historialDe)}</h2><p>La pausa del deudor frena todas sus cuentas.</p></div><div className="acciones-cabecera"><button className="boton secundario" onClick={() => pausarDeudor(historialDe)}>{estado.deudores.find((deudor) => deudor.id === historialDe)?.pausado ? <Play /> : <Pause />}{estado.deudores.find((deudor) => deudor.id === historialDe)?.pausado ? "Reanudar deudor" : "Pausar deudor"}</button><button className="boton primario" onClick={() => abrirEstadoCuenta(historialDe)}>Preparar estado de cuenta</button></div></div>{estado.historial.filter((registro) => registro.deudorId === historialDe).slice().reverse().map((registro) => <article key={registro.id}><span>{formatearFecha(registro.creadoEl.slice(0, 10))}</span><strong>{nombreEtapa(registro.etapa)}</strong><small>{registro.canal === "email" ? "Email" : "WhatsApp"} a {registro.para}</small></article>)}{!estado.historial.some((registro) => registro.deudorId === historialDe) && <p className="vacio-linea">Todavía no hay actividad registrada.</p>}</section>}

    <Dialogo abierto={modal?.tipo === "pagar"} titulo="Marcar deuda como pagada" descripcion="La fecha queda guardada en el historial de la cuenta." onCerrar={() => setModal(null)}><form onSubmit={(evento) => { evento.preventDefault(); guardarPago(); }}><label className="campo">Fecha de pago<input type="date" value={fechaPago} onChange={(evento) => setFechaPago(evento.target.value)} aria-invalid={Boolean(errorPago)} />{errorPago && <small className="error-campo">{errorPago}</small>}</label><div className="acciones-dialogo"><button type="button" className="boton secundario" onClick={() => setModal(null)}>Cancelar</button><button className="boton primario">Guardar pago</button></div></form></Dialogo>

    <Dialogo abierto={modal?.tipo === "editar"} titulo="Editar deuda" descripcion="Actualizá la cuenta y los datos de contacto de la persona." onCerrar={() => setModal(null)} className="dialogo-ancho">{edicion && <form onSubmit={(evento) => { evento.preventDefault(); guardarEdicion(); }}><div className="formulario-dialogo"><Campo label="Concepto" error={erroresEdicion.concepto}><input value={edicion.concepto} onChange={(evento) => setEdicion({ ...edicion, concepto: evento.target.value })} /></Campo><Campo label="Monto" error={erroresEdicion.monto}><input inputMode="decimal" value={edicion.monto} onChange={(evento) => setEdicion({ ...edicion, monto: evento.target.value })} /></Campo><Campo label="Moneda"><select value={edicion.moneda} onChange={(evento) => setEdicion({ ...edicion, moneda: evento.target.value as Moneda })}>{["UYU", "USD", "ARS", "EUR"].map((moneda) => <option key={moneda}>{moneda}</option>)}</select></Campo><Campo label="Vencimiento" error={erroresEdicion.vencimiento}><input type="date" value={edicion.vencimiento} onChange={(evento) => setEdicion({ ...edicion, vencimiento: evento.target.value })} /></Campo><Campo label="Email" error={erroresEdicion.email}><input type="email" value={edicion.email} onChange={(evento) => setEdicion({ ...edicion, email: evento.target.value })} /></Campo><Campo label="Teléfono" error={erroresEdicion.telefono}><input type="tel" value={edicion.telefono} onChange={(evento) => setEdicion({ ...edicion, telefono: evento.target.value })} /></Campo><label className="check-dialogo"><input type="checkbox" checked={edicion.whatsappConsentimiento} onChange={(evento) => setEdicion({ ...edicion, whatsappConsentimiento: evento.target.checked })} /> Tiene consentimiento para WhatsApp</label></div><div className="acciones-dialogo"><button type="button" className="boton secundario" onClick={() => setModal(null)}>Cancelar</button><button className="boton primario">Guardar cambios</button></div></form>}</Dialogo>

    <Dialogo abierto={modal?.tipo === "eliminar"} titulo="Eliminar deuda" descripcion="El historial de envíos se conserva. Esta acción no se puede deshacer." onCerrar={() => setModal(null)}><div className="acciones-dialogo"><button className="boton secundario" onClick={() => setModal(null)}>Cancelar</button><button className="boton peligro-solido" onClick={eliminar}>Eliminar deuda</button></div></Dialogo>

    <Dialogo abierto={modal?.tipo === "estado"} titulo={`Estado de cuenta de ${modal?.tipo === "estado" ? nombre(modal.deudorId) : ""}`} descripcion="Revisá el texto, abrí el canal y registralo únicamente después de enviarlo." onCerrar={() => setModal(null)} className="dialogo-ancho">{modal?.tipo === "estado" && (modal.error ? <div className="mensaje error" role="alert">{modal.error}</div> : modal.envio && <><div className="preview-estado"><strong>{modal.envio.asunto}</strong><pre>{modal.envio.cuerpo}</pre></div><p className="estado-copia" role="status">{copiado === "ok" ? "Copiado" : copiado === "error" ? "No pudimos copiar. Seleccioná el texto manualmente." : ""}</p><div className="acciones-dialogo acciones-dialogo-separadas"><button className="boton secundario" onClick={() => void copiarEstado(modal.envio!)}><Copy /> Copiar</button><button className="boton secundario" disabled={modoDemo} title={modoDemo ? "Disponible fuera del modo demo" : undefined} onClick={() => abrirCanal(modal.envio!)}><ExternalLink /> {modal.envio.canal === "email" ? "Abrir correo" : "Abrir WhatsApp"}</button><button className="boton primario" disabled={estadoMarcado} onClick={() => marcarEstado(modal.envio!)}>{estadoMarcado ? <Check /> : null}{estadoMarcado ? "Marcado como enviado" : "Marcar como enviado"}</button></div></>)}</Dialogo>
  </main>;
}

function Campo({ label, error, children }: { label: string; error?: string; children: ReactNode }) { return <label className="campo">{label}{children}{error && <small className="error-campo">{error}</small>}</label>; }
function Vacio() { return <div className="vacio"><h1>Todavía no hay datos</h1><p>Importá una planilla para empezar a ordenar la cobranza.</p></div>; }
