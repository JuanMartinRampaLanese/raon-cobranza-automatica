import type { Config } from "@netlify/functions";

export default async function cobranzaDiaria() {
  const url = process.env.URL?.replace(/\/$/, "");
  const secreto = process.env.CRON_SECRET;
  if (!url || !secreto) {
    throw new Error("Faltan URL o CRON_SECRET en Netlify");
  }
  const respuesta = await fetch(`${url}/api/cron/cobranza`, {
    method: "GET",
    headers: { Authorization: `Bearer ${secreto}` },
  });
  if (!respuesta.ok) {
    throw new Error(`La corrida respondió ${respuesta.status}`);
  }
}

export const config: Config = {
  schedule: "0 12 * * 1-5",
};
