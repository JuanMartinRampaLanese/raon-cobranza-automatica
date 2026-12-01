import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AccionesDeudor } from "@/components/publico/acciones-deudor";
import { formatearMonto } from "@/lib/plantillas";
import { formatearFecha, nombreEstado } from "@/lib/presentacion";
import { buscarPortalDeudor } from "@/lib/servidor/portal-deudor";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {
  title: "Estado de cuenta",
  robots: { index: false, follow: false },
};

export default async function EstadoDeCuenta({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const portal = await buscarPortalDeudor(token);
  if (!portal) notFound();

  return (
    <main className="pagina-publica estado-cuenta-publico">
      <header className="estado-publico-cabecera">
        <span className="marca-publica">{portal.negocio}</span>
        <p>Estado de cuenta privado</p>
      </header>
      <section className="estado-publico-principal" data-enter>
        <div>
          <h1>Hola, {portal.nombre}</h1>
          <p>Estas son las cuentas que figuran pendientes. Si ya pagaste o necesitás coordinar, avisá desde esta página.</p>
        </div>
        <div className="deudas-publicas">
          <h2>Pagos pendientes</h2>
          {portal.deudas.length ? (
            <ul>
              {portal.deudas.map((deuda) => (
                <li key={deuda.id}>
                  <div><strong>{deuda.concepto}</strong><span>Vence {formatearFecha(deuda.vencimiento)}</span></div>
                  <div><strong>{formatearMonto(deuda.centavos, deuda.moneda)}</strong><span>{nombreEstado(deuda.estado)}</span></div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vacio-linea">No hay cuentas pendientes.</p>
          )}
        </div>
        <div className="datos-pago-publicos">
          <h2>Datos de pago</h2>
          <p>{portal.datosPago}</p>
        </div>
      </section>
      <AccionesDeudor token={token} />
    </main>
  );
}
