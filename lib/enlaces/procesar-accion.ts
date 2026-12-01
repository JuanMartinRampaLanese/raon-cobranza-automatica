export interface OperacionesAccionPortal {
  aplicarCambio(): Promise<boolean>;
  registrarEvento(): Promise<void>;
  notificar(): Promise<void>;
}

export async function procesarAccionConEfectos(
  operaciones: OperacionesAccionPortal,
): Promise<boolean> {
  const cambio = await operaciones.aplicarCambio();
  if (!cambio) return false;
  await operaciones.registrarEvento();
  await operaciones.notificar();
  return true;
}
