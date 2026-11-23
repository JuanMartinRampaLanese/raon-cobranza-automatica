import { mkdir, writeFile } from "node:fs/promises";

import { build } from "esbuild";

const configEjemplo = {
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
  // El workflow de cinco nodos actualiza una fila por mensaje.
  agruparPorDeudor: false,
};

await mkdir("n8n", { recursive: true });
const resultado = await build({
  entryPoints: ["n8n/adaptador.ts"],
  bundle: true,
  write: false,
  platform: "node",
  target: "node20",
  format: "iife",
  globalName: "CobranzaRaon",
  minify: false,
});

const encabezado = `// Generado por npm run build:n8n. Editá solamente CONFIG.\nconst CONFIG = ${JSON.stringify(configEjemplo, null, 2)};\n\n`;
const pie = `\nconst fecha = $now.setZone("America/Montevideo").toFormat("yyyy-MM-dd");\nconst filas = items.map((item) => item.json);\nreturn CobranzaRaon.ejecutarN8n(filas, fecha, CONFIG);\n`;
await writeFile("n8n/codigo-nodo.js", encabezado + resultado.outputFiles[0].text + pie, "utf8");
console.log("Generado n8n/codigo-nodo.js");
