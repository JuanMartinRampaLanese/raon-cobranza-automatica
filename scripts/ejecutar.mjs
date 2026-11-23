import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

import { build } from "esbuild";

const entrada = process.argv[2];
if (!entrada) throw new Error("Falta el archivo TypeScript a ejecutar");

await mkdir(".tmp", { recursive: true });
const temporal = `.tmp/ejecutar-${randomUUID()}.mjs`;

try {
  const resultado = await build({
    entryPoints: [entrada.replaceAll("\\", "/")],
    absWorkingDir: process.cwd(),
    bundle: true,
    write: false,
    platform: "node",
    target: "node22",
    format: "esm",
    packages: "external",
  });
  await writeFile(temporal, resultado.outputFiles[0].contents);
  await import(`${pathToFileURL(temporal).href}?v=${Date.now()}`);
} finally {
  await unlink(temporal).catch(() => undefined);
}
