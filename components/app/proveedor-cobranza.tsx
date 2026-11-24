"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { crearAlmacenLocal, type Almacen } from "@/lib/almacen";
import type { EstadoCobranza } from "@/lib/almacen/tipos";
import { crearDatosEjemplo } from "@/lib/datos-ejemplo";

interface ContextoCobranza { estado: EstadoCobranza | null; listo: boolean; hoy: string; aviso?: string; modoDemo: boolean; requiereConfirmarReemplazo: boolean; actualizar: (cambio: EstadoCobranza | ((actual: EstadoCobranza) => EstadoCobranza)) => void; cargarEjemplo: () => void }
const Contexto = createContext<ContextoCobranza | null>(null);

export function ProveedorCobranza({ children }: { children: ReactNode }) {
  const hoy = useMemo(() => new Date().toLocaleDateString("en-CA"), []);
  const modoDemo = process.env.NEXT_PUBLIC_DEMO_MODE !== "false";
  const almacen = useRef<Almacen | null>(null);
  const [estado, setEstado] = useState<EstadoCobranza | null>(null);
  const [aviso, setAviso] = useState<string>();
  const [listo, setListo] = useState(false);
  const [requiereConfirmarReemplazo, setRequiereConfirmarReemplazo] = useState(false);
  useEffect(() => { almacen.current = crearAlmacenLocal(window.localStorage); const lectura = almacen.current.leer(); const inicial = lectura.estado ?? (modoDemo ? crearDatosEjemplo(hoy) : null); setEstado(inicial); setAviso(lectura.aviso); setRequiereConfirmarReemplazo(Boolean(lectura.estado)); if (inicial && !lectura.estado) almacen.current.guardar(inicial); setListo(true); }, [hoy, modoDemo]);
  const actualizar = useCallback((cambio: EstadoCobranza | ((actual: EstadoCobranza) => EstadoCobranza)) => { setEstado((actual) => { if (!actual && typeof cambio === "function") return actual; const siguiente = typeof cambio === "function" ? cambio(actual as EstadoCobranza) : cambio; const resultado = almacen.current?.guardar(siguiente); setAviso(resultado?.aviso); setRequiereConfirmarReemplazo(true); return siguiente; }); }, []);
  const cargarEjemplo = useCallback(() => actualizar(crearDatosEjemplo(hoy)), [actualizar, hoy]);
  return <Contexto.Provider value={{ estado, listo, hoy, aviso, modoDemo, requiereConfirmarReemplazo, actualizar, cargarEjemplo }}>{children}</Contexto.Provider>;
}
export function useCobranza(): ContextoCobranza { const valor = useContext(Contexto); if (!valor) throw new Error("useCobranza debe usarse dentro de ProveedorCobranza"); return valor; }
