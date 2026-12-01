export function resolverRedireccionSegura(
  siguiente: string | undefined,
  urlSolicitud: string,
): URL {
  const solicitud = new URL(urlSolicitud);
  const fallback = new URL("/panel", solicitud);
  if (!siguiente) return fallback;

  try {
    const destino = new URL(siguiente, solicitud);
    return destino.origin === solicitud.origin ? destino : fallback;
  } catch {
    return fallback;
  }
}
