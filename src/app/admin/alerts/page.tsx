"use client";

// Phase 7 O2 (TRACE-162): alerts for the project owner (DEC-2026-071 FD-A, DEC-2026-072). The admin
// layout's has_role('admin') guard runs first; every database function checks admin, and the
// recipient, again on every call. A non-recipient sees that alerts are addressed to the project owner,
// and no content, count or webhook control. Two explicit actions exist, both for the recipient only:
// Acknowledge (one alert) and "Check webhook failures". Opening, refreshing, filtering and paging
// record nothing and check nothing; nothing polls.

import { type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Info, RefreshCw, Webhook } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { PageState } from "@/components/ui/page-state";
import { Select } from "@/components/ui/select";
import { useOperatorAlerts } from "@/hooks/useOperatorAlerts";
import {
  ACK_STATEMENT, ADDRESS_STATEMENT, ALERT_STATES, AT_CHECK_STATEMENT, EXPIRY_STATEMENT, RULE_LABEL, SLA_REALERT_STATEMENT, STATE_LABEL,
  WEBHOOK_STATEMENT, type Alert, type AlertState, alertDestination, checkResultText, formatAlertTime, subjectText,
} from "@/lib/operatorAlerts";
import type { AckState, AlertsPageState, CheckState, OperatorAlertsController } from "@/lib/operatorAlertsController";
import { cn } from "@/lib/utils";

const TONE = {
  success: "border-status-success bg-status-success-bg text-status-success",
  warning: "border-status-warning bg-status-warning-bg text-status-warning",
  danger: "border-status-danger bg-status-danger-bg text-status-danger",
  neutral: "border-status-neutral bg-status-neutral-bg text-status-neutral",
  info: "border-status-info bg-status-info-bg text-status-info",
};
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring";
const wrap = "mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6 md:p-8";

// Page-local state belongs to one account: another account or a sign-out gets a fresh page.
export default function AdminAlertsPage() {
  const { user } = useAuth();
  return <Alerts key={user?.id ?? "signed-out"} />;
}

function Alerts() {
  const { state, controller } = useOperatorAlerts();
  const { status } = state;
  const header = (actions?: ReactNode) => <PageHeader eyebrow="Operations" title="Alerts"
    description="In-app alerts for the project owner from manual SLA scans and webhook checks. Nothing here sends an email or notifies anyone else."
    actions={actions} />;

  if (status.status === "denied") {
    return <div className={wrap}>{header()}<PageState kind="permission" title="Admin access required" description="This account can’t read the alert status. Nothing was read or changed." /></div>;
  }
  if (status.status === "loading" && !status.data) {
    return <div className={wrap}>{header()}<PageState kind="loading" title="Loading alerts" /></div>;
  }
  if (status.status === "error" || !status.data) {
    return <div className={wrap}>{header()}<PageState kind="error" title="The alert status couldn’t be loaded" description={`${status.message ?? ""} Nothing was changed.`.trim()}
      action={<Button variant="outline" onClick={() => void controller.loadAll()}><RefreshCw aria-hidden="true" className="h-4 w-4" />Try again</Button>} /></div>;
  }
  if (!status.data.recipientConfigured) {
    return <div className={wrap}>{header()}<PageState kind="empty" title="No alert recipient is set"
      description="Alerts are addressed to the project owner. Until the owner’s account is configured by a database owner step, alerts are kept but no one can read or acknowledge them." /></div>;
  }
  if (!status.data.isRecipient) {
    return <div className={wrap}>{header()}<PageState kind="permission" title="Alerts are addressed to the project owner"
      description="This account isn’t the alert recipient, so alert content, counts and the webhook check aren’t available here. Nothing was read or changed." /></div>;
  }

  const busy = state.check.phase === "pending";
  return (
    <div className={wrap}>
      {header(<>
        <Button onClick={() => void controller.check()} disabled={busy} loading={busy}>
          {busy ? "Checking…" : <><Webhook aria-hidden="true" className="h-4 w-4" />Check webhook failures</>}
        </Button>
        <Button variant="outline" onClick={() => void controller.loadAll()} disabled={busy}><RefreshCw aria-hidden="true" className="h-4 w-4" />Refresh</Button>
      </>)}
      <p className="text-sm font-medium" data-testid="open-count">{status.data.openCount === 1 ? "1 open alert" : `${status.data.openCount} open alerts`}</p>
      <Explainer />
      <CheckStatus check={state.check} />
      <AlertList list={state.list} acks={state.acks} controller={controller} />
    </div>
  );
}

