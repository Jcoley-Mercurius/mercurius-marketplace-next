import { NextResponse } from "next/server";
import { submitEarlyAccess } from "@/lib/earlyAccess";
import { earlyAccessServiceClient } from "@/lib/earlyAccessServer";
import { intakeClientIp } from "@/lib/intakeProtection";
import {
  createCorrelationId,
  elapsedSince,
  logOperationalEvent,
} from "@/lib/observability/operationalLog";
import { captureServerAnalytics } from "@/server/analytics";

export const runtime = "nodejs";

// TRACE-102: anonymous R0 early-access or expansion interest. Joining sends no email here
// and grants no request, checkout or Credits; admission is the separate TRACE-101 command.
// TRACE-162 (Phase 7 O1): each request has its own server correlation ID (never read from the
// request); failures are logged through the allowlisted operational logger only.
export async function POST(request: Request) {
  const trace = { route: "early_access_submit", correlationId: createCorrelationId() } as const;
  const startedAt = Date.now();
  try {
    const body: unknown = await request.json().catch(() => null);
    const result = await submitEarlyAccess(
      earlyAccessServiceClient(),
      body,
      intakeClientIp(request.headers),
      trace,
    );
    if (result.status === 201) captureServerAnalytics(request, "early_access_submitted", { kind: (result.body as { kind?: string }).kind });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    logOperationalEvent({
      ...trace,
      event: "early_access_submission.failed",
      outcome: "failed",
      error,
      durationMs: elapsedSince(startedAt),
    });
    return NextResponse.json(
      { error: "Your interest could not be saved. Please try again." },
      { status: 500 },
    );
  }
}
