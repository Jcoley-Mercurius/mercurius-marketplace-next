import { describe, expect, it } from "vitest";
import {
  ACK_STATEMENT, AckKeys, EXPIRY_STATEMENT, RULE_LABEL, SLA_ALERT_LINE, SLA_REALERT_STATEMENT, WEBHOOK_STATEMENT, ackOutcomeText, alertDestination,
  checkOutcomeText, checkResultText, classifyAckError, classifyCheckError, parseAckResult, parseAlert, parseAlertPage, parseCheckResult, parseStatus,
} from "@/lib/operatorAlerts";
import { OperatorAlertsController, type RpcAnswer } from "@/lib/operatorAlertsController";

// Phase 7 O2 (TRACE-162): the /admin/alerts parsers, wording, destinations, key rule and controller.
// The three item shapes below are the database's own output (migration 20261207001000 on the local
// synthetic stack, synthetic accounts and events, captured in a rolled-back transaction); the
// controller's calls stay pending until the test answers them.

const SLA = { id: 1053, kind: "confirmation_overdue", rule: "T-5", queue: "fulfillment", due_at: "2026-08-22T01:04:39.109+00:00", source: "sla_observation",
  at_check: null, created_at: "2026-11-30T02:04:39.112863+00:00", expires_at: "2027-02-28T02:04:39.112863+00:00", generation: 1, request_id: null,
  subject_ref: "90caca39-4a0b-4c52-9c87-176dcdec0526", subject_kind: null, acknowledgement: null };
const TEST = { id: 306, kind: "test_alert", rule: "TEST", queue: "none", due_at: null, source: "test", at_check: null, created_at: "2026-11-30T02:02:45.335438+00:00",
  expires_at: "2027-02-28T02:02:45.335438+00:00", generation: 1, request_id: null, subject_ref: "hq-6", subject_kind: null,
  acknowledgement: { by_you: true, acknowledged_at: "2026-11-30T02:02:45.359977+00:00" } };
const WEBHOOK = { id: 2164, kind: "webhook_dead_letter", rule: "WH-DEAD-LETTER", queue: "finance", due_at: null, source: "webhook_check",
  at_check: { status: "dead_letter", checked_at: "2026-11-30T02:11:14.642575+00:00", event_type: "checkout_expired", received_at: "2026-11-30T01:11:14.547956+00:00", attempt_count: 5 },
  created_at: "2026-11-30T02:11:14.642575+00:00", expires_at: "2027-02-28T02:11:14.642575+00:00", generation: 1, request_id: null,
  subject_ref: "evt_o2_unit_shape", subject_kind: null, acknowledgement: null };
const T = "2026-11-30T02:15:00+00:00";
const REQUEST = "00000000-0000-4000-8000-0000000000c1";

