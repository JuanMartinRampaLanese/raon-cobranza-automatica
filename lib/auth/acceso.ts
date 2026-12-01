export const MENSAJE_SIN_ACCESO =
  "Este email no tiene acceso. Escribinos para activarlo.";

export function crearOpcionesOtp(emailRedirectTo: string) {
  return {
    emailRedirectTo,
    shouldCreateUser: false,
  } as const;
}

export function mensajeErrorAcceso(error: { code?: string }): string {
  if (
    error.code === "user_not_found" ||
    error.code === "signup_disabled" ||
    error.code === "otp_disabled"
  ) {
    return MENSAJE_SIN_ACCESO;
  }
  return "No pudimos mandar el enlace. Revisá el email e intentá de nuevo.";
}
