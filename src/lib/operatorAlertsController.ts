// Phase 7 O2 (TRACE-162): state for /admin/alerts. Every read, acknowledgement and webhook check is
// bound to the signed-in account it was started for (as 7.5E F-1 and 7.5F-2): changing the owner
// starts a new epoch, resets the state, drops every pending acknowledgement key and discards answers
// for the old epoch.
//
// Opening, refreshing, filtering and paging call only the status and list readbacks, which record
// nothing. An acknowledgement starts only from acknowledge() (its button), and the webhook check only
// from check() ("Check webhook failures"). A non-recipient never calls the list. There is no polling.

import {
  ALERT_PAGE_SIZE,
  type AckResult,
  AckKeys,
  type Alert,
  type AlertState,
  type AlertStatus,
  type CheckResult,
  WEBHOOK_CHECK_LIMIT,
  classifyAckError,
  classifyCheckError,
  parseAckResult,
  parseAlertPage,
  parseCheckResult,
  parseStatus,
  readError,
} from "@/lib/operatorAlerts";

export type RpcAnswer = { data: unknown; error: unknown };
export type AlertsClient = { rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<RpcAnswer> };
export type ReadStatus = "loading" | "ready" | "error" | "denied";

export type AckState =
  | { phase: "pending" }
  | { phase: "done"; result: AckResult }
  | { phase: "unknown"; message: string }
  | { phase: "gone" }
  | { phase: "refused"; message: string };

export type CheckState =
  | { phase: "idle" }
  | { phase: "pending" }
  | { phase: "done"; result: CheckResult }
  | { phase: "refused"; message: string }
  | { phase: "unknown"; message: string };

export type AlertsPageState = {
  owner: string | null;
  status: { status: ReadStatus; data: AlertStatus | null; message: string | null };
  list: { status: ReadStatus | "idle"; state: AlertState; items: Alert[]; nextBeforeId: number | null; loadingMore: boolean; moreFailed: boolean; message: string | null };
  acks: Record<number, AckState>;
  check: CheckState;
};

export function initialAlertsPageState(owner: string | null): AlertsPageState {
  return {
    owner,
    status: { status: "loading", data: null, message: null },
    list: { status: "idle", state: "open", items: [], nextBeforeId: null, loadingMore: false, moreFailed: false, message: null },
    acks: {},
    check: { phase: "idle" },
  };
}

const UNREADABLE = "The answer couldn’t be read.";
const NO_ANSWER = "No answer was received";

async function call(client: AlertsClient, fn: string, args?: Record<string, unknown>): Promise<RpcAnswer> {
  try {
    return await client.rpc(fn, args);
  } catch (caught) {
    // A thrown request is a lost answer, never a refusal.
    return { data: null, error: { message: caught instanceof Error && caught.message ? caught.message : NO_ANSWER } };
  }
}

function readFailure(error: unknown): { status: ReadStatus; message: string } {
  const { code, message } = readError(error);
  if (code === "42501") return { status: "denied", message };
  return { status: "error", message: code ? `${message.replace(/[.\s]+$/, "")} (${code})` : message };
}

export class OperatorAlertsController {
  private state: AlertsPageState = initialAlertsPageState(null);
  private readonly listeners = new Set<() => void>();
  private readonly keys: AckKeys;
  private epoch = 0;
  private statusSeq = 0;
  private listSeq = 0;