describe("parsers", () => {
  it("reads the database's own items for each source", () => {
    expect(parseAlert(SLA)).toMatchObject({ id: 1053, rule: "T-5", dueAt: SLA.due_at, atCheck: null, acknowledgement: null });
    expect(parseAlert(TEST)).toMatchObject({ rule: "TEST", acknowledgement: { byYou: true } });
    expect(parseAlert(WEBHOOK)?.atCheck).toEqual({ eventType: "checkout_expired", status: "dead_letter", attemptCount: 5,
      receivedAt: WEBHOOK.at_check.received_at, checkedAt: WEBHOOK.at_check.checked_at });
    expect(parseAlertPage({ checked_at: T, items: [WEBHOOK, SLA, TEST], next_before_id: null })?.items).toHaveLength(3);
  });

  it("refuses unknown rules, extra or missing keys and content it was not reviewed to show", () => {
    expect(parseAlert({ ...SLA, rule: "T-10", kind: "unanswered", queue: "offer_terms" })).toBeNull();
    expect(parseAlert({ ...SLA, rule: "T-3" })).toBeNull();
    expect(parseAlert({ ...WEBHOOK, payload: {} })).toBeNull();
    expect(parseAlert({ ...WEBHOOK, current_status: "processed" })).toBeNull();
    expect(parseAlert({ ...WEBHOOK, at_check: { ...WEBHOOK.at_check, last_error: "boom" } })).toBeNull();
    const missing: Record<string, unknown> = { ...SLA };
    delete missing.generation;
    expect(parseAlert(missing)).toBeNull();
    expect(parseAlert({ ...WEBHOOK, at_check: null })).toBeNull();             // a webhook alert always carries its snapshot
    expect(parseAlert({ ...SLA, at_check: WEBHOOK.at_check })).toBeNull();     // an SLA alert never does
    expect(parseAlert({ ...SLA, source: "webhook_check" })).toBeNull();
    expect(parseAlert({ ...WEBHOOK, rule: "WH-REPEATED", kind: "webhook_repeated_failure", at_check: { ...WEBHOOK.at_check, status: "failed", attempt_count: 1 } })).toBeNull();
    expect(parseAlert({ ...SLA, request_id: "not-a-uuid" })).toBeNull();
    expect(parseAlert({ ...SLA, acknowledgement: { by_you: true, acknowledged_at: T, actor: REQUEST } })).toBeNull();
    expect(parseAlertPage({ checked_at: T, items: [SLA, { ...SLA, id: 2, rule: "UNKNOWN" }], next_before_id: null })).toBeNull();
    expect(parseAlertPage({ checked_at: T, items: [], next_before_id: null, total: 4 })).toBeNull();
  });

  it("accepts a non-recipient status only with exactly its two keys", () => {
    expect(parseStatus({ recipient_configured: true, is_recipient: false })).toEqual({ recipientConfigured: true, isRecipient: false });
    expect(parseStatus({ recipient_configured: false, is_recipient: false })).toEqual({ recipientConfigured: false, isRecipient: false });
    expect(parseStatus({ recipient_configured: true, is_recipient: false, open_count: null })).toBeNull();
    expect(parseStatus({ recipient_configured: true, is_recipient: false, open_count: 3 })).toBeNull();
    expect(parseStatus({ recipient_configured: true, is_recipient: true, open_count: 3 })).toEqual({ recipientConfigured: true, isRecipient: true, openCount: 3 });
    expect(parseStatus({ recipient_configured: true, is_recipient: true })).toBeNull();
    expect(parseStatus({ recipient_configured: false, is_recipient: true, open_count: 0 })).toBeNull();
  });

  it("reads acknowledgement and check answers, and refuses inconsistent ones", () => {
    const ack = { alert_id: 7, state: "acknowledged", acknowledged_at: T, by_you: true, replayed: false, already_acknowledged: false };
    expect(parseAckResult(ack, 7)).toEqual({ alertId: 7, acknowledgedAt: T, byYou: true, replayed: false, alreadyAcknowledged: false });
    expect(parseAckResult(ack, 8)).toBeNull();                                // an answer for another alert
    expect(parseAckResult({ ...ack, actor: REQUEST }, 7)).toBeNull();
    const check = { evaluated_at: T, listed: 5, created: 2, already_alerted: 2, over_limit: 1, excluded: 1 };
    expect(parseCheckResult(check)).toEqual({ evaluatedAt: T, listed: 5, created: 2, alreadyAlerted: 2, overLimit: 1, excluded: 1 });
    expect(parseCheckResult({ ...check, listed: 6 })).toBeNull();             // listed = created + already_alerted + over_limit
    expect(parseCheckResult({ evaluated_at: T, completed: true })).toBeNull();
    expect(checkResultText(parseCheckResult(check)!)).toBe("5 failing events found, 2 new alerts, 2 already alerted, 1 left for the next check by the limit of 200, 1 reviewed exclusion not alerted.");
  });
});

