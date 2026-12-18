// TRACE-172 (DEC-2026-088, DEC-2026-089): what the homeowner is offered for a plan's one payment.
import { describe, expect, it } from "vitest";
import { parsePlanPayment, parsePlansToPay, planPaymentView, planServiceLabel, stripeCheckoutUrl } from "@/lib/planPayment";

const service = (n: number, state: string, amount: number | null = null) => ({ request_id: `r${n}`, service_type: `Service ${n}`, state, amount });
const plan = (services: unknown[], extra: Record<string, unknown> = {}) => parsePlanPayment({
  plan_id: "p1", services, activated: true, total: 0, payable: false, checkout_status: null, ...extra,
});

describe("plan payment view", () => {
  it("shows nothing until plan checkout is activated", () => {
    expect(planPaymentView(plan([service(1, "ready", 10000), service(2, "ready", 5000)], { activated: false, payable: false, total: 15000 }))).toBeNull();
    expect(planPaymentView(null)).toBeNull();
  });

  it("shows nothing for a single service, or when only one service is paid once", () => {
    expect(planPaymentView(plan([service(1, "ready", 10000)]))).toBeNull();
    expect(planPaymentView(plan([service(1, "ready", 10000), service(2, "per_visit")]))).toBeNull();
  });

  it("offers one payment when every provider has confirmed", () => {
    expect(planPaymentView(plan([service(1, "ready", 10000), service(2, "ready", 5000)], { payable: true, total: 15000 })))
      .toEqual({ kind: "pay", total: 15000, count: 2 });
  });

  it("waits while any service is unconfirmed, and says a stuck service can be removed (DEC-2026-089 a, b)", () => {
    expect(planPaymentView(plan([service(1, "ready", 10000), service(2, "waiting_provider")]))).toEqual({ kind: "waiting", canRemove: true });
    expect(planPaymentView(plan([service(1, "ready", 10000), service(2, "quote_needs_answer")]))).toEqual({ kind: "waiting", canRemove: false });
    // The server's answer wins: ready services alone do not make the plan payable.
    expect(planPaymentView(plan([service(1, "ready", 10000), service(2, "ready", 5000)], { payable: false, total: 15000 }))).toEqual({ kind: "waiting", canRemove: false });
  });

  it("pays the one service left on its own after the others are removed or paid", () => {
    expect(planPaymentView(plan([service(1, "ready", 10000), service(2, "removed")]))).toEqual({ kind: "single", requestId: "r1", serviceType: "Service 1" });
    expect(planPaymentView(plan([service(1, "paid", 10000), service(2, "ready", 5000)]))).toEqual({ kind: "single", requestId: "r2", serviceType: "Service 2" });
  });

  it("never offers payment while a plan payment is being checked", () => {
    expect(planPaymentView(plan([service(1, "ready", 10000), service(2, "ready", 5000)], { payable: true, total: 15000, checkout_status: "reconcile" }))).toEqual({ kind: "checking" });
  });

  it("reports a paid plan, ignoring removed services", () => {
    expect(planPaymentView(plan([service(1, "paid", 10000), service(2, "paid", 5000), service(3, "removed")], { checkout_status: "captured" }))).toEqual({ kind: "paid" });
    expect(planPaymentView(plan([service(1, "removed"), service(2, "removed")]))).toBeNull();
  });
});

describe("plan payment parsing", () => {
  it("rejects malformed answers instead of guessing", () => {
    expect(parsePlanPayment(null)).toBeNull();
    expect(parsePlanPayment({ plan_id: "p", services: [service(1, "surprise")], total: 0 })).toBeNull();
    expect(parsePlanPayment({ plan_id: "p", services: [], total: -1 })).toBeNull();
    expect(parsePlanPayment({ plan_id: "p", services: [], total: 1.5 })).toBeNull();
  });

  it("requires activated and payable to be literally true", () => {
    const parsed = parsePlanPayment({ plan_id: "p", services: [], total: 0, activated: "true", payable: 1 });
    expect(parsed).toMatchObject({ activated: false, payable: false });
  });

  it("keeps only complete plans from the dashboard list", () => {
    expect(parsePlansToPay([{ plan_id: "p", request_id: "r", total: 15000, services: 2 }, { plan_id: "q", request_id: null, total: 1, services: 2 }, { plan_id: "s", request_id: "r", total: 1, services: 1 }]))
      .toEqual([{ planId: "p", requestId: "r", total: 15000, services: 2 }]);
    expect(parsePlansToPay({})).toEqual([]);
  });

  it("labels every state in plain words", () => {
    for (const state of ["removed", "per_visit", "paid", "quote_needs_answer", "waiting_provider", "confirming_price", "separate_checkout", "ready"] as const) {
      expect(planServiceLabel(state)).not.toMatch(/_/);
    }
  });

  it("accepts only Stripe's hosted checkout as a destination", () => {
    expect(stripeCheckoutUrl("https://checkout.stripe.com/c/pay/cs_test_1")).toBe("https://checkout.stripe.com/c/pay/cs_test_1");
    expect(stripeCheckoutUrl("https://checkout.stripe.com.evil.example/c")).toBeNull();
    expect(stripeCheckoutUrl("http://checkout.stripe.com/c")).toBeNull();
    expect(stripeCheckoutUrl("https://user@checkout.stripe.com/c")).toBeNull();
    expect(stripeCheckoutUrl("javascript:alert(1)")).toBeNull();
    expect(stripeCheckoutUrl(undefined)).toBeNull();
  });
});
