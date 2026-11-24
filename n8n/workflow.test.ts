import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

interface NodoWorkflow {
  name: string;
  parameters: {
    emailType?: string;
    options?: { appendAttribution?: boolean };
    columns?: { value?: Record<string, string> };
  };
}

describe("workflow n8n", () => {
  it("envía texto plano sin atribución y actualiza con los datos de Calcular avisos", async () => {
    const workflow = JSON.parse(await readFile("n8n/workflow.json", "utf8")) as {
      nodes: NodoWorkflow[];
    };
    const gmail = workflow.nodes.find((nodo) => nodo.name === "Enviar aviso");
    const actualizar = workflow.nodes.find((nodo) => nodo.name === "Actualizar etapa");

    expect(gmail?.parameters.emailType).toBe("text");
    expect(gmail?.parameters.options?.appendAttribution).toBe(false);
    expect(actualizar?.parameters.columns?.value).toEqual({
      id: "={{ $('Calcular avisos').item.json.id }}",
      ultimo_aviso: "={{ $('Calcular avisos').item.json.etapa }}",
      fecha_ultimo_aviso: "={{ $('Calcular avisos').item.json.fecha }}",
    });
  });
});
