import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

// Tests that need the isolated local database. They are not part of `npm run test:unit`;
// scripts/contact-route-integration.mjs runs them against a disposable synthetic stack.
export default defineConfig({
  resolve: { alias: { "@": path("./src"), "server-only": path("./tests/stubs/server-only.ts") } },
  test: { include: ["tests/integration/**/*.db.test.ts"], maxWorkers: 1, testTimeout: 60_000, hookTimeout: 60_000 },
});
