"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { paymentFunctionError, sameOriginReviewUrl } from "@/lib/payments";
import { parsePlanPayment, planPaymentView, planServiceLabel, planMoney, stripeCheckoutUrl, type PlanPayment } from "@/lib/planPayment";
import { createClient } from "@/lib/supabase/client";

// TRACE-172 (DEC-2026-088, DEC-2026-089): services requested together are paid once, after every
// provider has confirmed. Nothing is shown until plan checkout is activated; the server decides
// what can be paid, and returning from Stripe never counts as a payment.
export function PlanPaymentPanel({ requestId, enabled }: { requestId: string; enabled: boolean }) {
  const [plan, setPlan] = useState<PlanPayment | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error: failure } = await createClient().rpc("homeowner_plan_payment", { p_request: requestId });
      // Before the migration reaches the database the function is missing: no plan payment.
      if (failure?.code === "PGRST202") { setPlan(null); setLoadError(false); return; }
      if (failure) throw failure;
      setPlan(parsePlanPayment(data));
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const view = planPaymentView(plan);
  const heading = `plan-payment-${requestId}`;
  if (loadError && !plan) {
    return <section aria-labelledby={heading} className="space-y-3 rounded-xl border p-4">
      <h3 id={heading} className="text-sm font-semibold">Plan payment</h3>
      <div role="status" className="rounded-lg border border-status-warning bg-status-warning-bg p-3 text-sm text-foreground">
        <p>We couldn’t load this plan’s payment. Nothing has been charged.</p>
        <Button type="button" variant="outline" size="sm" className="mt-2 min-h-11" loading={loading} onClick={() => void load()}>Try again</Button>
      </div>
    </section>;
  }
  if (!plan || !view) return null;
  const listed = plan.services.filter((service) => service.state !== "per_visit");

  async function payPlan() {
    setError("");
    setBusy(true);
    try {
      const { data, error: failure } = await createClient().functions.invoke("checkout-request", { body: { plan_request_id: requestId } });
      if (failure) throw new Error((await paymentFunctionError(failure)).code === "PLAN_NOT_READY"
        ? "This plan can’t be paid yet. Check each service below, then try again."
        : "Payment could not be started. Nothing has been charged. Try again or contact support.");
      const url = stripeCheckoutUrl(data?.url);
      if (!url) throw new Error("A secure checkout link was not returned. Nothing has been charged.");
      window.location.assign(url);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Payment could not be started. Nothing has been charged.";
      setError(message);
      setBusy(false);
      void load();
      throw new Error(message);
    }
  }

  async function paySingle(single: string) {
    setError("");
    setBusy(true);
    const { data, error: failure } = await createClient().functions.invoke("checkout-request", { body: { request_id: single } });
    const reviewUrl = failure ? null : sameOriginReviewUrl(data?.review_url, window.location.origin);
    if (reviewUrl) { window.location.assign(reviewUrl); return; }
    setError(failure ? (await paymentFunctionError(failure)).message : "A payment review link was not returned. Nothing has been charged.");
    setBusy(false);
  }

  return <section aria-labelledby={heading} className="space-y-3 rounded-xl border p-4">
    <div>
      <h3 id={heading} className="text-sm font-semibold">Plan payment</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        {view.kind === "paid" ? "This plan is paid."
          : view.kind === "checking" ? "We’re checking a payment for this plan. Please don’t pay again; we’ll update this page when it’s settled."
          : view.kind === "pay" ? "Every provider has confirmed. You pay once, for the whole plan."
          : view.kind === "single" ? "One service is left to pay in this plan."
          : "You pay once, for the whole plan, after every provider has confirmed. Nothing is charged before then."}
      </p>
    </div>
    <ul className="divide-y rounded-lg border text-sm">
      {listed.map((service) => <li key={service.requestId} className="flex items-start justify-between gap-3 px-3 py-2">
        <span className="min-w-0">
          <span className="block break-words font-medium">{service.serviceType}</span>
          <span className="block text-muted-foreground">{planServiceLabel(service.state)}</span>
        </span>
        {service.amount != null && <span className="shrink-0 tabular-nums">{planMoney(service.amount)}</span>}
      </li>)}
    </ul>
    {view.kind === "waiting" && view.canRemove && <p className="text-sm text-muted-foreground">If a service can’t be confirmed, you can cancel that service from its own page and pay for the rest.</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {loadError && <p role="status" className="text-sm text-muted-foreground">We couldn’t refresh this plan. Checkout still checks it.</p>}
    {view.kind === "pay" && <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm"><span className="text-muted-foreground">Plan total</span> <span className="font-semibold tabular-nums">{planMoney(view.total)}</span></p>
      <ConfirmAction triggerLabel={`Pay ${planMoney(view.total)} for the plan`} triggerVariant="commitment" disabled={!enabled || busy} title="Continue to secure checkout?" entity={`${view.count} services — ${planMoney(view.total)}`} consequence="Stripe will ask you to authorize one payment to Mercurius for every service listed. Returning to this page does not itself confirm a successful payment." confirmLabel="Continue to Stripe" confirmationTone="commitment" onConfirm={payPlan} />
    </div>}
    {view.kind === "single" && <Button type="button" className="min-h-11" disabled={!enabled} loading={busy} onClick={() => void paySingle(view.requestId)}>Review and pay for {view.serviceType}</Button>}
  </section>;
}
