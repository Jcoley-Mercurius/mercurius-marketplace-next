import { describe, expect, it } from "vitest";
import { bankTransition, canRetryBank, captureJournal, checkout, commercial, earningsJournal, fee, payoutEligibility, planCheckout, processorCostJournal, refundJournal, retained, type CheckoutAttempt, type CommercialTerms, type PlanCheckoutAttempt } from "../../supabase/functions/_shared/money";
import { acceptMoneyEvent, normalizeMoneyEvent } from "../../supabase/functions/_shared/moneyWebhook";

const terms: CommercialTerms = { service: 10000, addons: 2000, discount: 2000, adjustment: -1000, tax: 630, tip: 2000, deposit: 3000, currency: "usd", sourceVersion: "synthetic-offering-v1", policyVersion: "CFG-005", taxEvidence: "synthetic-tax-calculation", promotionTerms: "synthetic-approved-terms", commissionRateBps: 1500 };
// A snapshot stamped before DEC-2026-067 (15%); the pilot standard (10%) is covered below.
describe("commercial and ledger policy", () => {
  it("charges Mercurius subtotal plus separate tax/tip, with no second fee on a deposit", () => {
    expect(commercial(terms)).toMatchObject({ subtotal: 9000, total: 11630, platformFee: 1350, providerPayable: 9650 });
    expect(captureJournal(3000)).toEqual([{ account: "stripe_clearing", debit: 3000, credit: 0 }, { account: "customer_advance", debit: 0, credit: 3000 }]);
    expect(earningsJournal({ service: 9000, tax: 630, tip: 2000 }, 1500).find(x => x.account === "provider_payable")?.credit).toBe(9650);
  });
  it("uses cumulative retained fee rounding across small partial refunds", () => {
    expect(fee(10, 1500)).toBe(2);
    const first = refundJournal({ service: 10, tax: 0, tip: 0 }, { service: 1, tax: 0, tip: 0 }, 1500);
    expect(first.find(x => x.account === "platform_revenue")?.debit).toBe(1);
    const second = refundJournal({ service: 9, tax: 0, tip: 0 }, { service: 1, tax: 0, tip: 0 }, 1500);
    expect(second.find(x => x.account === "platform_revenue")).toBeUndefined();
    expect(retained({ service: 9000, tax: 630, tip: 2000 }, { service: 4500, tax: 315, tip: 0 }, 1500)).toMatchObject({ platformFee: 675, providerPayable: 5825 });
    expect(retained({ service: 9000, tax: 630, tip: 2000 }, { service: 9000, tax: 630, tip: 2000 }, 1500).total).toBe(0);
  });
  it("keeps processor costs out of provider payable", () => {
    expect(processorCostJournal(321).map(x => x.account)).toEqual(["processor_expense", "stripe_clearing"]);
  });
  it("rejects missing policy evidence, fractional/overflow amounts and excessive refunds/deposits", () => {
    for (const patch of [{ taxEvidence: "" }, { promotionTerms: null }, { service: 0.01 }, { service: Number.MAX_SAFE_INTEGER }, { deposit: 999999 }, { discount: 999999 }]) {
      expect(() => commercial({ ...terms, ...patch })).toThrow();
    }
    expect(() => retained({ service: 1, tax: 0, tip: 0 }, { service: 2, tax: 0, tip: 0 }, 1500)).toThrow();
  });
});

