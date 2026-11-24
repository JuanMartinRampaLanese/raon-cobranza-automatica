import { describe, expect, it } from "vitest";

import { CLAVE_ALMACEN, crearAlmacenLocal, estadoCobranzaSchema, limitarHistorial } from "@/lib/almacen";
import { crearDatosEjemplo } from "@/lib/datos-ejemplo";

class StorageFalso {
  datos = new Map<string, string>();
  falla = false;
  getItem(clave: string) { if (this.falla) throw new Error("bloqueado"); return this.datos.get(clave) ?? null; }
  setItem(clave: string, valor: string) { if (this.falla) throw new Error("bloqueado"); this.datos.set(clave, valor); }
  removeItem(clave: string) { this.datos.delete(clave); }
}

describe("almacén local", () => {
  it("valida al leer y descarta datos corruptos", () => {
    const storage = new StorageFalso();
    storage.datos.set(CLAVE_ALMACEN, JSON.stringify({ version: 1, deudas: "mal" }));
    const resultado = crearAlmacenLocal(storage).leer();
    expect(resultado.estado).toBeNull();
    expect(resultado.aviso).toContain("no eran válidos");
  });

  it("continúa en memoria cuando localStorage falla", () => {
    const storage = new StorageFalso();
    storage.falla = true;
    const almacen = crearAlmacenLocal(storage);
    const estado = crearDatosEjemplo("2026-11-24");
    expect(almacen.guardar(estado).guardado).toBe(false);
    expect(almacen.leer().estado).toEqual(estado);
  });

  it("migra datos v1 anteriores agregando la plantilla de estado de cuenta", () => {
    const storage = new StorageFalso();
    const anterior = { ...crearDatosEjemplo("2026-11-24") } as Record<string, unknown>;
    delete anterior.plantillaEstadoCuenta;
    storage.datos.set(CLAVE_ALMACEN, JSON.stringify(anterior));
    const leido = crearAlmacenLocal(storage).leer().estado;
    expect(leido?.plantillaEstadoCuenta.asunto).toContain("Estado de cuenta");
  });

  it("recorta el historial a 3000 y conserva un estado válido", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    estado.historial = Array.from({ length: 3005 }, (_, indice) => ({ ...estado.historial[0], id: `h-${indice}` }));
    const limitado = limitarHistorial(estado);
    expect(limitado.historial).toHaveLength(3000);
    expect(estadoCobranzaSchema.safeParse(limitado).success).toBe(true);
  });
});
