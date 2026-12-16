// TRACE-172 (DEC-2026-088, DEC-2026-089): one payment for a multi-service plan, taken after every
// provider has confirmed. The database decides what can be paid (money_prepare_plan_checkout);
// this module only turns its advisory answer into what the homeowner reads.

export type PlanServiceState =
  | "removed"
  | "per_visit"
  | "paid"
  | "quote_needs_answer"
  | "waiting_provider"
  | "confirming_price"
  | "separate_checkout"
  | "ready";

export type PlanService = { requestId: string; serviceType: string; state: PlanServiceState; amount: number | null };

export type PlanPayment = {
  planId: string;
  services: PlanService[];
  activated: boolean;
  /** Cents, across the services that are ready to pay. */
  total: number;
  payable: boolean;
  checkoutStatus: string | null;
};

const STATES: readonly PlanServiceState[] = ["removed", "per_visit", "paid", "quote_needs_answer", "waiting_provider", "confirming_price", "separate_checkout", "ready"];
const WAITING: readonly PlanServiceState[] = ["quote_needs_answer", "waiting_provider", "confirming_price", "separate_checkout"];

function cents(value: unknown): number | null {
  const amount = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return typeof amount === "number" && Number.isSafeInteger(amount) && amount >= 0 ? amount : null;
}

/** Anything malformed is treated as "no plan payment to show". */
export function parsePlanPayment(value: unknown): PlanPayment | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.plan_id !== "string" || !Array.isArray(record.services)) return null;
  const services: PlanService[] = [];
  for (const item of record.services) {
    const row = item as Record<string, unknown> | null;
    if (!row || typeof row.request_id !== "string" || typeof row.service_type !== "string") return null;
    if (!STATES.includes(row.state as PlanServiceState)) return null;
    services.push({ requestId: row.request_id, serviceType: row.service_type, state: row.state as PlanServiceState, amount: cents(row.amount) });
  }
  const total = cents(record.total);
  if (total == null) return null;
  return {
    planId: record.plan_id,
    services,
    activated: record.activated === true,
    total,
    payable: record.payable === true,
    checkoutStatus: typeof record.checkout_status === "string" ? record.checkout_status : null,
  };
}

export function planServiceLabel(state: PlanServiceState): string {
  switch (state) {
    case "removed": return "Removed from this plan";
    case "per_visit": return "Paid visit by visit";
    case "paid": return "Paid";
    case "quote_needs_answer": return "Quote needs your answer";
    case "waiting_provider": return "Waiting for a provider to confirm";
    case "confirming_price": return "Mercurius is confirming the price";
    case "separate_checkout": return "A separate checkout is open";
    case "ready": return "Confirmed";
  }
}

export type PlanPaymentView =
  | { kind: "pay"; total: number; count: number }
  | { kind: "single"; requestId: string; serviceType: string }
  | { kind: "checking" }
  | { kind: "paid" }
  | { kind: "waiting"; canRemove: boolean };

/**
 * What the plan panel offers. Null when there is nothing to say: plan checkout is not activated,
 * or fewer than two services of the plan are paid once (recurring services are paid per visit).
 */
export function planPaymentView(plan: PlanPayment | null): PlanPaymentView | null {
  if (!plan?.activated) return null;
  const members = plan.services.filter((service) => service.state !== "per_visit");
  if (members.length < 2) return null;
  const remaining = members.filter((service) => service.state !== "removed");
  if (remaining.length === 0) return null;
  // A payment that needs checking outranks everything: paying again could charge twice.
  if (plan.checkoutStatus === "reconcile") return { kind: "checking" };
  if (remaining.every((service) => service.state === "paid")) return { kind: "paid" };
  const ready = remaining.filter((service) => service.state === "ready");
  const waiting = remaining.filter((service) => WAITING.includes(service.state));
  if (plan.payable && ready.length >= 2) return { kind: "pay", total: plan.total, count: ready.length };
  // DEC-2026-089 a: with the others removed or already paid, the one service left is paid on its own.
  if (waiting.length === 0 && ready.length === 1) return { kind: "single", requestId: ready[0].requestId, serviceType: ready[0].serviceType };
  // DEC-2026-089 a: a service no provider has confirmed can be removed so the rest can be paid.
  return { kind: "waiting", canRemove: waiting.some((service) => service.state === "waiting_provider") && remaining.length - 1 >= 1 };
}

export type PlanToPay = { planId: string; requestId: string; total: number; services: number };

export function parsePlansToPay(value: unknown): PlanToPay[] {
  if (!Array.isArray(value)) return [];
  const plans: PlanToPay[] = [];
  for (const item of value) {
    const row = item as Record<string, unknown> | null;
    const total = cents(row?.total);
    const services = cents(row?.services);
    if (!row || typeof row.plan_id !== "string" || typeof row.request_id !== "string" || total == null || services == null || services < 2) continue;
    plans.push({ planId: row.plan_id, requestId: row.request_id, total, services });
  }
  return plans;
}

/** Only Stripe's hosted checkout is accepted as a place to send the homeowner. */
export function stripeCheckoutUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "checkout.stripe.com" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

/** Plan amounts always show cents, so a list of services lines up. */
export function planMoney(cents: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
}
