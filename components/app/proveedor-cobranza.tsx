"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { crearAlmacenLocal, crearEstadoVacio, estadoCobranzaSchema, type Almacen } from "@/lib/almacen";
import type { EstadoCobranza } from "@/lib/almacen/tipos";
import { crearDatosEjemplo } from "@/lib/datos-ejemplo";
import { hoyEnMontevideo } from "@/lib/fechas";

interface ContextoCobranza { estado: EstadoCobranza | null; listo: boolean; hoy: string; aviso?: string; modoDemo: boolean; requiereConfirmarReemplazo: boolean; actualizar: (cambio: EstadoCobranza | ((actual: EstadoCobranza) => EstadoCobranza)) => void; cargarEjemplo: () => void }
const Contexto = createContext<ContextoCobranza | null>(null);

export function ProveedorCobranza({ children }: { children: ReactNode }) {
  const hoy = useMemo(() => hoyEnMontevideo(), []);
  const modoDemo = esModoDemo(process.env.NEXT_PUBLIC_DEMO_MODE);
  const almacen = useRef<Almacen | null>(null);
  const [estado, setEstado] = useState<EstadoCobranza | null>(null);
  const [aviso, setAviso] = useState<string>();
  const [listo, setListo] = useState(false);
  useEffect(() => {
    almacen.current = crearAlmacenLocal(window.localStorage);
    const lectura = almacen.current.leer();
    const inicial = lectura.estado ?? (modoDemo ? crearDatosEjemplo(hoy) : crearEstadoVacio(hoy));
    setEstado(inicial);
    setAviso(lectura.aviso);
    if (!lectura.estado) almacen.current.guardar(inicial);
    setListo(true);
  }, [hoy, modoDemo]);
  const actualizar = useCallback((cambio: EstadoCobranza | ((actual: EstadoCobranza) => EstadoCobranza)) => {
    setEstado((actual) => {
      if (!actual && typeof cambio === "function") return actual;
      const candidato = typeof cambio === "function" ? cambio(actual as EstadoCobranza) : cambio;
      const validado = estadoCobranzaSchema.safeParse(candidato);
      if (!validado.success) {
        setAviso("No guardamos el cambio porque contiene datos inválidos.");
        return actual;
      }
      const resultado = almacen.current?.guardar(validado.data);
      setAviso(resultado?.aviso);
      return validado.data;
    });
  }, []);
  const cargarEjemplo = useCallback(() => actualizar(crearDatosEjemplo(hoy)), [actualizar, hoy]);
  const requiereConfirmarReemplazo = Boolean(estado && !estado.datosEjemplo && (estado.deudas.length || estado.deudores.length || estado.historial.length));
  return <Contexto.Provider value={{ estado, listo, hoy, aviso, modoDemo, requiereConfirmarReemplazo, actualizar, cargarEjemplo }}>{children}</Contexto.Provider>;
}
export function useCobranza(): ContextoCobranza { const valor = useContext(Contexto); if (!valor) throw new Error("useCobranza debe usarse dentro de ProveedorCobranza"); return valor; }

export function esModoDemo(valor: string | undefined): boolean { return valor === "true"; }
