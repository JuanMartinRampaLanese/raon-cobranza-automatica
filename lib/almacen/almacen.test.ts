import { describe, expect, it } from "vitest";

import { CLAVE_ALMACEN, configCobranzaSchema, crearAlmacenLocal, crearEstadoVacio, estadoCobranzaSchema, limitarHistorial } from "@/lib/almacen";
import { crearDatosEjemplo } from "@/lib/datos-ejemplo";

class StorageFalso {
  datos = new Map<string, string>();
  falla = false;
  getItem(clave: string) { if (this.falla) throw new Error("bloqueado"); return this.datos.get(clave) ?? null; }
  setItem(clave: string, valor: string) { if (this.falla) throw new Error("bloqueado"); this.datos.set(clave, valor); }
  removeItem(clave: string) { this.datos.delete(clave); }
}

describe("almacén local", () => {
  it("valida al leer y descarta datos corruptos", async () => {
    const storage = new StorageFalso();
    storage.datos.set(CLAVE_ALMACEN, JSON.stringify({ version: 1, deudas: "mal" }));
    const resultado = await crearAlmacenLocal(storage).leer();
    expect(resultado.estado).toBeNull();
    expect(resultado.aviso).toContain("no eran válidos");
  });

  it("continúa en memoria cuando localStorage falla", async () => {
    const storage = new StorageFalso();
    storage.falla = true;
    const almacen = crearAlmacenLocal(storage);
    const estado = crearDatosEjemplo("2026-11-24");
    expect((await almacen.guardar(estado)).guardado).toBe(false);
    expect((await almacen.leer()).estado).toEqual(estado);
  });

  it("migra datos v1 anteriores agregando plantilla y marca de datos propios", async () => {
    const storage = new StorageFalso();
    const anterior = { ...crearDatosEjemplo("2026-11-24") } as Record<string, unknown>;
    delete anterior.plantillaEstadoCuenta;
    delete anterior.datosEjemplo;
    storage.datos.set(CLAVE_ALMACEN, JSON.stringify(anterior));
    const leido = (await crearAlmacenLocal(storage).leer()).estado;
    expect(leido?.plantillaEstadoCuenta.asunto).toContain("Estado de cuenta");
    expect(leido?.datosEjemplo).toBe(false);
  });

  it("recorta el historial a 3000 y conserva un estado válido", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    estado.historial = Array.from({ length: 3005 }, (_, indice) => ({ ...estado.historial[0], id: `h-${indice}` }));
    const limitado = limitarHistorial(estado);
    expect(limitado.historial).toHaveLength(3000);
    expect(estadoCobranzaSchema.safeParse(limitado).success).toBe(true);
  });

  it("crea un estado vacío válido fuera del modo demo", () => {
    const estado = crearEstadoVacio("2026-11-24");
    expect(estado.deudas).toEqual([]);
    expect(estado.datosEjemplo).toBe(false);
    expect(estadoCobranzaSchema.safeParse(estado).success).toBe(true);
  });

  it("rechaza fechas y secuencias de configuración inválidas", () => {
    const estado = crearDatosEjemplo("2026-11-24");
    expect(configCobranzaSchema.safeParse({ ...estado.config, feriados: ["2026-02-31"] }).success).toBe(false);
    expect(configCobranzaSchema.safeParse({ ...estado.config, etapas: estado.config.etapas.map((etapa) => ({ ...etapa, desde: 1 })) }).success).toBe(false);
    expect(configCobranzaSchema.safeParse({ ...estado.config, emailDuenio: "sin-arroba" }).success).toBe(false);
    expect(configCobranzaSchema.safeParse({ ...estado.config, diasHabiles: [] }).success).toBe(false);
  });
});
