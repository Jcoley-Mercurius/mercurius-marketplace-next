import { createClient as createServiceClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getHomeownerEmailEnvironment, getServiceSupabaseEnvironment } from "@/lib/env/server";
import { checkHomeownerEmailDelivery } from "@/lib/homeownerEmailDelivery";
import { deliverHomeownerEmails } from "@/lib/homeownerEmails";
import {
  createCorrelationId,
  elapsedSince,
  logOperationalEvent,
} from "@/lib/observability/operationalLog";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

// TRACE-179 (DEC-2026-090 item 2): an admin starts one extra run of the homeowner email outbox. The
// admin's own session proves the role (public.admin_homeowner_emails refuses anyone else); the
// service client then claims, sends and records. The scheduled run is /api/cron/homeowner-emails (TRACE-180).
//
// Two switches, both off by default: HOMEOWNER_EMAILS_ENABLED on this server and the database
// switch the operator view reports. With either off, nothing is claimed and nothing is sent.
export async function POST() {
  const trace = { route: "homeowner_email_dispatch", correlationId: createCorrelationId() } as const;
  const startedAt = Date.now();
  try {
    const supabase = await createClient();
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return NextResponse.json({ error: "Sign in to send homeowner emails." }, { status: 401 });

    const { data: overview, error: overviewError } = await supabase.rpc("admin_homeowner_emails");
    if (overviewError) {
      if (overviewError.code === "42501") return NextResponse.json({ error: "Admin access is required." }, { status: 403 });
      throw overviewError;
    }
    if (!getHomeownerEmailEnvironment().enabled || (overview as { enabled?: unknown } | null)?.enabled !== true) {
      return NextResponse.json(
        { state: "disabled", message: "Homeowner emails are switched off. Nothing was sent." },
        { status: 409 },
      );
    }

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
    return NextResponse.json({ state: "completed", run, delivery });
  } catch (error) {
    logOperationalEvent({
      ...trace,
      event: "homeowner_email.failed",
      outcome: "failed",
      error,
      durationMs: elapsedSince(startedAt),
    });
    return NextResponse.json({ error: "The run could not be completed. Refresh to see what was sent." }, { status: 500 });
  }
}