describe("wording", () => {
  it("labels each rule, keeps logical expiry apart from deletion and states the SLA re-alert limit", () => {
    expect(RULE_LABEL).toEqual({ "T-5": "Completion confirmation overdue (T-5)", "T-8": "First response overdue (T-8)",
      "WH-REPEATED": "Repeated webhook failure", "WH-DEAD-LETTER": "Webhook dead letter", TEST: "Test alert (HQ-6)" });
    expect(EXPIRY_STATEMENT).toMatch(/90 days from when it was created, acknowledged or not/);
    expect(EXPIRY_STATEMENT).toMatch(/hidden and can’t be acknowledged \(logical expiry\), but it is not deleted/);
    expect(EXPIRY_STATEMENT).toMatch(/separately reviewed purge, which doesn’t exist yet/);
    expect(SLA_REALERT_STATEMENT).toMatch(/doesn’t come back on its own: it can only alert again after its observation is purged and a later scan records the item again/);
    expect(ACK_STATEMENT).toMatch(/doesn’t resolve anything/);
    expect(ACK_STATEMENT).toMatch(/Opening or refreshing this page records nothing/);
    expect(WEBHOOK_STATEMENT).toMatch(/nothing checks automatically/);
    expect(WEBHOOK_STATEMENT).toMatch(/failed at least twice/);
    expect(SLA_ALERT_LINE).toBe("T-5 and T-8 observations also create alerts for the project owner.");
  });

  it("never says nothing was recorded of an earlier attempt whose outcome was unknown", () => {
    const gone = ackOutcomeText({ phase: "gone", afterUnknown: false }).lines.join(" ");
    expect(gone).toBe("This alert is no longer shown (it expired or doesn’t exist). Nothing was recorded. Reload to see the current list.");
    const goneAfter = ackOutcomeText({ phase: "gone", afterUnknown: true }).lines.join(" ");
    expect(goneAfter).toMatch(/so this retry recorded nothing/);
    expect(goneAfter).toMatch(/Your earlier attempt may still have been recorded before then/);
    expect(goneAfter).not.toMatch(/Nothing was recorded/);
    expect(ackOutcomeText({ phase: "refused", message: "Admin access required.", afterUnknown: false }).lines).toEqual(["Admin access required. Nothing was recorded."]);
    const refusedAfter = ackOutcomeText({ phase: "refused", message: "Admin access required.", afterUnknown: true }).lines.join(" ");
    expect(refusedAfter).toBe("Admin access required. This retry recorded nothing. Your earlier attempt may still have been recorded: reload the list to see.");
    expect(ackOutcomeText({ phase: "done", result: { replayed: true, alreadyAcknowledged: false } }).lines).toEqual(["Your earlier acknowledgement was recorded. Nothing new was recorded."]);
    expect(ackOutcomeText({ phase: "unknown", message: "Failed to fetch" })).toEqual({ title: "We couldn’t confirm the acknowledgement",
      lines: ["Failed to fetch. It may have been recorded. Reload the list to see, or try again: a retry of this alert uses the same key and can’t record it twice."] });
  });

  it("says the list was reloaded after a check only once that read succeeded", () => {
    const result = parseCheckResult({ evaluated_at: T, listed: 1, created: 1, already_alerted: 0, over_limit: 0, excluded: 0 })!;
    const unknown = (reload: "pending" | "done" | "failed") => checkOutcomeText({ phase: "unknown", message: "Failed to fetch", reload }).lines.join(" ");
    for (const reload of ["pending", "failed"] as const) expect(unknown(reload)).not.toMatch(/was reloaded/);
    expect(unknown("pending")).toMatch(/Reloading the list to see what was recorded…/);
    expect(unknown("failed")).toMatch(/The list couldn’t be reloaded after the check, so what the check recorded isn’t shown/);
    expect(unknown("done")).toMatch(/The list below was reloaded after the check; it is the record\./);
    for (const reload of ["pending", "done", "failed"] as const) expect(unknown(reload)).toMatch(/Its alerts may have been recorded\. Running the check again is a new check and never duplicates an alert\./);
    const done = (reload: "pending" | "done" | "failed") => checkOutcomeText({ phase: "done", result, reload }).lines;
    expect(done("pending")[1]).toBe("Reloading the list…");
    expect(done("done")[1]).toBe("The list below was reloaded after the check.");
    expect(done("failed")[1]).toMatch(/couldn’t be reloaded after the check, so new alerts may be missing/);
    expect(checkOutcomeText({ phase: "refused", message: "Only the alert recipient can run this check" }).lines).toEqual(["Only the alert recipient can run this check. Nothing was written."]);
  });

  it("links each alert to where its item is handled", () => {
    expect(alertDestination({ rule: "T-5", requestId: REQUEST })).toEqual({ href: `/admin/requests?request=${REQUEST}`, label: "Open the service request" });
    expect(alertDestination({ rule: "T-5", requestId: null })?.href).toBe("/admin/requests#fulfillment-follow-up");
    expect(alertDestination({ rule: "T-8", requestId: REQUEST })).toEqual({ href: "/admin/tickets", label: "Open Support tickets" });
    expect(alertDestination({ rule: "WH-DEAD-LETTER", requestId: null })?.href).toBe("/admin/finance");
    expect(alertDestination({ rule: "TEST", requestId: null })).toBeNull();
  });
});

