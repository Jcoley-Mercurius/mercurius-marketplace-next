import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type {
  CoverageArea,
  RequestCoverageResult,
} from "@/lib/requestCoverage";
import { getServiceSupabaseEnvironment } from "@/lib/env/server";
import {
  createCorrelationId,
  elapsedSince,
  logOperationalEvent,
} from "@/lib/observability/operationalLog";
import { captureServerAnalytics } from "@/server/analytics";

export const runtime = "nodejs";

function serviceClient() {
  const env = getServiceSupabaseEnvironment();
  return createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// TRACE-162 (Phase 7 O1): each request has its own server correlation ID (never read from the
// request); failures are logged through the allowlisted operational logger only.
export async function GET(request: Request) {
  const trace = { route: "request_coverage", correlationId: createCorrelationId() } as const;
  const startedAt = Date.now();
  const zipCode = new URL(request.url).searchParams.get("zip")?.trim().slice(0, 5) ?? "";
  if (!/^\d{5}$/.test(zipCode)) {
    return NextResponse.json(
      { error: "Enter a valid five-digit ZIP code." },
      { status: 400 },
    );
  }

  try {
    // This server-only lookup can see inactive waitlist rows that public RLS
    // intentionally hides. The response reveals only the exact ZIP decision.
    const result = await serviceClient()
      .from("coverage_areas")
      .select("id, zip_code, city, state, is_active, has_waitlist")
      .eq("zip_code", zipCode)
      .maybeSingle();
    if (result.error) throw result.error;

    const area = result.data as CoverageArea | null;
    const payload: RequestCoverageResult = area?.is_active
      ? { status: "covered", area, checkedZip: zipCode }
      : area?.has_waitlist
        ? { status: "waitlist", area, checkedZip: zipCode }
        : { status: "uncovered", area: null, checkedZip: zipCode };

    captureServerAnalytics(request, "coverage_checked", { coverage: payload.status });
    return NextResponse.json(payload);
  } catch (error) {
    // The ZIP code is not logged.
    logOperationalEvent({
      ...trace,
      event: "request_coverage.failed",
      outcome: "failed",
      error,
      durationMs: elapsedSince(startedAt),
    });
    return NextResponse.json(
      { error: "We couldn’t verify the live service-area list right now." },
      { status: 503 },
    );
  }
}
