// TRACE-162 (Phase 7 O3a, DEC-2026-074): which `/_next/static/` scripts are this build's own.
//
// A browser stack frame's file is reported only when it is one of the JavaScript files this
// deployment's build emitted. That list comes from the build output itself, not from the page:
// `src/app/api/error-reporting/build-scripts/route.ts` is prerendered once during `next build`,
// after the client bundles are written, and lists the SHA-256 digest of the public path of every
// `.js` file under `.next/static/`. A script element, a resource timing entry or a `//# sourceURL=`
// comment can name any path; only a path whose digest is in that list is recognized.
//
// Digests rather than paths, so the endpoint does not publish an index of every client chunk
// (admin and vendor screens included); a frame's path is checked by hashing it.
//
// Fails closed: a missing, failed, slow or malformed list recognizes nothing, and every browser
// frame file is then sent as "<unrecognized>".
//
// This module is pure: no environment read, no I/O.

export const BUILD_SCRIPTS_PATH = "/api/error-reporting/build-scripts";
export const BUILD_SCRIPTS_VERSION = 1;

/** A public path under `/_next/static/` ending in `.js`, with no query, fragment or whitespace. */
export const NEXT_STATIC_SCRIPT = /^\/_next\/static\/[^\s?#]+\.js$/;

const SHA256_HEX = /^[0-9a-f]{64}$/;
const MAX_DIGESTS = 20_000;

export type BuildScriptsDocument = Readonly<{ version: typeof BUILD_SCRIPTS_VERSION; sha256: readonly string[] }>;

/** The digests in a build-scripts document, or an empty set for anything malformed. */
export function parseBuildScripts(document: unknown): ReadonlySet<string> {
  const empty: ReadonlySet<string> = new Set();
  if (!document || typeof document !== "object") return empty;
  const { version, sha256 } = document as { version?: unknown; sha256?: unknown };
  if (version !== BUILD_SCRIPTS_VERSION || !Array.isArray(sha256) || sha256.length > MAX_DIGESTS) return empty;
  if (!sha256.every((digest) => typeof digest === "string" && SHA256_HEX.test(digest))) return empty;
  return new Set(sha256 as string[]);
}
