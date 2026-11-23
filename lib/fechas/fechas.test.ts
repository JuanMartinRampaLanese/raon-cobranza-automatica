import { describe, expect, it } from "vitest";

import { diaSemana, diferenciaDias, esDiaHabil, feriadosUruguay, hoyEnMontevideo } from "@/lib/fechas";

describe("fechas", () => {
  it("calcula hoy en Montevideo incluso al cambiar el día UTC", () => {
    expect(hoyEnMontevideo(new Date("2026-11-21T01:30:00Z"))).toBe("2026-11-20");
  });

  it("calcula días de calendario y lunes como 1", () => {
    expect(diferenciaDias("2026-11-20", "2026-11-13")).toBe(7);
    expect(diaSemana("2026-11-23")).toBe(1);
    expect(diaSemana("2026-11-22")).toBe(7);
  });

  it("reconoce fines de semana y feriados fijos", () => {
    const feriados = feriadosUruguay(2026);
    expect(esDiaHabil("2026-11-21", [1, 2, 3, 4, 5], feriados)).toBe(false);
    expect(esDiaHabil("2026-12-25", [1, 2, 3, 4, 5], feriados)).toBe(false);
    expect(esDiaHabil("2026-11-20", [1, 2, 3, 4, 5], feriados)).toBe(true);
  });
});
