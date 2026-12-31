import { defineConfig } from "vitest/config";

// One story in one browser: the steps build on each other, so stop at the first failure.
export default defineConfig({
  test: { include: ["tests/e2e/**/*.test.ts"], testTimeout: 30_000, hookTimeout: 30_000, bail: 1 },
});
