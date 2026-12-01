"use client";

import { CalendarCheck, CircleDollarSign, FileSpreadsheet, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Dialogo } from "@/components/app/dialogo";
import { useCobranza } from "@/components/app/proveedor-cobranza";

export default function Inicio() {
  const router = useRouter();
  const { cargarEjemplo, requiereConfirmarReemplazo, modoCuenta } = useCobranza();
  const [confirmar, setConfirmar] = useState(false);
  useEffect(() => { document.querySelector<HTMLElement>('[data-moment="letters-assemble"]')?.setAttribute("data-moment-mounted", ""); }, []);

  function solicitarDemo() {
    if (requiereConfirmarReemplazo) setConfirmar(true);
    else cargarDemo();
  }
  function cargarDemo() { cargarEjemplo(); setConfirmar(false); router.push("/panel"); }

  return <>
    <header className="landing-nav nav"><div className="wrap"><span className="marca">RAON</span>{modoCuenta ? <Link className="boton secundario" href="/acceso">Ingresar con cuenta</Link> : <button className="boton secundario" onClick={solicitarDemo}>Abrir demo</button>}</div></header>
    <main className="landing">
      <section className="hero hero--split" data-enter><div className="wrap"><div className="hero-wrap hero-text"><div className="hero-copy"><h1>Cobranza para pymes.<br /><span>Sin perseguir a nadie.</span></h1><p className="bajada">Importá tus cuentas, revisá qué corresponde hoy y enviá cada recordatorio con contexto. Todo queda visible y bajo tu control.</p>{modoCuenta ? <Link className="boton primario" href="/acceso">Ingresar a mi cuenta</Link> : <button className="boton primario" onClick={solicitarDemo}>Probar con datos de ejemplo</button>}<p className="microcopy">{modoCuenta ? "Acceso por enlace de un solo uso." : "5 etapas configurables. No requiere cuenta ni envía mensajes reales."}</p></div>
        <div className="hero-collage mock" data-ui role="img" aria-label="Secuencia real de avisos de cobranza"><div className="secuencia-preview"><header><span>Regla de atraso</span><ShieldCheck /></header><div className="regla-demo"><i /><i /><i /><i /><i /></div><div className="marcas-demo"><span>−3</span><span>1</span><span>7</span><span>15</span><span>30</span></div><article><small>Primer aviso</small><strong>Hola Ana, la factura FAC-104 venció ayer.</strong></article></div><div className="mock-estado"><CalendarCheck /><span>Secuencia configurable</span><ShieldCheck /><span>Confirmación manual</span></div></div>
      </div></div></section>
      <section className="pasos" data-moment="letters-assemble"><div className="wrap"><h2 className="mo-la__type">El circuito de cobranza, todos los días.</h2><div className="pasos-grid" data-ui><article><FileSpreadsheet /><span>01</span><h3>Importá la planilla</h3><p>Subí tu CSV o Excel y corregí filas antes de guardar.</p></article><article><CalendarCheck /><span>02</span><h3>Revisá los avisos</h3><p>El motor ordena vencimientos y prepara el mensaje correcto.</p></article><article><CircleDollarSign /><span>03</span><h3>Registrá la cobranza</h3><p>Marcá pagos y envíos para conservar el historial.</p></article></div>{modoCuenta ? <Link className="boton primario" href="/acceso">Ingresar a mi cuenta</Link> : <button className="boton primario" onClick={solicitarDemo}>Probar el circuito</button>}</div></section>
    </main>
    <footer className="landing-footer closing"><div className="wrap"><div className="footer-principal"><p>Menos seguimiento manual.<br /><span>Más claridad para cobrar.</span></p>{modoCuenta ? <Link className="boton secundario inverso" href="/acceso">Ingresar con cuenta</Link> : <button className="boton secundario inverso" onClick={solicitarDemo}>Ver la demo</button>}</div><div className="footer-detalle"><span>{modoCuenta ? "Datos protegidos por organización" : "Datos guardados en tu navegador"}</span><span>Mensajes revisados antes de enviar</span><span>Historial por persona y por deuda</span></div></div></footer>
    <Dialogo abierto={confirmar} titulo="Cargar los datos de ejemplo" descripcion="La muestra reemplaza las cuentas que guardaste en este navegador. Tus datos actuales dejan de estar disponibles." onCerrar={() => setConfirmar(false)}><div className="acciones-dialogo"><button className="boton secundario" onClick={() => setConfirmar(false)}>Cancelar</button><button className="boton primario" onClick={cargarDemo}>Reemplazar y abrir demo</button></div></Dialogo>
  </>;
}