  constructor(private readonly client: AlertsClient, private readonly onChange: () => void = () => undefined, newKey?: () => string) {
    this.keys = new AckKeys(newKey);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  getSnapshot = () => this.state;

  private update(patch: Partial<AlertsPageState> | ((state: AlertsPageState) => Partial<AlertsPageState>)) {
    const next = typeof patch === "function" ? patch(this.state) : patch;
    this.state = { ...this.state, ...next };
    for (const listener of this.listeners) listener();
  }

  /** The key a retry of this alert would reuse (tests and diagnostics); null when none is pending. */
  pendingKey(alertId: number) { return this.keys.pending(alertId); }

  setOwner(owner: string | null) {
    if (owner === this.state.owner && this.epoch > 0) return;
    this.epoch++;
    this.keys.clear();
    this.state = initialAlertsPageState(owner);
    for (const listener of this.listeners) listener();
    if (owner) void this.loadAll();
  }

  /** Status first; the list only for the recipient. Records nothing. */
  async loadAll() {
    const epoch = this.epoch;
    const seq = ++this.statusSeq;
    this.update((s) => ({ status: { ...s.status, status: "loading", message: null } }));
    const answer = await call(this.client, "admin_operations_alert_status");
    if (epoch !== this.epoch || seq !== this.statusSeq) return;
    if (answer.error) {
      const failure = readFailure(answer.error);
      this.update({ status: { status: failure.status, data: null, message: failure.message } });
      return;
    }
    const data = parseStatus(answer.data);
    if (!data) {
      this.update({ status: { status: "error", data: null, message: UNREADABLE } });
      return;
    }
    this.update({ status: { status: "ready", data, message: null } });
    if (data.isRecipient) await this.loadList(this.state.list.state);
    else this.update((s) => ({ list: { ...s.list, status: "idle", items: [], nextBeforeId: null } }));
  }

  async loadList(state: AlertState = this.state.list.state) {
    const epoch = this.epoch;
    const seq = ++this.listSeq;
    this.update((s) => ({ list: { ...s.list, status: "loading", state, items: [], nextBeforeId: null, moreFailed: false, loadingMore: false, message: null } }));
    const answer = await call(this.client, "admin_operations_alerts", { p_state: state, p_before_id: null, p_limit: ALERT_PAGE_SIZE });
    if (epoch !== this.epoch || seq !== this.listSeq) return;
    if (answer.error) {
      const failure = readFailure(answer.error);
      this.update((s) => ({ list: { ...s.list, status: failure.status, message: failure.message } }));
      return;
    }
    const page = parseAlertPage(answer.data);
    if (!page) {
      this.update((s) => ({ list: { ...s.list, status: "error", message: UNREADABLE } }));
      return;
    }
    this.update((s) => ({ list: { ...s.list, status: "ready", items: page.items, nextBeforeId: page.nextBeforeId } }));
  }

  async loadOlder(): Promise<{ added: number; firstId: number | null } | null> {
    const { list } = this.state;
    if (list.status !== "ready" || list.nextBeforeId === null || list.loadingMore) return null;
    const epoch = this.epoch;
    const seq = this.listSeq;
    this.update((s) => ({ list: { ...s.list, loadingMore: true, moreFailed: false } }));
    const answer = await call(this.client, "admin_operations_alerts", { p_state: list.state, p_before_id: list.nextBeforeId, p_limit: ALERT_PAGE_SIZE });
    if (epoch !== this.epoch || seq !== this.listSeq) return null;
    const page = answer.error ? null : parseAlertPage(answer.data);
    if (!page) {
      this.update((s) => ({ list: { ...s.list, loadingMore: false, moreFailed: true } }));
      return null;
    }
    const known = new Set(this.state.list.items.map((item) => item.id));
    const fresh = page.items.filter((item) => !known.has(item.id));
    this.update((s) => ({ list: { ...s.list, loadingMore: false, items: [...s.list.items, ...fresh], nextBeforeId: page.nextBeforeId } }));
    return { added: fresh.length, firstId: fresh[0]?.id ?? null };
  }

  private setAck(alertId: number, ack: AckState) {
    this.update((s) => ({ acks: { ...s.acks, [alertId]: ack } }));
  }

  /** One explicit acknowledgement. A retry after an unknown outcome reuses this alert's key. */
  async acknowledge(alertId: number): Promise<AckState["phase"] | "stale" | "busy"> {
    if (this.state.acks[alertId]?.phase === "pending") return "busy";
    const epoch = this.epoch;
    const key = this.keys.keyFor(alertId);
    this.setAck(alertId, { phase: "pending" });
    const answer = await call(this.client, "admin_acknowledge_operations_alert", { p_alert_id: alertId, p_ack_key: key });
    if (epoch !== this.epoch) return "stale";
    if (!answer.error) {
      const result = parseAckResult(answer.data, alertId);
      if (!result) {
        this.setAck(alertId, { phase: "unknown", message: UNREADABLE });
        return "unknown";
      }
      this.keys.settle(alertId);
      this.setAck(alertId, { phase: "done", result });
      this.update((s) => ({
        list: { ...s.list, items: s.list.items.map((item) => item.id === alertId
          ? { ...item, acknowledgement: { acknowledgedAt: result.acknowledgedAt, byYou: result.byYou } } : item) },
        status: s.status.data?.isRecipient && !result.replayed
          ? { ...s.status, data: { ...s.status.data, openCount: Math.max(0, s.status.data.openCount - 1) } } : s.status,
      }));
      this.onChange();
      return "done";
    }
    const failure = classifyAckError(answer.error);
    if (failure.kind === "unknown") {
      this.setAck(alertId, { phase: "unknown", message: failure.message });
      return "unknown";
    }
    this.keys.settle(alertId);
    this.setAck(alertId, failure.kind === "gone" ? { phase: "gone" } : { phase: "refused", message: failure.message });
    if (failure.kind === "gone") this.onChange();
    return failure.kind;
  }

  /** "Check webhook failures": a new check of current state each time (R-3). */
  async check() {
    if (this.state.check.phase === "pending") return;
    const epoch = this.epoch;
    this.update({ check: { phase: "pending" } });
    const answer = await call(this.client, "admin_check_webhook_alerts", { p_limit: WEBHOOK_CHECK_LIMIT });
    if (epoch !== this.epoch) return;
    if (!answer.error) {
      const result = parseCheckResult(answer.data);
      this.update({ check: result ? { phase: "done", result } : { phase: "unknown", message: UNREADABLE } });
    } else {
      const failure = classifyCheckError(answer.error);
      this.update({ check: failure.kind === "refused" ? { phase: "refused", message: failure.message } : { phase: "unknown", message: failure.message } });
    }
    this.onChange();
    await this.loadAll();
  }
}
