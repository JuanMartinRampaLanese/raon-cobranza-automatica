import { readFile } from "node:fs/promises";

import { beforeAll, describe, expect, it } from "vitest";

const ruta = "supabase/migrations/202611280002_correcciones_fase3.sql";
let sql = "";

beforeAll(async () => {
  sql = (await readFile(ruta, "utf8")).replace(/\s+/g, " ").toLowerCase();
});

describe("migración de correcciones de Fase 3", () => {
  it("aísla la idempotencia por organización y permite repetir estados de cuenta", () => {
    expect(sql).toContain(
      "drop index if exists public.envios_deuda_etapa_canal_unico;",
    );
    expect(sql).toContain(
      "on public.envios(organizacion_id, deuda_id, etapa, canal) where estado <> 'error' and etapa <> 'estado_cuenta';",
    );
  });

  it("deja las cinco tablas sensibles en solo lectura para authenticated", () => {
    for (const tabla of [
      "miembros",
      "envios",
      "enlaces_deudor",
      "eventos",
      "claves_api",
    ]) {
      expect(sql).toContain(
        `revoke insert, update, delete on table public.${tabla} from authenticated;`,
      );
      for (const operacion of ["insert", "update", "delete"]) {
        expect(sql).toContain(
          `drop policy if exists ${tabla}_${operacion} on public.${tabla};`,
        );
      }
    }
  });

  it("revoca explícitamente la función de alta al rol anónimo", () => {
    expect(sql).toContain(
      "revoke execute on function public.asegurar_organizacion(text, jsonb) from anon;",
    );
  });
});
