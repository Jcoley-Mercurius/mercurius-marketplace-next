"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Send } from "lucide-react";
import { AdminError, AdminLoading } from "@/components/admin/AdminPageState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";

// TRACE-179 (DEC-2026-090 item 2): the homeowner email outbox, for an admin. The read and the run
// are admin-only on the server; this page only presents them. It shows counts and outcomes, never
// an address, a name or a message. The database asks for a run when an email is queued (TRACE-181), a
// scheduled run sweeps once a day (TRACE-180), and an admin can also start one.

type Attention = { id: string; kind: string; state: string; attempts: number; created_at: string; last_error: string | null };
type Overview = { enabled: boolean; instant?: boolean; waiting: number; counts: Record<string, number>; needs_attention: Attention[] };
type Run = { offered: number; sent: number; failed: number; unknown: number; unrecorded: number; notSent: number };

const STATES: Array<[state: string, label: string]> = [
  ["pending", "Waiting to send"],
  ["sent", "Accepted by Resend"],
  ["failed", "Refused"],
  ["unknown", "Result unknown"],
  ["sending", "Being sent"],
  ["skipped", "Not sent (no longer true, or no address)"],
];
const KIND_LABEL: Record<string, string> = { plan_ready: "Plan ready", completion_confirm: "Confirm completion" };
const STATE_LABEL: Record<string, string> = { failed: "Refused", unknown: "Result unknown", sending: "Interrupted" };

function runSummary(run: Run) {
  if (run.offered === 0) return "No emails were waiting.";
  const parts = [
    `${run.sent} accepted by Resend`,
    run.failed ? `${run.failed} refused` : "",
    run.unknown ? `${run.unknown} with an unknown result` : "",
    run.unrecorded ? `${run.unrecorded} attempted but not recorded` : "",
    run.notSent ? `${run.notSent} not sent` : "",
  ].filter(Boolean);
  return `${parts.join(", ")}.`;
}

export default function HomeownerEmailsPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState("");

  const load = useCallback(async () => {
    setError("");
    const { data, error: readError } = await createClient().rpc("admin_homeowner_emails");
    if (readError) setError("Homeowner emails could not be loaded. Try again.");
    else setOverview(data as Overview);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const send = async () => {
    setSending(true);
    setResult("");
    try {
      const response = await fetch("/api/admin/homeowner-emails", { method: "POST" });
      const body = (await response.json().catch(() => null)) as { run?: Run; message?: string; error?: string } | null;
      setResult(body?.run ? runSummary(body.run) : body?.message ?? body?.error ?? "The run could not be completed.");
    } catch {
      setResult("The run could not be completed. Refresh to see what was sent.");
    } finally {
      setSending(false);
      void load();
    }
  };

  if (error) return <div className="mx-auto w-full max-w-5xl p-4 sm:p-6 md:p-8"><AdminError title="Homeowner emails could not be loaded" message={error} retry={() => void load()} /></div>;
  if (!overview) return <AdminLoading label="Loading homeowner emails..." />;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6 md:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-accent">Support</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight">Homeowner emails</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Service emails to homeowners: “your plan is ready” and “please confirm your completed service”. Each is sent once. “Accepted by Resend” means Resend accepted it, not that it reached the inbox.
          </p>
        </div>
        <Button variant="outline" className="min-h-11" onClick={() => void load()}><RefreshCw />Refresh</Button>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-3 text-lg">
            Sending
            <Badge variant={overview.enabled ? "default" : "outline"}>{overview.enabled ? "Switched on" : "Switched off"}</Badge>
          </CardTitle>
          <CardDescription>
            {overview.enabled
              ? overview.instant
                ? "Emails are sent as soon as their event is recorded. A daily run retries any that did not go out, and you can start a run here."
                : "Emails are queued when their event is recorded and sent automatically once a day. Sending as soon as the event is recorded is not set up. To send sooner, start a run here."
              : "No email is queued or sent while this is off. Turning it on is an owner decision made in the database and the server settings."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm"><span className="font-semibold tabular-nums">{overview.waiting}</span> waiting to send</p>
          <Button className="min-h-11" disabled={!overview.enabled || overview.waiting === 0 || sending} onClick={() => void send()}>
            <Send />{sending ? "Sending..." : "Send waiting emails"}
          </Button>
        </CardContent>
        <CardContent aria-live="polite" className="pt-0 text-sm text-muted-foreground">{result}</CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">All emails</CardTitle></CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {STATES.map(([state, label]) => (
              <div key={state} className="rounded-lg border p-3">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{overview.counts[state] ?? 0}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Needs attention</CardTitle>
          <CardDescription>Emails that will not be tried again. Check Resend before contacting the homeowner another way.</CardDescription>
        </CardHeader>
        <CardContent>
          {overview.needs_attention.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing needs attention.</p>
          ) : (
            <ul className="divide-y">
              {overview.needs_attention.map((item) => (
                <li key={item.id} className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                  <span className="font-medium">{KIND_LABEL[item.kind] ?? "Email"} · {STATE_LABEL[item.state] ?? item.state}</span>
                  <span className="text-muted-foreground">
                    {item.attempts} attempt{item.attempts === 1 ? "" : "s"} · queued {new Date(item.created_at).toLocaleString()} · reference {item.id.slice(0, 8)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