describe("pilot standard commission (DEC-2026-067)", () => {
  const pilot: CommercialTerms = { ...terms, service: 10000, addons: 0, discount: 0, adjustment: 0, tax: 700, tip: 1000, deposit: 0, promotionTerms: null, commissionRateBps: 1000 };
  it("$100 service: $10 commission and $90 to the vendor before separate deductions; tax and tip excluded", () => {
    expect(commercial(pilot)).toMatchObject({ subtotal: 10000, total: 11700, platformFee: 1000, providerPayable: 10000 });
    const lines = earningsJournal({ service: 10000, tax: 700, tip: 1000 }, 1000);
    expect(lines.find(x => x.account === "platform_revenue")?.credit).toBe(1000);
    expect(lines.find(x => x.account === "provider_payable")?.credit).toBe(10000);
  });
  it("rounds half away from zero on whole cents, like PostgreSQL round()", () => {
    expect(fee(3333, 1000)).toBe(333);
    expect(fee(3335, 1000)).toBe(334);
    expect(fee(5, 1000)).toBe(1);
    expect(fee(3333, 500)).toBe(167);
    expect(fee(30, 500)).toBe(2);
  });
  it("recomputes a partial refund on the cumulative retained subtotal at the stamped rate", () => {
    expect(retained({ service: 10000, tax: 0, tip: 0 }, { service: 3333, tax: 0, tip: 0 }, 1000)).toMatchObject({ platformFee: 667, providerPayable: 6000 });
    const refund = refundJournal({ service: 10000, tax: 0, tip: 0 }, { service: 3333, tax: 0, tip: 0 }, 1000);
    expect(refund.find(x => x.account === "platform_revenue")?.debit).toBe(333);
  });
  it("keeps a historical 15% snapshot at 15% through a later refund", () => {
    expect(retained({ service: 10000, tax: 0, tip: 0 }, { service: 4000, tax: 0, tip: 0 }, 1500)).toMatchObject({ platformFee: 900, providerPayable: 5100 });
  });
  it("refuses a rate outside 0-100%", () => {
    expect(() => fee(100, -1)).toThrow("INVALID_RATE");
    expect(() => fee(100, 10001)).toThrow("INVALID_RATE");
    expect(() => fee(100, 10.5)).toThrow("INVALID_RATE");
  });
});

describe("checkout uncertainty", () => {
  const attempt: CheckoutAttempt = { id: "synthetic-attempt", snapshotId: "snapshot-v1", amount: 11630, currency: "usd", idempotencyKey: "stable-key", createdAt: "2026-09-04T00:00:00Z", expiresAt: "2026-09-04T01:00:00Z", status: "prepared", sessionId: null, url: null };
  it("concurrent commands share durable attempt and provider idempotency key", async () => {
    const keys: string[] = [];
    const store = { prepare: async () => attempt, attach: async () => {}, flag: async () => {} };
    const provider = { create: async (input: { idempotencyKey: string }) => { keys.push(input.idempotencyKey); return { id: "cs_same", url: "https://checkout.stripe.com/same" }; } };
    const results = await Promise.all(Array.from({ length: 8 }, () => checkout(store, provider, "owner", "snapshot-v1", "full", new Date("2026-09-04T00:01:00Z"))));
    expect(new Set(keys).size).toBe(1); expect(new Set(results.map(x => x.id)).size).toBe(1);
  });
  it("retries a provider success/local attachment failure with the same key", async () => {
    let failed = false; const keys: string[] = [];
    const store = { prepare: async () => attempt, attach: async () => { if (!failed) { failed = true; throw new Error("write failed"); } }, flag: async () => {} };
    const provider = { create: async (input: { idempotencyKey: string }) => { keys.push(input.idempotencyKey); return { id: "cs_same", url: "https://checkout.stripe.com/same" }; } };
    await expect(checkout(store, provider, "owner", "snapshot-v1", "full", new Date("2026-09-04T00:01:00Z"))).rejects.toThrow("write failed");
    await checkout(store, provider, "owner", "snapshot-v1", "full", new Date("2026-09-04T00:01:00Z"));
    expect(keys).toEqual(["stable-key", "stable-key"]);
  });
  it("never contacts provider for paid, expired or reconciliation attempts", async () => {
    for (const status of ["captured", "expired", "reconcile"] as const) {
      await expect(checkout({ prepare: async () => ({ ...attempt, status }), attach: async () => {}, flag: async () => {} }, { create: async () => { throw new Error("provider should not run"); } }, "owner", "snapshot-v1", "full", new Date("2026-09-04T00:01:00Z"))).rejects.not.toThrow("provider should not run");
    }
  });
});