function Explainer() {
  return (
    <section aria-labelledby="alerts-facts-heading" className={cn("rounded-lg border p-4 text-sm", TONE.info)}>
      <h2 id="alerts-facts-heading" className="flex items-center gap-2 font-semibold"><Info aria-hidden="true" className="h-4 w-4 shrink-0" />How alerts work</h2>
      <dl className="mt-3 space-y-3">
        <div><dt className="font-semibold">Who sees them</dt><dd>{ADDRESS_STATEMENT}</dd></div>
        <div><dt className="font-semibold">Acknowledging</dt><dd>{ACK_STATEMENT}</dd></div>
        <div><dt className="font-semibold">How long they are shown</dt><dd>{EXPIRY_STATEMENT}</dd></div>
        <div><dt className="font-semibold">SLA alerts</dt><dd>{SLA_REALERT_STATEMENT} Scans run only from <Link href="/admin/sla-observations" className="font-semibold underline underline-offset-2">SLA Observations</Link>.</dd></div>
        <div><dt className="font-semibold">Webhook alerts</dt><dd>{WEBHOOK_STATEMENT}</dd></div>
      </dl>
    </section>
  );
}

function CheckStatus({ check }: { check: CheckState }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (check.phase !== "idle" && check.phase !== "pending") ref.current?.focus(); }, [check]);
  if (check.phase === "idle") return <p className="text-sm text-muted-foreground">No webhook check has been run on this page. Opening or refreshing it never runs one.</p>;
  if (check.phase === "pending") return <div role="status" data-testid="check-status" className={cn("rounded-lg border p-4 text-sm", TONE.info)}>Checking current webhook state…</div>;
  const box = (tone: keyof typeof TONE, alert: boolean, title: string, body: string) =>
    <div ref={ref} tabIndex={-1} role={alert ? "alert" : "status"} data-testid="check-status" className={cn("space-y-1 rounded-lg border p-4 text-sm", TONE[tone], focusRing)}>
      <p className="font-semibold">{title}</p><p>{body}</p>
    </div>;
  if (check.phase === "done") return box("success", false, "Webhook check complete", `${checkResultText(check.result)} Checked at ${formatAlertTime(check.result.evaluatedAt)}.`);
  if (check.phase === "refused") return box("danger", true, "The webhook check was refused", `${check.message.replace(/[.\s]+$/, "")}. Nothing was written.`);
  return box("warning", true, "We couldn’t confirm the webhook check",
    `${check.message.replace(/[.\s]+$/, "")}. Its alerts may have been recorded. The list below was reloaded; it is the record. Running the check again is a new check and never duplicates an alert.`);
}

