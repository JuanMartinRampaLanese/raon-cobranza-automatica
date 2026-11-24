"use client";

import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { useCobranza } from "@/components/app/proveedor-cobranza";
import { importarBytes } from "@/lib/importar/archivo";
import { fusionarImportacion } from "@/lib/importar/fusionar";
import type { ReporteImportacion } from "@/lib/importar";

const MODELO = "id,cliente,email,telefono,concepto,monto,moneda,vencimiento,estado,consentimiento_whatsapp,ultimo_aviso\nFAC-001,Cliente ejemplo,cliente@ejemplo.com,+59899123456,Servicio mensual,12500,UYU,2026-12-10,pendiente,si,\n";

export default function Importar() {
  const { estado, hoy, actualizar } = useCobranza(); const input = useRef<HTMLInputElement>(null);
  const [reporte, setReporte] = useState<ReporteImportacion>(); const [nombre, setNombre] = useState(""); const [error, setError] = useState<string>(); const [guardado, setGuardado] = useState<string>();
  async function leer(archivo?: File) { if (!archivo) return; setError(undefined); setGuardado(undefined); setNombre(archivo.name); try { const extension = archivo.name.slice(archivo.name.lastIndexOf(".")); setReporte(await importarBytes(new Uint8Array(await archivo.arrayBuffer()), extension)); } catch (e) { setReporte(undefined); setError(e instanceof Error ? e.message : "No se pudo leer el archivo"); } }
  function confirmar() { if (!estado || !reporte || reporte.errores.length) return; const fusion = fusionarImportacion(estado, reporte); actualizar({ ...fusion.estado, actualizadoEl: hoy }); setGuardado(`${reporte.filasImportadas} filas importadas. ${fusion.advertencias.length} observaciones de fusión.`); }
  function descargar() { const url = URL.createObjectURL(new Blob([MODELO], { type: "text/csv;charset=utf-8" })); const a = document.createElement("a"); a.href = url; a.download = "modelo-cobranza-raon.csv"; a.click(); URL.revokeObjectURL(url); }
  return <main className="pagina"><header className="cabecera-pagina"><div><p className="eyebrow">Entrada de datos</p><h1>Importar cuentas</h1><p>Revisá el informe antes de reemplazar o sumar información.</p></div><button className="boton secundario" onClick={descargar}><Download size={17} /> Descargar modelo</button></header>
    <section className="importador tarjeta"><input ref={input} className="solo-lector" type="file" accept=".csv,.xlsx,.xls" onChange={(e) => void leer(e.target.files?.[0])} /><button className="zona-carga" onClick={() => input.current?.click()}><UploadCloud size={32} /><strong>Elegí un CSV o Excel</strong><span>Hasta 5 MB · formatos .csv y .xlsx</span></button>{nombre && <p className="archivo-elegido"><FileSpreadsheet size={18} /> {nombre}</p>}</section>
    {error && <div className="mensaje error"><AlertTriangle /> <span><strong>No pudimos importar el archivo.</strong>{error}</span></div>}
    {reporte && <section className="tarjeta reporte"><div className="seccion-titulo"><div><p className="eyebrow">Informe previo</p><h2>{reporte.filasImportadas} filas listas</h2></div>{reporte.errores.length === 0 && <CheckCircle2 className="exito-icono" />}</div><div className="resumen-importacion"><article><strong>{reporte.deudores.length}</strong><span>deudores</span></article><article><strong>{reporte.deudas.length}</strong><span>deudas</span></article><article><strong>{reporte.advertencias.length}</strong><span>advertencias</span></article><article><strong>{reporte.errores.length}</strong><span>errores</span></article></div>{reporte.errores.length > 0 && <Lista titulo="Errores que tenés que corregir" items={reporte.errores} error />}{reporte.advertencias.length > 0 && <Lista titulo="Advertencias" items={reporte.advertencias} />}<div className="acciones-finales"><button className="boton primario" disabled={!estado || reporte.errores.length > 0} onClick={confirmar}>Confirmar importación</button><span>Los estados, pausas y el historial existente se conservan al reimportar.</span></div></section>}
    {guardado && <div className="mensaje exito"><CheckCircle2 /> <span><strong>Importación guardada.</strong>{guardado}</span></div>}
  </main>;
}
function Lista({ titulo, items, error = false }: { titulo: string; items: { fila: number; motivo: string }[]; error?: boolean }) { return <div className={`lista-reporte ${error ? "con-error" : ""}`}><h3>{titulo}</h3><ul>{items.slice(0, 30).map((i, n) => <li key={`${i.fila}-${n}`}><span>Fila {i.fila}</span>{i.motivo}</li>)}</ul>{items.length > 30 && <p>Y {items.length - 30} más.</p>}</div>; }