describe("plan checkout (TRACE-172, DEC-2026-088)", () => {
  const plan: PlanCheckoutAttempt = { id: "synthetic-plan", amount: 21400, currency: "usd", idempotencyKey: "plan-key", createdAt: "2026-12-16T00:00:00Z", expiresAt: "2026-12-16T01:00:00Z", status: "prepared", sessionId: null, url: null,
    lines: [{ name: "Synthetic service 1", amount: 10700 }, { name: "Synthetic service 2", amount: 10700 }] };
  const now = new Date("2026-12-16T00:01:00Z");
  const quiet = { attach: async () => {}, flag: async () => {} };
  it("opens one session for the recorded amount, one line per service, with the plan's key", async () => {
    const inputs: unknown[] = []; const attached: string[] = [];
    const session = await planCheckout({ prepare: async () => plan, attach: async (id, sessionId) => { attached.push(`${id}:${sessionId}`); }, flag: async () => {} },
      { create: async input => { inputs.push(input); return { id: "cs_plan", url: "https://checkout.stripe.com/plan" }; } }, "owner", "request-1", now);
    expect(session).toEqual({ id: "cs_plan", url: "https://checkout.stripe.com/plan" });
    expect(inputs).toEqual([{ planCheckoutId: "synthetic-plan", amount: 21400, currency: "usd", expiresAt: plan.expiresAt, idempotencyKey: "plan-key", lines: plan.lines }]);
    expect(attached).toEqual(["synthetic-plan:cs_plan"]);
  });
  it("opens nothing when the lines do not add up to the recorded amount", async () => {
    for (const lines of [[{ name: "A", amount: 10700 }, { name: "B", amount: 10600 }], [{ name: "A", amount: 21400 }], [{ name: "A", amount: 21400 }, { name: "B", amount: 0 }]]) {
      await expect(planCheckout({ prepare: async () => ({ ...plan, lines }), ...quiet }, { create: async () => { throw new Error("provider should not run"); } }, "owner", "request-1", now))
        .rejects.toThrow("PLAN_ALLOCATION_MISMATCH");
    }
  });
  it("returns the existing session and never contacts the provider for paid, expired or unresolved plans", async () => {
    const provider = { create: async () => { throw new Error("provider should not run"); } };
    expect(await planCheckout({ prepare: async () => ({ ...plan, status: "session_created" as const, sessionId: "cs_plan", url: "https://checkout.stripe.com/plan" }), ...quiet }, provider, "owner", "request-1", now))
      .toEqual({ id: "cs_plan", url: "https://checkout.stripe.com/plan" });
    for (const status of ["captured", "expired", "reconcile"] as const) {
      await expect(planCheckout({ prepare: async () => ({ ...plan, status }), ...quiet }, provider, "owner", "request-1", now)).rejects.not.toThrow("provider should not run");
    }
  });
  it("flags a plan too close to expiry instead of opening a session", async () => {
    const flagged: string[] = [];
    await expect(planCheckout({ prepare: async () => plan, attach: async () => {}, flag: async (id, code) => { flagged.push(`${id}:${code}`); } },
      { create: async () => { throw new Error("provider should not run"); } }, "owner", "request-1", new Date("2026-12-16T00:40:00Z"))).rejects.toThrow("RECONCILIATION_REQUIRED");
    expect(flagged).toEqual(["synthetic-plan:SESSION_WINDOW_CLOSED"]);
  });
  it("maps a plan's payment and expiry to plan events, never to a single attempt", () => {
    const paid = { id: "evt_plan", type: "payment_intent.succeeded", livemode: false, data: { object: { id: "pi_plan", status: "succeeded", amount_received: 21400, currency: "usd", metadata: { money_plan_checkout_id: "plan" } } } };
    expect(normalizeMoneyEvent(paid)).toEqual({ id: "evt_plan", type: "plan_capture", payload: { plan_checkout_id: "plan", payment_id: "pi_plan", amount: 21400, currency: "usd" } });
    expect(() => normalizeMoneyEvent({ ...paid, data: { object: { ...paid.data.object, metadata: { money_plan_checkout_id: "plan", money_attempt_id: "attempt" } } } })).toThrow("AMBIGUOUS_CAPTURE");
    expect(() => normalizeMoneyEvent({ ...paid, data: { object: { ...paid.data.object, metadata: { money_plan_checkout_id: "" } } } })).toThrow();
    expect(normalizeMoneyEvent({ id: "evt_plan_expired", type: "checkout.session.expired", livemode: false, data: { object: { id: "cs_plan", status: "expired", mode: "payment", metadata: { money_plan_checkout_id: "plan" } } } }))
      .toEqual({ id: "evt_plan_expired", type: "plan_checkout_expired", payload: { plan_checkout_id: "plan", session_id: "cs_plan" } });
  });
});

