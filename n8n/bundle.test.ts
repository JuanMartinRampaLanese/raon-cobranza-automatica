import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";

import Papa from "papaparse";
import { describe, expect, it } from "vitest";

import type { ConfigCobranza } from "@/lib/dominio";
import { ejecutarN8n, type SalidaN8n } from "@/n8n/adaptador";

describe("código generado para n8n", () => {
  it("ejecuta las filas de prueba con el mismo resultado que el adaptador", async () => {
    const csv = await readFile("test-data/deudores.csv", "utf8");
    const filas = Papa.parse<Record<string, unknown>>(csv, {
      header: true,
      skipEmptyLines: "greedy",
    }).data;
    const codigo = await readFile("n8n/codigo-nodo.js", "utf8");
    const items = filas.map((json) => ({ json }));
    const resultado = runInNewContext(`(() => {${codigo}})()`, {
      items,
      $now: {
        setZone: () => ({ toFormat: () => "2026-11-20" }),
      },
    }) as SalidaN8n[];
    const esperado = ejecutarN8n(filas, "2026-11-20", configN8n());
    expect(JSON.parse(JSON.stringify(resultado))).toEqual(esperado);
  });
});

function configN8n(): ConfigCobranza {
  return {
    negocio: "Mi negocio",
    datosPago: "BROU, cuenta 000000000-00000, a nombre de Mi negocio",
    emailDuenio: "duenio@example.com",
    etapas: [
      { id: "previo", desde: -3 },
      { id: "vencido", desde: 1 },
      { id: "aviso2", desde: 7 },
      { id: "aviso3", desde: 15 },
    ],
    diasAlertaHumano: 30,
    diasHabiles: [1, 2, 3, 4, 5],
    feriados: [
      "2026-01-01",
      "2026-05-01",
      "2026-07-18",
      "2026-08-25",
      "2026-12-25",
      "2027-01-01",
      "2027-05-01",
      "2027-07-18",
      "2027-08-25",
      "2027-12-25",
    ],
    canales: { email: true, whatsapp: false },
    agruparPorDeudor: false,
  };
}
