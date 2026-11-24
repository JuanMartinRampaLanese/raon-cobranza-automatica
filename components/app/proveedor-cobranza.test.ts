import { describe, expect, it } from "vitest";

import { esModoDemo } from "@/components/app/proveedor-cobranza";

describe("modo demo", () => {
  it("solo se activa con el valor público true exacto", () => {
    expect(esModoDemo("true")).toBe(true);
    expect(esModoDemo(undefined)).toBe(false);
    expect(esModoDemo("false")).toBe(false);
    expect(esModoDemo("TRUE")).toBe(false);
  });
});
