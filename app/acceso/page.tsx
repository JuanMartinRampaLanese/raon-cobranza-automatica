import type { Metadata } from "next";
import { CalendarClock, Eye, WalletCards } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { FormularioAcceso } from "@/components/auth/formulario-acceso";

export const metadata: Metadata = {
  title: "Ingresar",
  description: "Acceso por enlace mágico a RAON Cobranza.",
};

export default function Acceso() {
  return (
    <main className="pagina-publica acceso">
      <section className="acceso-seccion" data-enter data-moment-mounted>
        <div className="acceso-tarjeta wrap">
          <div className="acceso-contenido hero-text">
          <Link className="marca-publica" href="/">
            <span className="marca-icono"><WalletCards aria-hidden="true" /></span>
            RAON Cobranza
          </Link>
          <div>
            <h1>Entrá a tu cuenta de cobranza</h1>
            <p>Escribí tu email. Vas a recibir un enlace de un solo uso, sin contraseña.</p>
          </div>
          <Suspense fallback={<p>Cargando acceso…</p>}>
            <FormularioAcceso />
          </Suspense>
          <p className="nota-acceso">El enlace vence y solo funciona una vez.</p>
          </div>
          <figure className="acceso-contexto product-ui" aria-label="Cómo funciona el envío diario">
            <figcaption className="solo-lector">Vista previa del flujo de envío diario</figcaption>
            <CalendarClock aria-hidden="true" />
            <div className="acceso-preview-ui">
              <span>Secuencia preparada</span>
              <strong>Vista previa lista</strong>
              <small>Nada sale hasta que confirmás el primer envío.</small>
            </div>
            <span>Envío diario</span>
            <strong>Lunes a viernes · 09:00 Montevideo</strong>
            <p>La cuenta empieza inactiva. Vos revisás la vista previa y decidís cuándo hacer el primer envío.</p>
            <div className="acceso-contexto-pie"><Eye aria-hidden="true" /> Vista previa antes de enviar</div>
          </figure>
        </div>
      </section>
    </main>
  );
}