describe("outcomes and the key rule", () => {
  it("classifies acknowledgement failures: P0002 no longer shown, definite refusals, everything else unknown", () => {
    expect(classifyAckError({ code: "P0002", message: "No such alert is shown" }).kind).toBe("gone");
    for (const code of ["42501", "22023", "55000", "PGRST301"]) expect(classifyAckError({ code, message: "x" }).kind).toBe("refused");
    for (const error of [{ code: "57014", message: "canceling statement due to statement timeout" }, { message: "Failed to fetch" }, null, { code: "08006", message: "x" }]) {
      expect(classifyAckError(error).kind).toBe("unknown");
    }
    expect(classifyCheckError({ message: "Failed to fetch" }).kind).toBe("unknown");
    expect(classifyCheckError({ code: "42501", message: "x" }).kind).toBe("refused");
  });

  it("gives one key per alert per intent, reuses it only for that alert's retries, and never for another alert", () => {
    let n = 0;
    const keys = new AckKeys(() => (n++ < 2 ? "k-dup" : `k-${n}`));
    const a = keys.keyFor(1);
    expect(keys.keyFor(1)).toBe(a);                 // a retry of alert 1 reuses its key
    const b = keys.keyFor(2);
    expect(b).not.toBe(a);                          // another alert never gets alert 1's key, even if the generator repeats
    keys.settle(1);
    const c = keys.keyFor(1);
    expect(c).not.toBe(a);                          // a new intent after a settled outcome gets a new key
    expect(new Set([a, b, c]).size).toBe(3);
  });
});

