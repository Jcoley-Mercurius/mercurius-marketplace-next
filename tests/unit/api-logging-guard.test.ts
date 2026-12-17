// TRACE-162 (Phase 7 O1): repository guard. No API route, and no source module an API route
// reaches through its imports, may write to the console directly: server logs go through the
// allowlisted operational logger (`mercurius.oplog.v1`/`v2`), the only module allowed to call
// `console.*`. ESLint's `no-console` covers `src/app/api` itself; this test also follows the
// imports, so a helper cannot reintroduce raw logging under a route.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const SRC = join(ROOT, "src");
const API = join(SRC, "app/api");
const LOGGER = join(SRC, "lib/observability/operationalLog.ts");
const CONSOLE = /\bconsole\s*\.\s*(log|info|warn|error|debug|trace|dir|table)\b|\bconsole\s*\[/;

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return walk(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

function resolveImport(from: string, specifier: string): string | null {
  let base: string;
  if (specifier.startsWith("@/")) base = join(SRC, specifier.slice(2));
  else if (specifier.startsWith(".")) base = resolve(dirname(from), specifier);
  else return null; // a package, not repository source
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function importsOf(file: string): string[] {
  const source = readFileSync(file, "utf8");
  const specifiers = [
    ...source.matchAll(/\bfrom\s+["']([^"']+)["']/g),
    ...source.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g),
    ...source.matchAll(/^\s*import\s+["']([^"']+)["']/gm),
  ].map((match) => match[1]);
  return specifiers.map((specifier) => resolveImport(file, specifier)).filter((path): path is string => path !== null);
}

/** Every repository source file an API route reaches, routes included. */
function apiReachableFiles(): string[] {
  const seen = new Set<string>();
  const queue = walk(API);
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    queue.push(...importsOf(file));
  }
  return [...seen].sort();
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

describe("API logging guard (TRACE-162)", () => {
  const files = apiReachableFiles();

  it("follows every API route and the helpers it imports", () => {
    const names = files.map((file) => relative(ROOT, file));
    // 20 since O3a added /api/health and /api/error-reporting/build-scripts (TRACE-162,
    // DEC-2026-074), which log nothing. 22 with /api/admin/homeowner-emails (TRACE-179)
    // and /api/cron/homeowner-emails (TRACE-180), which log through the allowlisted logger only.
    expect(names.filter((name) => name.startsWith("src/app/api/") && name.endsWith("route.ts")).length).toBe(22);
    // The two helpers MR-4 named, and the logger itself, are reached.
    expect(names).toEqual(expect.arrayContaining([
      "src/lib/earlyAccess.ts",
      "src/lib/draftEmailNotices.ts",
      "src/lib/observability/operationalLog.ts",
    ]));
  });

  it("no API route or helper it reaches writes to the console except the operational logger", () => {
    const offenders = files
      .filter((file) => file !== LOGGER)
      .flatMap((file) =>
        stripComments(readFileSync(file, "utf8"))
          .split("\n")
          .map((line, index) => ({ line, index }))
          .filter(({ line }) => CONSOLE.test(line))
          .map(({ index }) => `${relative(ROOT, file)}:${index + 1}`),
      );
    expect(offenders).toEqual([]);
  });

  it("detects a direct console call (self-check of the pattern)", () => {
    for (const sample of ['console.error("x", error);', "console . warn(x)", "console['log'](x)", "  console.info(line)"]) {
      expect(CONSOLE.test(stripComments(sample))).toBe(true);
    }
    for (const sample of ["// console.error(x)", "/* console.warn(x) */", "logOperationalEvent({})"]) {
      expect(CONSOLE.test(stripComments(sample))).toBe(false);
    }
  });
});
