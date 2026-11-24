const FECHA_ISO = /^\d{4}-\d{2}-\d{2}$/;

export function esFechaISO(fecha: string): boolean {
  if (!FECHA_ISO.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const valor = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    valor.getUTCFullYear() === anio &&
    valor.getUTCMonth() === mes - 1 &&
    valor.getUTCDate() === dia
  );
}

export function hoyEnMontevideo(instante = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Montevideo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instante);
  const tomar = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((parte) => parte.type === tipo)?.value;
  return `${tomar("year")}-${tomar("month")}-${tomar("day")}`;
}

export function sumarDias(fecha: string, dias: number): string {
  validarFecha(fecha);
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

export function diaSemana(fecha: string): number {
  validarFecha(fecha);
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const domingoCero = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
  return domingoCero === 0 ? 7 : domingoCero;
}

export function esDiaHabil(fecha: string, diasHabiles: number[], feriados: string[]): boolean {
  return diasHabiles.includes(diaSemana(fecha)) && !feriados.includes(fecha);
}

export function diferenciaDias(fecha: string, referencia: string): number {
  validarFecha(fecha);
  validarFecha(referencia);
  return (aMilisegundos(fecha) - aMilisegundos(referencia)) / 86_400_000;
}

export function feriadosUruguay(anio: number): string[] {
  return [anio, anio + 1].flatMap((valor) =>
    ["01-01", "05-01", "07-18", "08-25", "12-25"].map(
      (mesDia) => `${valor}-${mesDia}`,
    ),
  );
}

function aMilisegundos(fecha: string): number {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return Date.UTC(anio, mes - 1, dia);
}

function validarFecha(fecha: string): void {
  if (!esFechaISO(fecha)) throw new Error(`Fecha inválida: ${fecha}`);
}
