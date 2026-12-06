import { defineConfig } from "vitest/config";

// The tests are written for UTC. Set it before any worker starts: workers read
// TZ once at startup, so changing it later (or via `test.env`) is too late.
process.env.TZ = "UTC";

export default defineConfig({
  test: {
    environment: "happy-dom",
    include: ["test/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text", "json-summary"],
      thresholds: { lines: 95, branches: 95, functions: 95, statements: 95 },
    },
  },
});