function AlertList({ list, acks, controller }: { list: AlertsPageState["list"]; acks: AlertsPageState["acks"]; controller: OperatorAlertsController }) {
  const [announcement, setAnnouncement] = useState("");
  const rowRefs = useRef(new Map<number, HTMLLIElement>());
  async function older() {
    const result = await controller.loadOlder();
    if (!result) return;
    setAnnouncement(result.added > 0 ? `Loaded ${result.added} older alert${result.added === 1 ? "" : "s"}.` : "No older alerts.");
    if (result.firstId !== null) requestAnimationFrame(() => rowRefs.current.get(result.firstId as number)?.focus());
  }
  return (
    <section aria-labelledby="alerts-list-heading" className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <h2 id="alerts-list-heading" className="text-xl font-semibold">Alerts</h2>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Show
          <Select density="compact" value={list.state} onChange={(event) => void controller.loadList(event.target.value as AlertState)}>
            {ALERT_STATES.map((state) => <option key={state} value={state}>{STATE_LABEL[state]}</option>)}
          </Select>
        </label>
      </div>
      <p className="text-sm text-muted-foreground">Newest first. Expired alerts are not shown.</p>
      {list.status === "loading" || list.status === "idle" ? <PageState kind="loading" title="Loading alerts" />
        : list.status === "error" || list.status === "denied" ? <PageState kind="error" title="Alerts couldn’t be loaded" description={`${list.message ?? ""} Nothing was changed.`.trim()}
          action={<Button variant="outline" onClick={() => void controller.loadList()}><RefreshCw aria-hidden="true" className="h-4 w-4" />Try again</Button>} />
          : list.items.length === 0 ? <PageState kind="empty" title={list.state === "open" ? "No open alerts" : list.state === "acknowledged" ? "No acknowledged alerts" : "No alerts"}
            description="Alerts older than 90 days are not shown. Overdue work is always in its queue." />
            : <>
              <ul aria-label="Alert list" className="divide-y rounded-lg border">
                {list.items.map((item) => <AlertRow key={item.id} item={item} ack={acks[item.id]} controller={controller} onAnnounce={setAnnouncement}
                  refCallback={(node) => { if (node) rowRefs.current.set(item.id, node); else rowRefs.current.delete(item.id); }} />)}
              </ul>
              {list.moreFailed && <div role="alert" className={cn("rounded-lg border p-4 text-sm", TONE.danger)}><p className="font-semibold">Older alerts couldn’t be loaded</p><p className="mt-1">The alerts above are unchanged. Try again.</p></div>}
              {list.nextBeforeId !== null
                ? <div className="flex justify-center"><Button variant="outline" onClick={() => void older()} disabled={list.loadingMore} loading={list.loadingMore}>{list.loadingMore ? "Loading older alerts…" : "Load older alerts"}</Button></div>
                : <p className="text-center text-sm text-muted-foreground">You’ve reached the oldest alert still shown.</p>}
            </>}
      <p aria-live="polite" className="sr-only">{announcement}</p>
    </section>
  );
}

