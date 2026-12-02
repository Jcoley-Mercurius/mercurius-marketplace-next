import "server-only";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { BUILD_SCRIPTS_VERSION, NEXT_STATIC_SCRIPT, type BuildScriptsDocument } from "./buildScripts";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): the build's own client scripts, read from the build
// output directory (see buildScripts.ts). Used only by the prerendered build-scripts route.

/** The SHA-256 digest, as lowercase hex, of a public script path. The browser computes the same. */
export function scriptPathDigest(path: string): string {
  return createHash("sha256").update(path, "utf8").digest("hex");
}

/**
 * The public path (`/_next/static/...js`) of every JavaScript file under a build's `static`
 * directory, sorted. Any error reading the directory returns no paths at all.
 */
export function buildScriptPaths(staticDirectory: string): string[] {
  const paths: string[] = [];
  const walk = (directory: string, prefix: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const relative = `${prefix}${entry.name}`;
      if (entry.isDirectory()) walk(join(directory, entry.name), `${relative}/`);
      else if (entry.isFile() && entry.name.endsWith(".js")) {
        // Listed only when the name is its own URL path: no `%`, nothing a URL would re-encode.
        const path = `/_next/static/${relative}`;
        if (NEXT_STATIC_SCRIPT.test(path) && !path.includes("%") && new URL(path, "https://build.invalid").pathname === path) paths.push(path);
      }
    }
  };
  try {
    walk(staticDirectory, "");
  } catch {
    return [];
  }
  return paths.sort();
}

/** The build-scripts document for a build's `static` directory. */
export function buildScriptsDocument(staticDirectory: string): BuildScriptsDocument {
  return { version: BUILD_SCRIPTS_VERSION, sha256: buildScriptPaths(staticDirectory).map(scriptPathDigest).sort() };
}
