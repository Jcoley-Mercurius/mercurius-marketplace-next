import { NextResponse } from "next/server";
import { manageEarlyAccess } from "@/lib/earlyAccess";
import { earlyAccessServiceClient } from "@/lib/earlyAccessServer";
import {
  createCorrelationId,
  elapsedSince,
  logOperationalEvent,
} from "@/lib/observability/operationalLog";

export const runtime = "nodejs";

// TRACE-102: read, update or withdraw the one interest named by an emailed link token.
// TRACE-162 (Phase 7 O1): each request has its own server correlation ID (never read from the
// request); failures are logged through the allowlisted operational logger only.
export async function POST(request: Request) {
  const trace = { route: "early_access_manage", correlationId: createCorrelationId() } as const;
  const startedAt = Date.now();
  try {
    const body: unknown = await request.json().catch(() => null);
    const result = await manageEarlyAccess(earlyAccessServiceClient(), body);
    return NextResponse.json(result.body, {
      status: result.status,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    logOperationalEvent({
      ...trace,
      event: "early_access_manage.failed",
      outcome: "failed",
      error,
      durationMs: elapsedSince(startedAt),
    });
    return NextResponse.json(
      { error: "Your early-access details could not be changed. Please try again." },
      { status: 500 },
    );
  }
}
