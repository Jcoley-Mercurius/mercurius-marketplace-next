import { createHash, timingSafeEqual } from "node:crypto";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { after, NextResponse } from "next/server";
import { getCronSecret, getHomeownerEmailEnvironment, getServiceSupabaseEnvironment } from "@/lib/env/server";
import { checkHomeownerEmailDelivery } from "@/lib/homeownerEmailDelivery";
import {
  deliverHomeownerEmails,
  HOMEOWNER_EMAIL_RETRY_LATEST_START_MS,
  homeownerEmailRunNeedsRetry,
  retryHomeownerEmailsOnce,
} from "@/lib/homeownerEmails";
import {
  createCorrelationId,
  elapsedSince,
  logOperationalEvent,
} from "@/lib/observability/operationalLog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// TRACE-184: room for the one further try, which starts 40 seconds after a run that left a failure.
export const maxDuration = 60;

// TRACE-180 (DEC-2026-091), TRACE-181 (DEC-2026-092): the run of the homeowner email outbox that needs no
// admin. The database calls it when an email is queued (pg_net, same bearer secret) and Vercel Cron calls
// this on production once a day (vercel.json; the Hobby plan allows no more) with `Authorization: Bearer <CRON_SECRET>`. It does exactly
// what the admin's "Send waiting emails" does, and nothing else.
//
// Three things must all be true for an email to leave: the caller presents the secret,
// HOMEOWNER_EMAILS_ENABLED is exactly "true", and the database switch is on (the database then
// offers notices; otherwise it offers none). The response carries counts only.

const digest = (value: string) => createHash("sha256").update(value).digest();

function authorized(request: Request): boolean {
  const secret = getCronSecret();
  const header = request.headers.get("authorization");
  if (!secret || !header) return false;
  // Equal-length digests, compared in constant time.
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}

export async function GET(request: Request) {
  const noStore = { "Cache-Control": "no-store" };
  if (!authorized(request)) return NextResponse.json({ error: "Not authorized." }, { status: 401, headers: noStore });
  if (!getHomeownerEmailEnvironment().enabled) return NextResponse.json({ state: "disabled" }, { headers: noStore });

  const trace = { route: "homeowner_email_dispatch", correlationId: createCorrelationId() } as const;
  const startedAt = Date.now();
  try {
    const env = getServiceSupabaseEnvironment();
    const service = createServiceClient(env.supabaseUrl, env.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const run = await deliverHomeownerEmails(service, undefined, trace);
    // TRACE-183: then ask Resend what it last reported for recently sent emails. A failure here
    // does not change what was sent, so it is reported as "not checked" rather than failing the run.
    let delivery = null;
    try {
      delivery = await checkHomeownerEmailDelivery(service, undefined, trace);
    } catch (error) {
      logOperationalEvent({ ...trace, event: "homeowner_email.failed", outcome: "failed", error, durationMs: elapsedSince(startedAt) });
    }
    // TRACE-184 (DEC-2026-095): if an email was refused or its result is unknown, try once more
    // about 40 seconds later, after this response has gone. No schedule is involved; the work
    // belongs to this request. Skipped when this run already took too long to leave room.
    const retry = homeownerEmailRunNeedsRetry(run) && elapsedSince(startedAt) <= HOMEOWNER_EMAIL_RETRY_LATEST_START_MS;
    if (retry) after(() => retryHomeownerEmailsOnce(service, trace).then(() => undefined));
    return NextResponse.json({ state: "completed", run, delivery, retry }, { headers: noStore });
  } catch (error) {
    logOperationalEvent({
      ...trace,
      event: "homeowner_email.failed",
      outcome: "failed",
      error,
      durationMs: elapsedSince(startedAt),
    });
    return NextResponse.json({ error: "The run could not be completed." }, { status: 500, headers: noStore });
  }
}