describe("webhook receipts", () => {
  it("strips customer/card data and accepts capture only from a succeeded intent", () => {
    const event = { id: "evt_synthetic", type: "payment_intent.succeeded", livemode: false, data: { object: { id: "pi_synthetic", status: "succeeded", amount_received: 11630, currency: "usd", receipt_email: "synthetic@example.invalid", metadata: { money_attempt_id: "attempt" } } } };
    expect(normalizeMoneyEvent(event).payload).toEqual({ attempt_id: "attempt", payment_id: "pi_synthetic", amount: 11630, currency: "usd" });
    expect(() => normalizeMoneyEvent({ ...event, data: { object: { ...event.data.object, status: "processing" } } })).toThrow();
  });
  it("retains receipt and signals retry when processing fails", async () => {
    const order: string[] = [];
    await expect(acceptMoneyEvent({ id: "evt_synthetic", type: "capture", payload: {} }, { receive: async () => { order.push("committed"); }, process: async () => { order.push("failed"); return "failed"; } })).rejects.toThrow("WEBHOOK_RETRY_REQUIRED");
    expect(order).toEqual(["committed", "failed"]);
  });
  it("never maps old payment failures or subscription events to job rollback", () => {
    for (const type of ["payment_intent.payment_failed", "customer.subscription.deleted", "checkout.session.completed"]) {
      expect(normalizeMoneyEvent({ id: "evt_synthetic", type, livemode: false, data: { object: { id: "obj_synthetic" } } }).type).toBe("observation");
    }
  });
});

describe("weekly direct ACH eligibility and retries", () => {
  const input = { homeownerConfirmedAt: "2026-09-02T12:00:00Z", confirmationEvidence: "homeowner-event", disputed: false, chargebackOpen: false, reconciliationOpen: false, vendorEligible: true, bankAuthorizationEvidence: "private-form-ref", captured: 11630, total: 11630, payable: 9650 };
  it("starts exactly 48h after homeowner confirmation, never from vendor completion", () => {
    expect(payoutEligibility(input, new Date("2026-09-04T11:59:59.999Z")).eligible).toBe(false);
    expect(payoutEligibility(input, new Date("2026-09-04T12:00:00Z")).eligible).toBe(true);
    expect(payoutEligibility({ ...input, homeownerConfirmedAt: null }, new Date("2026-09-10")).eligible).toBe(false);
  });
  it("retains dispute, reconciliation, payment and compliance holds", () => {
    for (const patch of [{ disputed: true }, { chargebackOpen: true }, { reconciliationOpen: true }, { vendorEligible: false }, { bankAuthorizationEvidence: null }, { captured: 3000 }]) {
      expect(payoutEligibility({ ...input, ...patch }, new Date("2026-09-10")).eligible).toBe(false);
    }
  });
  it("allows retry only after evidenced bank failure/return; unknown is not failure", () => {
    expect(canRetryBank("unknown", "bank-ref")).toBe(false);
    expect(canRetryBank("settled", "bank-ref")).toBe(false);
    expect(canRetryBank("failed", null)).toBe(false);
    expect(canRetryBank("returned", "return-code")).toBe(true);
    expect(() => bankTransition("settled", "submitted", "reason")).toThrow();
    expect(bankTransition("settled", "returned", "bank-return")).toBe("returned");
  });
});
