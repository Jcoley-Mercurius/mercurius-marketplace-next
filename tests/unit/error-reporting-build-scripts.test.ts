import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getClient } from "@sentry/browser";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { captureTransport, parseEnvelope, tokenLike, type CapturedRequest } from "../fixtures/sentry-envelope";
import { GET, dynamic } from "@/app/api/error-reporting/build-scripts/route";
import {
  fetchBuildScripts,
  recognizedBuildScripts,
  startBrowserErrorReporting,
} from "@/lib/observability/errorReporting/browser";
import { buildScriptPaths, buildScriptsDocument, scriptPathDigest } from "@/lib/observability/errorReporting/buildScriptManifest";
import { BUILD_SCRIPTS_PATH, parseBuildScripts } from "@/lib/observability/errorReporting/buildScripts";
import { UNRECOGNIZED_LOCATION } from "@/lib/observability/errorReporting/policy";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): the build-scripts list that browser stack frames are
// recognized against (F-2 repair). The list is made from the build output directory; the browser
// fetches it once and treats anything but a valid list as empty, so it fails closed.

const ORIGIN = "https://mercuriusmarketplace.com";
const TOKENS = tokenLike("PLANTED");
let build: string;

beforeAll(() => {
  build = mkdtempSync(join(tmpdir(), "o3a-build-scripts-"));
  const write = (path: string) => {
    mkdirSync(join(build, path, ".."), { recursive: true });
    writeFileSync(join(build, path), "");
  };
  for (const path of [
    ".next/static/chunks/0cz1d0mv5g_q7.js",
    ".next/static/chunks/turbopack-2u1d16houkiyo.js",
    ".next/static/chunks/app/nested/page-1a2b.js",
    ".next/static/BUILDID/_buildManifest.js",
    ".next/static/chunks/01acdybec6m_j.css",
    ".next/static/chunks/0cz1d0mv5g_q7.js.map",
    ".next/static/media/font.woff2",
    ".next/static/chunks/has space.js",
    ".next/static/chunks/has#hash.js",
    ".next/static/chunks/has%25percent.js",
  ]) write(path);
});
afterAll(() => {
  rmSync(build, { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("build-scripts list: made from the build output", () => {
  it("lists the public path of every .js file under .next/static, and nothing else", () => {
    expect(buildScriptPaths(join(build, ".next/static"))).toEqual([
      "/_next/static/BUILDID/_buildManifest.js",
      "/_next/static/chunks/0cz1d0mv5g_q7.js",
      "/_next/static/chunks/app/nested/page-1a2b.js",
      "/_next/static/chunks/turbopack-2u1d16houkiyo.js",
    ]);
  });

  it("lists nothing when the directory cannot be read", () => {
    expect(buildScriptPaths(join(build, "missing"))).toEqual([]);
    expect(buildScriptsDocument(join(build, "missing"))).toEqual({ version: 1, sha256: [] });
  });

  it("publishes digests, not paths", () => {
    const document = buildScriptsDocument(join(build, ".next/static"));
    expect(document.sha256).toHaveLength(4);
    expect(JSON.stringify(document)).not.toContain("chunks");
    expect(document.sha256).toContain(scriptPathDigest("/_next/static/chunks/0cz1d0mv5g_q7.js"));
    expect(scriptPathDigest("/_next/static/chunks/a.js")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("is a static route that lists the build's scripts only in a production build", async () => {
    expect(dynamic).toBe("force-static");
    const empty = await GET().json();
    expect(empty).toEqual({ version: 1, sha256: [] });

    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(process, "cwd").mockReturnValue(build);
    const response = GET();
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual(buildScriptsDocument(join(build, ".next/static")));
    vi.mocked(process.cwd).mockReturnValue(join(build, "elsewhere"));
    expect(await GET().json()).toEqual({ version: 1, sha256: [] });
    vi.unstubAllEnvs();
    vi.mocked(process.cwd).mockRestore();
  });
});

describe("build-scripts list: read by the browser, failing closed", () => {
  const digest = scriptPathDigest("/_next/static/chunks/app-1a2b.js");

  it("accepts only a complete, well-formed list", () => {
    expect(parseBuildScripts({ version: 1, sha256: [digest] })).toEqual(new Set([digest]));
    for (const document of [
      null, "text", [], {}, { version: 2, sha256: [digest] }, { version: 1 }, { version: 1, sha256: digest },
      { version: 1, sha256: [digest, "/_next/static/chunks/app-1a2b.js"] }, // one bad entry empties it
      { version: 1, sha256: [digest.toUpperCase()] },
      { version: 1, sha256: Array(20_001).fill(digest) },
    ]) {
      expect(parseBuildScripts(document)).toEqual(new Set());
    }
  });

  it("fetches the list once from this origin, without credentials or redirects", async () => {
    const calls: Array<[string, RequestInit]> = [];
    const ok = async (input: string, init: RequestInit) => {
      calls.push([input, init]);
      return Response.json({ version: 1, sha256: [digest] });
    };
    expect(await fetchBuildScripts(ok)).toEqual(new Set([digest]));
    expect(calls).toEqual([[BUILD_SCRIPTS_PATH, { credentials: "omit", cache: "no-store", redirect: "error" }]]);
  });

  it("treats a failed, non-OK or malformed response as an empty list", async () => {
    const responses = [
      async () => { throw new TypeError("Failed to fetch"); },
      async () => new Response("not found", { status: 404 }),
      async () => Response.json({ version: 1, sha256: [digest] }, { status: 500 }),
      async () => new Response("{not json", { status: 200 }),
      async () => Response.json({ version: 1, sha256: ["x"] }),
    ];
    for (const respond of responses) expect(await fetchBuildScripts(respond)).toEqual(new Set());
  });

  it("recognizes a frame file only when its path's digest is in the list", async () => {
    const files = [
      `${ORIGIN}/_next/static/chunks/app-1a2b.js?dpl=1`,
      `${ORIGIN}/_next/static/chunks/${TOKENS[0]}.js`,
      `https://cdn.example.com/_next/static/chunks/app-1a2b.js`,
      `${ORIGIN}/_next/static/chunks/app-1a2b.js.map`,
    ];
    expect(await recognizedBuildScripts(files, ORIGIN, new Set([digest]))).toEqual(new Set(["/_next/static/chunks/app-1a2b.js"]));
    expect(await recognizedBuildScripts(files, ORIGIN, new Set())).toEqual(new Set());
    expect(await recognizedBuildScripts(files, undefined, new Set([digest]))).toEqual(new Set());
  });

  it("recognizes nothing without Web Crypto", async () => {
    vi.stubGlobal("crypto", {});
    try {
      expect(await recognizedBuildScripts([`${ORIGIN}/_next/static/chunks/app-1a2b.js`], ORIGIN, new Set([digest]))).toEqual(new Set());
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("browser client without a build-scripts list", () => {
  const sink: CapturedRequest[] = [];
  const BUILD_CHUNK = `${ORIGIN}/_next/static/chunks/app-1a2b.js`;

  async function framesOf(loadBuildScripts: () => Promise<ReadonlySet<string>>) {
    sink.length = 0;
    startBrowserErrorReporting(
      { dsn: "https://0123456789abcdef0123456789abcdef@o1.ingest.us.sentry.io/2", environment: "production", release: undefined },
      captureTransport(sink),
      loadBuildScripts,
    );
    const error = new Error("frames");
    error.stack = ["Error: frames", `    at a (${BUILD_CHUNK}:1:1)`, `    at b (${ORIGIN}/_next/static/chunks/${TOKENS[1]}.js:2:2)`].join("\n");
    (globalThis.onerror as OnErrorEventHandlerNonNull)("Uncaught", BUILD_CHUNK, 1, 1, error);
    await getClient()!.flush(6_000);
    expect(sink).toHaveLength(1);
    expect(sink[0].body).not.toContain("PLANTED");
    const event = parseEnvelope(sink[0].body).items[0].payload as { exception: { values: Array<{ stacktrace: { frames: unknown[] } }> } };
    return event.exception.values[0].stacktrace.frames;
  }

  beforeAll(() => {
    vi.stubGlobal("location", { pathname: "/faq", origin: ORIGIN, href: `${ORIGIN}/faq` });
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (X11; Linux x86_64) Chrome/151.0.0.0 Safari/537.36" });
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
  });

  it("recognizes the build's script when the list is available", async () => {
    const frames = await framesOf(async () => new Set([scriptPathDigest("/_next/static/chunks/app-1a2b.js")]));
    expect(frames).toEqual([{ filename: UNRECOGNIZED_LOCATION, lineno: 2 }, { filename: "/_next/static/chunks/app-1a2b.js", lineno: 1 }]);
  });

  it("recognizes nothing when loading the list fails", async () => {
    const frames = await framesOf(() => Promise.reject(new Error("offline")));
    expect(frames).toEqual([{ filename: UNRECOGNIZED_LOCATION, lineno: 2 }, { filename: UNRECOGNIZED_LOCATION, lineno: 1 }]);
  });

  it("recognizes nothing when the list does not arrive within the wait", async () => {
    const frames = await framesOf(() => new Promise(() => {}));
    expect(frames).toEqual([{ filename: UNRECOGNIZED_LOCATION, lineno: 2 }, { filename: UNRECOGNIZED_LOCATION, lineno: 1 }]);
  }, 15_000);
});
