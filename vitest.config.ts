import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts", "**/*.test.tsx"],
    coverage: { reporter: ["text", "html"] },
  },
  resolve: { alias: { "@": new URL(".", import.meta.url).pathname } },
});
