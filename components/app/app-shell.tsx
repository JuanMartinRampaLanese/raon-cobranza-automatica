"use client";

import { BarChart3, CalendarClock, FileUp, Settings2, WalletCards } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useCobranza } from "@/components/app/proveedor-cobranza";
import { BotonSalir } from "@/components/auth/boton-salir";

const enlaces = [{ href: "/panel", texto: "Panel", Icono: BarChart3 }, { href: "/importar", texto: "Importar", Icono: FileUp }, { href: "/envios", texto: "Envíos", Icono: CalendarClock }, { href: "/configuracion", texto: "Configuración", Icono: Settings2 }];
export function AppShell({ children }: { children: ReactNode }) {
  const ruta = usePathname(); const { aviso, modoDemo, modoCuenta } = useCobranza();
  if (ruta === "/" || ruta === "/acceso" || ruta.startsWith("/p/") || ruta.startsWith("/auth/")) return children;
  return <div className="app-layout"><aside className="sidebar"><Link className="marca" href="/"><span className="marca-icono"><WalletCards size={19} /></span><span>RAON</span></Link><nav aria-label="Principal">{enlaces.map(({ href, texto, Icono }) => <Link className={ruta === href ? "activo" : ""} href={href} key={href}><Icono size={18} /><span>{texto}</span></Link>)}</nav><div className="sidebar-pie"><span className="punto" /> {modoCuenta ? "Cuenta conectada" : "Datos locales"}{modoCuenta && <BotonSalir />}</div></aside><div className="app-contenido"><header className="barra-movil"><Link className="marca" href="/">RAON</Link><nav>{enlaces.map(({ href, texto }) => <Link className={ruta === href ? "activo" : ""} href={href} key={href}>{texto}</Link>)}</nav>{modoCuenta && <BotonSalir />}</header>{modoDemo && !modoCuenta && <div className="demo-banner">Modo demo, datos inventados, no envía mensajes reales</div>}{aviso && <div className="aviso-global" role="status">{aviso}</div>}{children}</div></div>;
}
