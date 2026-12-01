import { describe, expect, it } from "vitest";

import { cronAutorizado } from "@/lib/cron/autorizacion";

describe("autorización del cron", () => {
  it("acepta únicamente el Bearer exacto", () => {
    expect(cronAutorizado("Bearer secreto", "secreto")).toBe(true);
    expect(cronAutorizado(null, "secreto")).toBe(false);
    expect(cronAutorizado("secreto", "secreto")).toBe(false);
    expect(cronAutorizado("Bearer otro", "secreto")).toBe(false);
    expect(cronAutorizado("Bearer secreto-largo", "secreto")).toBe(false);
    expect(cronAutorizado("Bearer secreto", undefined)).toBe(false);
  });
});
