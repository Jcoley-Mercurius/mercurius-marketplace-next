import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // TRACE-162 (Phase 7 O1): API routes log only through the allowlisted operational logger.
  // tests/unit/api-logging-guard.test.ts also covers the helpers the routes import.
  {
    files: ["src/app/api/**/*.ts"],
    ignores: ["src/app/api/**/*.test.ts"],
    rules: { "no-console": "error" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    ".phase5-local/**",
    "next-env.d.ts",
    ".claude/**",
    ".agents/**",
    ".codex/**",
    "supabase/functions/**",
    "supabase/recovered/**", // Immutable Phase 2 evidence, hash-verified by contract tests.
    "supabase/runtime-tests/**", // Checked separately by Deno.
    "supabase/.temp/**",
    "supabase/.audit/**",
    "supabase/.branches/**",
  ]),
]);

export default eslintConfig;
