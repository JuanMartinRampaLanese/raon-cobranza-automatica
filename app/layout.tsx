import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AppShell } from "@/components/app/app-shell";
import { ProveedorCobranza } from "@/components/app/proveedor-cobranza";

import "./globals.css";

export const metadata: Metadata = { title: { default: "RAON Cobranza", template: "%s · RAON" }, description: "Cobranza clara y ordenada para negocios chicos." };

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es-UY" data-site-kind="software" data-page-type="software" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('m-enter')" }} /></head>
      <body><ProveedorCobranza><AppShell>{children}</AppShell></ProveedorCobranza></body>
    </html>
  );
}
