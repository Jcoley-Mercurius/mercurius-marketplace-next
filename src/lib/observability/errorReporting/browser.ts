import {
  dedupeIntegration,
  globalHandlersIntegration,
  init,
  linkedErrorsIntegration,
  makeFetchTransport,
  type BrowserOptions,
} from "@sentry/browser";
import { BUILD_SCRIPTS_PATH, parseBuildScripts } from "./buildScripts";
import {
  allowlistEvent,
  browserFrameLocation,
  frameFiles,
  MAX_EXCEPTIONS,
  routeTemplate,
  staticScriptPath,
  type ErrorReportingConfig,
} from "./policy";
import { hardenedOptions } from "./sdkOptions";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): browser error reporting. Loaded by
// src/instrumentation-client.ts only when browserErrorReportingConfig() is non-null.
//
// Integrations are listed explicitly and the SDK defaults are off, so there is no breadcrumb,
// console, HTTP context, culture context, session, browser API wrapping, tracing, replay or
// feedback integration. Only uncaught errors and unhandled rejections are captured.
//
// A frame's script is reported only if its `/_next/static/` path on this origin is one of the
// files this build emitted: its SHA-256 digest must be in the build-scripts list, which is
// prerendered from the build output (buildScripts.ts). Nothing the page holds (script elements,
// resource timing entries, `//# sourceURL=` names) recognizes a file. Function names are never sent.

/** How long a report waits for the build-scripts list before treating it as empty. */
export const BUILD_SCRIPTS_TIMEOUT_MS = 3_000;
const NONE: ReadonlySet<string> = new Set();

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/**
 * This build's script digests, fetched once from the same origin without credentials. A failed,
 * redirected, non-OK or malformed response gives an empty set: nothing is recognized.
 */
export async function fetchBuildScripts(
  fetchImpl: Fetch = (input, init) => globalThis.fetch(input, init),
): Promise<ReadonlySet<string>> {
  try {
    const response = await fetchImpl(BUILD_SCRIPTS_PATH, { credentials: "omit", cache: "no-store", redirect: "error" });
    if (!response.ok) return NONE;
    return parseBuildScripts(await response.json());
  } catch {
    return NONE;
  }
}

/** SHA-256 of a path as lowercase hex, matching buildScriptManifest.ts; undefined without Web Crypto. */
async function pathDigest(path: string): Promise<string | undefined> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return undefined;
  const bytes = new Uint8Array(await subtle.digest("SHA-256", new TextEncoder().encode(path)));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The `/_next/static/` paths among `files` whose digest is in this build's list. */
export async function recognizedBuildScripts(
  files: readonly string[],
  origin: string | undefined,
  digests: ReadonlySet<string>,
): Promise<ReadonlySet<string>> {
  const found = new Set<string>();
  if (digests.size === 0) return found;
  const candidates = new Set(files.map((file) => staticScriptPath(file, origin)).filter((path) => path !== undefined));
  for (const path of candidates) {
    try {
      const digest = await pathDigest(path);
      if (digest !== undefined && digests.has(digest)) found.add(path);
    } catch {
      // A digest that cannot be computed recognizes nothing.
    }
  }
  return found;
}

function within<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      () => { clearTimeout(timer); resolve(fallback); },
    );
  });
}

export function startBrowserErrorReporting(
  config: ErrorReportingConfig,
  transport: BrowserOptions["transport"] = makeFetchTransport,
  loadBuildScripts: () => Promise<ReadonlySet<string>> = fetchBuildScripts,
) {
  // Requested once, when reporting starts, so a report rarely waits for it.
  const buildScripts = Promise.resolve().then(loadBuildScripts);
  return init({
    ...hardenedOptions(config),
    defaultIntegrations: false,
    integrations: [
      globalHandlersIntegration({ onerror: true, onunhandledrejection: true }),
      linkedErrorsIntegration({ limit: MAX_EXCEPTIONS }),
      dedupeIntegration(),
    ],
    transport,
    beforeSend: async (event) => {
      const origin = globalThis.location?.origin;
      const digests = await within(buildScripts, BUILD_SCRIPTS_TIMEOUT_MS, NONE);
      const page = { origin, buildScripts: await recognizedBuildScripts(frameFiles(event), origin, digests) };
      return allowlistEvent(event, {
        runtime: "browser",
        route: routeTemplate(globalThis.location?.pathname),
        userAgent: globalThis.navigator?.userAgent,
        locate: (file) => browserFrameLocation(file, page),
      });
    },
  });
}
