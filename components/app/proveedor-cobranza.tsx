"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { crearAlmacenLocal, crearEstadoVacio, estadoCobranzaSchema, type Almacen } from "@/lib/almacen";
import { crearAlmacenSupabase } from "@/lib/almacen/supabase";
import type { EstadoCobranza } from "@/lib/almacen/tipos";
import { crearDatosEjemplo } from "@/lib/datos-ejemplo";
import { hoyEnMontevideo } from "@/lib/fechas";

import { hayConfigSupabasePublica } from "@/lib/supabase/config";

interface ContextoCobranza { estado: EstadoCobranza | null; listo: boolean; hoy: string; aviso?: string; modoDemo: boolean; modoCuenta: boolean; requiereConfirmarReemplazo: boolean; actualizar: (cambio: EstadoCobranza | ((actual: EstadoCobranza) => EstadoCobranza)) => void; cargarEjemplo: () => void; recargar: () => Promise<void> }
const Contexto = createContext<ContextoCobranza | null>(null);

export function ProveedorCobranza({ children }: { children: ReactNode }) {
  const hoy = useMemo(() => hoyEnMontevideo(), []);
  const ruta = usePathname();
  const modoDemo = esModoDemo(process.env.NEXT_PUBLIC_DEMO_MODE);
  const modoCuenta = hayConfigSupabasePublica();
  const almacen = useRef<Almacen | null>(null);
  const [estado, setEstado] = useState<EstadoCobranza | null>(null);
  const [aviso, setAviso] = useState<string>();
  const [listo, setListo] = useState(false);
  const rutaPublica = ruta === "/" || ruta === "/acceso" || ruta.startsWith("/p/") || ruta.startsWith("/auth/");
  const cargar = useCallback(async () => {
    if (modoCuenta && rutaPublica) {
      setListo(true);
      return;
    }
    almacen.current = modoCuenta ? crearAlmacenSupabase() : crearAlmacenLocal(window.localStorage);
    const lectura = await almacen.current.leer();
    const inicial = lectura.estado ?? (modoDemo && !modoCuenta ? crearDatosEjemplo(hoy) : crearEstadoVacio(hoy));
    setEstado(inicial);
    setAviso(lectura.aviso);
    if (!lectura.estado && !modoCuenta) await almacen.current.guardar(inicial);
    setListo(true);
  }, [hoy, modoCuenta, modoDemo, rutaPublica]);
  useEffect(() => {
    const inicio = window.setTimeout(() => void cargar(), 0);
    return () => window.clearTimeout(inicio);
  }, [cargar]);
  const actualizar = useCallback((cambio: EstadoCobranza | ((actual: EstadoCobranza) => EstadoCobranza)) => {
    setEstado((actual) => {
      if (!actual && typeof cambio === "function") return actual;
      const candidato = typeof cambio === "function" ? cambio(actual as EstadoCobranza) : cambio;
      const validado = estadoCobranzaSchema.safeParse(candidato);
      if (!validado.success) {
        setAviso("No guardamos el cambio porque contiene datos inválidos.");
        return actual;
      }
      void almacen.current?.guardar(validado.data).then((resultado) => {
        setAviso(resultado.aviso);
        if (!resultado.guardado && modoCuenta) void cargar();
      });
      return validado.data;
    });
  }, [cargar, modoCuenta]);
  const cargarEjemplo = useCallback(() => actualizar(crearDatosEjemplo(hoy)), [actualizar, hoy]);
  const requiereConfirmarReemplazo = Boolean(estado && !estado.datosEjemplo && (estado.deudas.length || estado.deudores.length || estado.historial.length));
  return <Contexto.Provider value={{ estado, listo, hoy, aviso, modoDemo, modoCuenta, requiereConfirmarReemplazo, actualizar, cargarEjemplo, recargar: cargar }}>{children}</Contexto.Provider>;
}
export function useCobranza(): ContextoCobranza { const valor = useContext(Contexto); if (!valor) throw new Error("useCobranza debe usarse dentro de ProveedorCobranza"); return valor; }

export function esModoDemo(valor: string | undefined): boolean { return valor === "true"; }
