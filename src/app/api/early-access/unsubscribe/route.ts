import { NextResponse, type NextRequest } from "next/server";
import { unsubscribeMarketing } from "@/lib/earlyAccess";
import { earlyAccessServiceClient } from "@/lib/earlyAccessServer";
import {
  createCorrelationId,
  elapsedSince,
  logOperationalEvent,
} from "@/lib/observability/operationalLog";

export const runtime = "nodejs";

// TRACE-102: promotional unsubscribe. Mail clients send an RFC 8058 one-click POST to the
// List-Unsubscribe URL with the token in its query string; a page may instead send JSON
// { token }. Early-access status mail has its own withdrawal link (manage route).
// TRACE-162 (Phase 7 O1): each request has its own server correlation ID (never read from the
// request); failures are logged through the allowlisted operational logger only.
export async function POST(request: NextRequest) {
  const trace = { route: "marketing_unsubscribe", correlationId: createCorrelationId() } as const;
  const startedAt = Date.now();
  try {
    let token = request.nextUrl.searchParams.get("token");
    if (!token && request.headers.get("content-type")?.includes("application/json")) {
      const body: unknown = await request.json().catch(() => null);
      const value = typeof body === "object" && body !== null ? (body as Record<string, unknown>).token : null;
      token = typeof value === "string" ? value : null;
    }
    const result = await unsubscribeMarketing(earlyAccessServiceClient(), token);
    return NextResponse.json(result.body, {
      status: result.status,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });
  } catch (error) {
    logOperationalEvent({
      ...trace,
      event: "marketing_unsubscribe.failed",
      outcome: "failed",
      error,
      durationMs: elapsedSince(startedAt),
    });
    return NextResponse.json(
      { error: "You could not be unsubscribed. Please try again." },
      { status: 500 },
    );
  }
}