type Call = { fn: string; args: Record<string, unknown> | undefined; resolve: (answer: RpcAnswer) => void; reject: (error: unknown) => void };
class FakeClient {
  calls: Call[] = [];
  log: { fn: string; args: Record<string, unknown> | undefined }[] = [];
  rpc(fn: string, args?: Record<string, unknown>) {
    this.log.push({ fn, args });
    return new Promise<RpcAnswer>((resolve, reject) => { this.calls.push({ fn, args, resolve, reject }); });
  }
  take(fn: string) {
    const index = this.calls.findIndex((call) => call.fn === fn);
    if (index < 0) throw new Error(`no pending ${fn}; pending: ${this.calls.map((c) => c.fn).join(", ") || "none"}`);
    return this.calls.splice(index, 1)[0];
  }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const ok = (data: unknown): RpcAnswer => ({ data, error: null });
const err = (code: string, message = "Synthetic error"): RpcAnswer => ({ data: null, error: { code, message } });
const RECIPIENT = { recipient_configured: true, is_recipient: true, open_count: 2 };
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";

async function recipient() {
  const client = new FakeClient();
  let changes = 0;
  let k = 0;
  const controller = new OperatorAlertsController(client, () => { changes++; }, () => `key-${++k}`);
  controller.setOwner(A);
  await settle();
  client.take("admin_operations_alert_status").resolve(ok(RECIPIENT));
  await settle();
  client.take("admin_operations_alerts").resolve(ok({ checked_at: T, items: [WEBHOOK, SLA], next_before_id: null }));
  await settle();
  return { client, controller, changes: () => changes };
}

describe("controller", () => {
  it("loads status then the list for the recipient, and never calls the list for anyone else", async () => {
    const { client, controller } = await recipient();
    expect(controller.getSnapshot().list.items.map((item) => item.id)).toEqual([2164, 1053]);
    expect(client.log.map((entry) => entry.fn)).toEqual(["admin_operations_alert_status", "admin_operations_alerts"]);
    expect(client.log[1].args).toEqual({ p_state: "open", p_before_id: null, p_limit: 50 });

    const other = new FakeClient();
    const c2 = new OperatorAlertsController(other);
    c2.setOwner(B);
    await settle();
    other.take("admin_operations_alert_status").resolve(ok({ recipient_configured: true, is_recipient: false }));
    await settle();
    expect(other.log.map((entry) => entry.fn)).toEqual(["admin_operations_alert_status"]);
    expect(c2.getSnapshot().status.data).toEqual({ recipientConfigured: true, isRecipient: false });
  });

  it("maps a lost answer to unknown (never failed, never acknowledged), retries with the same key, and settles it", async () => {
    const { client, controller, changes } = await recipient();
    const first = controller.acknowledge(1053);
    expect(controller.getSnapshot().acks[1053]).toEqual({ phase: "pending" });
    client.take("admin_acknowledge_operations_alert").reject(new Error("Failed to fetch"));
    expect(await first).toBe("unknown");
    expect(controller.getSnapshot().acks[1053]).toEqual({ phase: "unknown", message: "Failed to fetch" });
    expect(controller.getSnapshot().list.items.find((item) => item.id === 1053)?.acknowledgement).toBeNull();
    expect(controller.pendingKey(1053)).toBe("key-1");

    const retry = controller.acknowledge(1053);
    const call = client.take("admin_acknowledge_operations_alert");
    expect(call.args).toEqual({ p_alert_id: 1053, p_ack_key: "key-1" });  // the same key for the same alert
    call.resolve(ok({ alert_id: 1053, state: "acknowledged", acknowledged_at: T, by_you: true, replayed: true, already_acknowledged: false }));
    expect(await retry).toBe("done");
    expect(controller.getSnapshot().list.items.find((item) => item.id === 1053)?.acknowledgement).toEqual({ acknowledgedAt: T, byYou: true });
    expect(controller.pendingKey(1053)).toBeNull();
    expect(changes()).toBe(1);
    // The first attempt committed; only its answer was lost. The count is read from the server, not computed.
    expect(controller.getSnapshot().status.data).toMatchObject({ openCount: 2 });
    client.take("admin_operations_alert_status").resolve(ok({ ...RECIPIENT, open_count: 1 }));
    await settle();
    expect(controller.getSnapshot().status).toMatchObject({ status: "ready", count: "current", data: { openCount: 1 } });
    expect(controller.getSnapshot().acks[1053]).toEqual({ phase: "done", result: { alertId: 1053, acknowledgedAt: T, byYou: true, replayed: true, alreadyAcknowledged: false } });
    expect(client.log.filter((entry) => entry.fn === "admin_operations_alerts")).toHaveLength(1); // the list is not reloaded

    const other = controller.acknowledge(2164);
    const otherCall = client.take("admin_acknowledge_operations_alert");
    expect(otherCall.args?.p_ack_key).not.toBe("key-1");                 // never another alert's key
    otherCall.resolve(ok({ alert_id: 2164, state: "acknowledged", acknowledged_at: T, by_you: true, replayed: false, already_acknowledged: false }));
    await other;
    client.take("admin_operations_alert_status").resolve(ok({ ...RECIPIENT, open_count: 0 }));
    await settle();
    expect(controller.getSnapshot().status.data).toMatchObject({ openCount: 0 });
  });

  it("an alert acknowledged in another tab: the count is the server's, and the row says who acknowledged it", async () => {
    const { client, controller } = await recipient();
    const ack = controller.acknowledge(2164);
    client.take("admin_acknowledge_operations_alert").resolve(ok({ alert_id: 2164, state: "acknowledged", acknowledged_at: T, by_you: false, replayed: false, already_acknowledged: true }));
    expect(await ack).toBe("done");
    expect(controller.getSnapshot().list.items.find((item) => item.id === 2164)?.acknowledgement).toEqual({ acknowledgedAt: T, byYou: false });
    // The other tab's acknowledgement already lowered the server's count; nothing is subtracted here.
    client.take("admin_operations_alert_status").resolve(ok({ ...RECIPIENT, open_count: 1 }));
    await settle();
    expect(controller.getSnapshot().status.data).toMatchObject({ openCount: 1 });
  });

  it("delayed status reads: the latest issued read governs, whichever answers first", async () => {
    for (const order of ["older answers last", "older answers first"] as const) {
      const { client, controller } = await recipient();
      const refresh = controller.loadAll();                               // issued before the acknowledgement commits
      const olderRead = client.take("admin_operations_alert_status");
      const ack = controller.acknowledge(1053);
      client.take("admin_acknowledge_operations_alert").resolve(ok({ alert_id: 1053, state: "acknowledged", acknowledged_at: T, by_you: true, replayed: false, already_acknowledged: false }));
      await ack;
      const newerRead = client.take("admin_operations_alert_status");
      if (order === "older answers last") {
        newerRead.resolve(ok({ ...RECIPIENT, open_count: 1 }));
        await settle();
        olderRead.resolve(ok({ ...RECIPIENT, open_count: 2 }));
      } else {
        olderRead.resolve(ok({ ...RECIPIENT, open_count: 2 }));
        await settle();
        expect(controller.getSnapshot().status.data).toMatchObject({ openCount: 2 }); // the older answer is never applied
        newerRead.resolve(ok({ ...RECIPIENT, open_count: 1 }));
      }
      await settle();
      expect(controller.getSnapshot().status.data, order).toMatchObject({ openCount: 1 });
      // The refresh the operator asked for still reloads the list, after the governing status answer.
      client.take("admin_operations_alerts").resolve(ok({ checked_at: T, items: [WEBHOOK, SLA], next_before_id: null }));
      await refresh;
      await settle();
      expect(controller.getSnapshot().list.status).toBe("ready");
      expect(controller.getSnapshot().acks[1053]?.phase).toBe("done");
    }
  });

  it("a reconciling read after an account change is discarded", async () => {
    const { client, controller } = await recipient();
    const ack = controller.acknowledge(1053);
    client.take("admin_acknowledge_operations_alert").resolve(ok({ alert_id: 1053, state: "acknowledged", acknowledged_at: T, by_you: true, replayed: false, already_acknowledged: false }));
    await ack;
    const reconcile = client.take("admin_operations_alert_status");
    controller.setOwner(B);
    reconcile.resolve(ok({ ...RECIPIENT, open_count: 7 }));
    await settle();
    expect(controller.getSnapshot().owner).toBe(B);
    expect(controller.getSnapshot().status).toMatchObject({ status: "loading", data: null });
    client.take("admin_operations_alert_status").resolve(ok({ recipient_configured: true, is_recipient: false }));
    await settle();
    expect(controller.getSnapshot().status.data).toEqual({ recipientConfigured: true, isRecipient: false });

    // A sign-out issues no read of its own, so only the account guard keeps the old answer out.
    const second = await recipient();
    const ack2 = second.controller.acknowledge(1053);
    second.client.take("admin_acknowledge_operations_alert").resolve(ok({ alert_id: 1053, state: "acknowledged", acknowledged_at: T, by_you: true, replayed: false, already_acknowledged: false }));
    await ack2;
    const late = second.client.take("admin_operations_alert_status");
    second.controller.setOwner(null);
    late.resolve(ok({ ...RECIPIENT, open_count: 7 }));
    await settle();
    expect(second.controller.getSnapshot()).toMatchObject({ owner: null, status: { status: "loading", data: null } });
  });

  it("a failed reconciling read keeps the page, the row's outcome and the list, and marks the count stale", async () => {
    for (const failure of [err("57014", "canceling statement due to statement timeout"), ok({ recipient_configured: true, is_recipient: true })]) {
      const { client, controller } = await recipient();
      const ack = controller.acknowledge(1053);
      client.take("admin_acknowledge_operations_alert").resolve(ok({ alert_id: 1053, state: "acknowledged", acknowledged_at: T, by_you: true, replayed: true, already_acknowledged: false }));
      await ack;
      const before = controller.getSnapshot();
      client.take("admin_operations_alert_status").resolve(failure);
      await settle();
      const after = controller.getSnapshot();
      expect(after.status).toMatchObject({ status: "ready", count: "stale", data: { openCount: 2 } });
      expect(after.acks).toBe(before.acks);                                // feedback (and so focus) untouched
      expect(after.list).toBe(before.list);
      // The next successful read clears it.
      void controller.refreshStatus();
      client.take("admin_operations_alert_status").resolve(ok({ ...RECIPIENT, open_count: 1 }));
      await settle();
      expect(controller.getSnapshot().status).toMatchObject({ count: "current", data: { openCount: 1 } });
    }
  });

  it("maps P0002 on a retry to no longer shown, and a timeout code to unknown", async () => {
    const { client, controller } = await recipient();
    const first = controller.acknowledge(1053);
    client.take("admin_acknowledge_operations_alert").resolve(err("57014", "canceling statement due to statement timeout"));
    expect(await first).toBe("unknown");
    const retry = controller.acknowledge(1053);
    client.take("admin_acknowledge_operations_alert").resolve(err("P0002", "No such alert is shown"));
    expect(await retry).toBe("gone");
    expect(controller.getSnapshot().acks[1053]).toEqual({ phase: "gone", afterUnknown: true }); // the first attempt may have committed
    expect(controller.pendingKey(1053)).toBeNull();
    client.take("admin_operations_alert_status").resolve(ok({ ...RECIPIENT, open_count: 1 }));
    await settle();
    expect(controller.getSnapshot().status.data).toMatchObject({ openCount: 1 });

    const fresh = controller.acknowledge(2164);
    client.take("admin_acknowledge_operations_alert").resolve(err("P0002", "No such alert is shown"));
    expect(await fresh).toBe("gone");
    expect(controller.getSnapshot().acks[2164]).toEqual({ phase: "gone", afterUnknown: false });

    const refusedAfter = controller.acknowledge(9);
    client.take("admin_acknowledge_operations_alert").reject(new Error("Failed to fetch"));
    await refusedAfter;
    const refusedRetry = controller.acknowledge(9);
    client.take("admin_acknowledge_operations_alert").resolve(err("42501", "Admin access required"));
    expect(await refusedRetry).toBe("refused");
    expect(controller.getSnapshot().acks[9]).toEqual({ phase: "refused", message: "Admin access required", afterUnknown: true });
  });

  it("an unreadable success is unknown, not acknowledged", async () => {
    const { client, controller } = await recipient();
    const first = controller.acknowledge(1053);
    client.take("admin_acknowledge_operations_alert").resolve(ok({ alert_id: 1053, state: "acknowledged" }));
    expect(await first).toBe("unknown");
    expect(controller.pendingKey(1053)).toBe("key-1");
  });

  it("discards answers after an account change and drops pending keys", async () => {
    const { client, controller } = await recipient();
    const pending = controller.acknowledge(1053);
    controller.setOwner(B);
    client.take("admin_acknowledge_operations_alert").resolve(ok({ alert_id: 1053, state: "acknowledged", acknowledged_at: T, by_you: true, replayed: false, already_acknowledged: false }));
    expect(await pending).toBe("stale");
    expect(controller.getSnapshot().owner).toBe(B);
    expect(controller.getSnapshot().acks).toEqual({});
    expect(controller.pendingKey(1053)).toBeNull();
  });

  it("runs the webhook check only when asked; says the list was reloaded only after that read succeeds", async () => {
    const { client, controller } = await recipient();
    expect(client.log.some((entry) => entry.fn === "admin_check_webhook_alerts")).toBe(false);
    const run = controller.check();
    const call = client.take("admin_check_webhook_alerts");
    expect(call.args).toEqual({ p_limit: 200 });
    call.reject(new Error("Failed to fetch"));
    await settle();
    expect(controller.getSnapshot().check).toMatchObject({ phase: "unknown", message: "Failed to fetch", reload: "pending" });
    client.take("admin_operations_alert_status").resolve(ok(RECIPIENT));
    await settle();
    expect(controller.getSnapshot().check).toMatchObject({ reload: "pending" });    // status read, list not yet
    client.take("admin_operations_alerts").resolve(ok({ checked_at: T, items: [], next_before_id: null }));
    await run;
    expect(controller.getSnapshot().list.items).toEqual([]);
    expect(controller.getSnapshot().check).toMatchObject({ phase: "unknown", reload: "done" });
  });

  it("a failed list read after a check: reload failed, then a later successful read settles it", async () => {
    const { client, controller } = await recipient();
    const run = controller.check();
    client.take("admin_check_webhook_alerts").resolve(ok({ evaluated_at: T, listed: 1, created: 1, already_alerted: 0, over_limit: 0, excluded: 0 }));
    await settle();
    const id = (controller.getSnapshot().check as { id: number }).id;
    client.take("admin_operations_alert_status").resolve(ok(RECIPIENT));
    await settle();
    client.take("admin_operations_alerts").resolve(err("57014", "canceling statement due to statement timeout"));
    await run;
    expect(controller.getSnapshot().check).toMatchObject({ phase: "done", reload: "failed", id });
    const again = controller.loadList();
    client.take("admin_operations_alerts").resolve(ok({ checked_at: T, items: [WEBHOOK], next_before_id: null }));
    await again;
    expect(controller.getSnapshot().check).toMatchObject({ phase: "done", reload: "done", id }); // same outcome: focus does not move again

    // A failed status read during the reload means no list was read.
    const second = controller.check();
    client.take("admin_check_webhook_alerts").reject(new Error("Failed to fetch"));
    await settle();
    client.take("admin_operations_alert_status").resolve(err("08006", "connection failure"));
    await second;
    expect(controller.getSnapshot().check).toMatchObject({ phase: "unknown", reload: "failed" });
    expect((controller.getSnapshot().check as { id: number }).id).toBe(id + 1);
  });

  it("a list read issued before the check answered never counts as the reload", async () => {
    const { client, controller } = await recipient();
    const filter = controller.loadList("all");                        // issued while the check is pending
    const run = controller.check();
    const checkCall = client.take("admin_check_webhook_alerts");
    const early = client.take("admin_operations_alerts");
    checkCall.reject(new Error("Failed to fetch"));
    await settle();
    early.resolve(ok({ checked_at: T, items: [SLA], next_before_id: null }));
    await filter;
    expect(controller.getSnapshot().check).toMatchObject({ phase: "unknown", reload: "pending" });
    client.take("admin_operations_alert_status").resolve(ok(RECIPIENT));
    await settle();
    client.take("admin_operations_alerts").resolve(ok({ checked_at: T, items: [WEBHOOK, SLA], next_before_id: null }));
    await run;
    expect(controller.getSnapshot().check).toMatchObject({ reload: "done" });
  });
});