function AlertRow({ item, ack, controller, onAnnounce, refCallback }: {
  item: Alert; ack: AckState | undefined; controller: OperatorAlertsController; onAnnounce: (text: string) => void; refCallback: (node: HTMLLIElement | null) => void;
}) {
  const destination = alertDestination(item);
  const statusRef = useRef<HTMLDivElement>(null);
  const titleId = `alert-${item.id}-title`;
  useEffect(() => { if (ack && ack.phase !== "pending") statusRef.current?.focus(); }, [ack]);

  async function acknowledge() {
    const outcome = await controller.acknowledge(item.id);
    if (outcome === "done") onAnnounce(`${RULE_LABEL[item.rule]} acknowledged.`);
  }
  const acknowledged = item.acknowledgement;
  return (
    <li ref={refCallback} tabIndex={-1} aria-labelledby={titleId} data-testid="alert-row" className={cn("space-y-2 p-4", focusRing)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <h3 id={titleId} className="font-semibold">{RULE_LABEL[item.rule]}</h3>
          <p className="break-all text-sm">{subjectText(item)}</p>
          {item.generation > 1 && <p className="text-sm font-medium">Alerted again after an earlier alert for the same item expired (alert {item.generation}).</p>}
        </div>
        <div className="shrink-0 text-sm sm:text-right">
          {acknowledged ? <p className="flex items-center gap-1 font-medium text-status-success sm:justify-end"><CheckCircle2 aria-hidden="true" className="h-4 w-4" />
            Acknowledged {acknowledged.byYou ? "by you" : "by another account"}</p> : <p className="font-medium">Open</p>}
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div><dt className="inline text-muted-foreground">Alerted: </dt><dd className="inline">{formatAlertTime(item.createdAt)}</dd></div>
        {item.dueAt && <div><dt className="inline text-muted-foreground">Due: </dt><dd className="inline">{formatAlertTime(item.dueAt)}</dd></div>}
        {item.expiresAt && <div><dt className="inline text-muted-foreground">Shown until: </dt><dd className="inline">{formatAlertTime(item.expiresAt)} (then hidden, not deleted)</dd></div>}
        {acknowledged && <div><dt className="inline text-muted-foreground">Acknowledged: </dt><dd className="inline">{formatAlertTime(acknowledged.acknowledgedAt)}</dd></div>}
      </dl>
      {item.atCheck && <div className="rounded-lg border p-3 text-sm" data-testid="at-check">
        <p className="font-semibold">At check time</p>
        <dl className="mt-1 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          <div><dt className="inline text-muted-foreground">Event type: </dt><dd className="inline break-all">{item.atCheck.eventType}</dd></div>
          <div><dt className="inline text-muted-foreground">Status: </dt><dd className="inline">{item.atCheck.status === "dead_letter" ? "Dead letter" : "Failed"}</dd></div>
          <div><dt className="inline text-muted-foreground">Attempts: </dt><dd className="inline">{item.atCheck.attemptCount}</dd></div>
          <div><dt className="inline text-muted-foreground">Received: </dt><dd className="inline">{formatAlertTime(item.atCheck.receivedAt)}</dd></div>
          <div><dt className="inline text-muted-foreground">Checked: </dt><dd className="inline">{formatAlertTime(item.atCheck.checkedAt)}</dd></div>
        </dl>
        <p className="mt-1 text-muted-foreground">{AT_CHECK_STATEMENT}</p>
      </div>}
      <div className="flex flex-wrap items-center gap-3">
        {!acknowledged && ack?.phase !== "gone" && <Button size="sm" onClick={() => void acknowledge()} disabled={ack?.phase === "pending"} loading={ack?.phase === "pending"}
          aria-describedby={titleId}>
          {ack?.phase === "pending" ? "Acknowledging…" : ack?.phase === "unknown" ? "Try acknowledging again" : "Acknowledge"}
        </Button>}
        {destination && <Link href={destination.href} className="text-sm font-semibold underline underline-offset-2">{destination.label}</Link>}
      </div>
      <AckStatus ack={ack} statusRef={statusRef} controller={controller} />
    </li>
  );
}

function AckStatus({ ack, statusRef, controller }: { ack: AckState | undefined; statusRef: RefObject<HTMLDivElement | null>; controller: OperatorAlertsController }) {
  if (!ack || ack.phase === "pending") return null;
  const box = (tone: keyof typeof TONE, alert: boolean, children: ReactNode) =>
    <div ref={statusRef} tabIndex={-1} role={alert ? "alert" : "status"} data-testid="ack-status" className={cn("space-y-1 rounded-lg border p-3 text-sm", TONE[tone], focusRing)}>{children}</div>;
  if (ack.phase === "done") {
    return box("success", false, <p>{ack.result.alreadyAcknowledged ? "This alert was already acknowledged. Nothing new was recorded."
      : ack.result.replayed ? "Your earlier acknowledgement was recorded. Nothing new was recorded." : "Acknowledged. The item itself is unchanged and stays in its queue."}</p>);
  }
  if (ack.phase === "gone") return box("neutral", false, <p>This alert is no longer shown (it expired or doesn’t exist). Nothing was recorded. Reload to see the current list.</p>);
  if (ack.phase === "refused") return box("danger", true, <p>{ack.message.replace(/[.\s]+$/, "")}. Nothing was recorded.</p>);
  return box("warning", true, <>
    <p className="font-semibold">We couldn’t confirm the acknowledgement</p>
    <p>{ack.message.replace(/[.\s]+$/, "")}. It may have been recorded. Reload the list to see, or try again: a retry of this alert uses the same key and can’t record it twice.</p>
    <Button size="sm" variant="outline" onClick={() => void controller.loadAll()}><RefreshCw aria-hidden="true" className="h-4 w-4" />Reload alerts</Button>
  </>);
}
