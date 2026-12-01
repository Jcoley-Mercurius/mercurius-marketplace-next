import { join } from "node:path";
import { buildScriptsDocument } from "@/lib/observability/errorReporting/buildScriptManifest";
import { BUILD_SCRIPTS_VERSION } from "@/lib/observability/errorReporting/buildScripts";

// TRACE-162 (Phase 7 O3a, DEC-2026-074): the digests of this build's own client scripts, which the
// browser error reporter uses to recognize stack frame files (src/lib/observability/errorReporting/
// buildScripts.ts).
//
// Prerendered once during `next build`, after the client bundles are written to `.next/static/`,
// and served as that static response; it reads no request data, environment secret or database.
// Outside a production build it lists nothing, so frames stay unrecognized (fails closed). If it
// were ever run where `.next/static/` is absent, it would also list nothing.

export const dynamic = "force-static";

export function GET() {
  const document =
    process.env.NODE_ENV === "production"
      ? buildScriptsDocument(join(process.cwd(), ".next", "static"))
      : { version: BUILD_SCRIPTS_VERSION, sha256: [] };
  return Response.json(document);
}
