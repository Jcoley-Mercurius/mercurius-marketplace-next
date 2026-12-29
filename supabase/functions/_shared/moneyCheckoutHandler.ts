import Stripe from "npm:stripe@17.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { checkout, planCheckout, type CheckoutAttempt, type PlanCheckoutAttempt } from "./money.ts";
import { requireEdgeEnvironment } from "./env.ts";
import { moneyGate, sessionMatchesMode } from "./moneyGate.ts";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function moneyCheckoutHandler(request: Request): Promise<Response> {
  const configured = Deno.env.get("SITE_URL") ?? "http://localhost:3000";
  const origin = new URL(configured).origin;
  const headers = { "Content-Type": "application/json", "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (request.headers.has("origin") && request.headers.get("origin") !== origin) return json({ error: "ORIGIN_NOT_ALLOWED" }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return json({ error: "METHOD_NOT_ALLOWED" }, 405);
  const authorization = request.headers.get("authorization");
  if (!authorization) return json({ error: "UNAUTHORIZED" }, 401);
  // #379: refused before anything is contacted unless the mode, the key and (for live) the new-payment switch agree.
  const gate = moneyGate(name => Deno.env.get(name), "new_payment");
  if (!gate.open) return json(gate.code === "PROVIDER_KEY_MISMATCH" ? { error: gate.code }
    : { error: gate.code, message: "Online payment is awaiting verification. No payment was collected. Contact Mercurius for next steps." }, 503);
  const { key, mode: moneyMode } = gate;
  try {
    const url = requireEdgeEnvironment("SUPABASE_URL");
    const userClient = createClient(url, requireEdgeEnvironment("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: authorization } } });
    const { data: identity, error: identityError } = await userClient.auth.getUser();
    if (identityError || !identity.user) return json({ error: "UNAUTHORIZED" }, 401);
    const body = await request.json();
    const mode = body.mode ?? "full";
    if (!["full", "deposit", "balance"].includes(mode)) return json({ error: "INVALID_MODE" }, 400);
    // TRACE-172 / DEC-2026-088 (3): one payment for a multi-service plan, named by any request in it.
    if (body.plan_request_id !== undefined) {
      if (!uuid.test(body.plan_request_id ?? "") || body.snapshot_id || body.request_id || body.invoice_id || mode !== "full") return json({ error: "REQUEST_REQUIRED" }, 400);
      const admin = createClient(url, requireEdgeEnvironment("SUPABASE_SERVICE_ROLE_KEY"));
      const stripe = new Stripe(key, { apiVersion: "2024-12-18.acacia" });
      const session = await planCheckout({
        prepare: async () => {
          const { data, error } = await userClient.rpc("money_prepare_plan_checkout", { p_request: body.plan_request_id });
          if (error || !data) throw new Error("PLAN_NOT_READY");
          if (!sessionMatchesMode(data.stripe_session_id ?? null, moneyMode)) throw new Error("SESSION_MODE_MISMATCH");
          const claimed = await admin.rpc("money_claim_plan_checkout_mode", { p_plan: data.id, p_mode: moneyMode });
          if (claimed.error) throw new Error("SESSION_MODE_MISMATCH");
          return { id: data.id, amount: Number(data.amount), currency: data.currency, idempotencyKey: data.stripe_idempotency_key, createdAt: data.created_at, expiresAt: data.expires_at, status: data.status, sessionId: data.stripe_session_id, url: data.checkout_url,
            lines: (data.lines ?? []).map((line: { name: string; amount: number }) => ({ name: line.name, amount: Number(line.amount) })) } as PlanCheckoutAttempt;
        },
        attach: async (plan, id, checkoutUrl) => {
          const { error } = await admin.rpc("money_attach_plan_checkout", { p_plan: plan, p_session: id, p_url: checkoutUrl });
          if (error) throw new Error("CHECKOUT_ATTACHMENT_PENDING");
        },
        flag: async (plan, code) => {
          const { error } = await admin.rpc("money_flag_plan_checkout", { p_plan: plan, p_code: code });
          if (error) throw new Error("RECONCILIATION_WRITE_FAILED");
        },
      }, {
        create: async input => {
          const created = await stripe.checkout.sessions.create({
            mode: "payment", payment_method_types: ["card"],
            expires_at: Math.floor(Date.parse(input.expiresAt) / 1000),
            client_reference_id: input.planCheckoutId,
            metadata: { money_plan_checkout_id: input.planCheckoutId },
            payment_intent_data: { metadata: { money_plan_checkout_id: input.planCheckoutId } },
            line_items: input.lines.map(line => ({ price_data: { currency: input.currency, unit_amount: line.amount, product_data: { name: line.name } }, quantity: 1 })),
            success_url: `${origin}/dashboard?tab=upcoming&plan_payment=submitted`,
            cancel_url: `${origin}/dashboard?tab=upcoming`,
          }, { idempotencyKey: input.idempotencyKey });
          if (!created.url) throw new Error("CHECKOUT_URL_MISSING");
          return { id: created.id, url: created.url };
        },
      }, identity.user.id, body.plan_request_id, new Date());
      return json({ url: session.url });
    }
    let snapshotId = body.snapshot_id;
    if (!snapshotId) {
      let requestId = body.request_id;
      if (body.invoice_id && uuid.test(body.invoice_id)) {
        const result = await userClient.from("invoices").select("service_request_id").eq("id", body.invoice_id).single();
        if (result.error) return json({ error: "INVOICE_NOT_AVAILABLE" }, 404);
        requestId = result.data.service_request_id;
      }
      if (!uuid.test(requestId ?? "")) return json({ error: "REQUEST_REQUIRED" }, 400);
      const obligation = await userClient.from("money_obligations").select("current_snapshot_id").eq("service_request_id", requestId).single();
      if (obligation.error || !obligation.data.current_snapshot_id) return json({ error: "COMMERCIAL_REVIEW_REQUIRED", message: "Mercurius must verify the complete price and policy breakdown before payment." }, 409);
      snapshotId = obligation.data.current_snapshot_id;
      return json({ review_url: `${origin}/checkout/${snapshotId}?mode=${mode}` });
    }
    if (!uuid.test(snapshotId)) return json({ error: "INVALID_SNAPSHOT" }, 400);
    const admin = createClient(url, requireEdgeEnvironment("SUPABASE_SERVICE_ROLE_KEY"));
    const stripe = new Stripe(key, { apiVersion: "2024-12-18.acacia" });
    const session = await checkout({
      prepare: async () => {
        const { data, error } = await userClient.rpc("money_prepare_checkout", { p_snapshot: snapshotId, p_mode: mode });
        if (error || !data) throw new Error("COMMERCIAL_REVIEW_REQUIRED");
        if (!sessionMatchesMode(data.stripe_session_id ?? null, moneyMode)) throw new Error("SESSION_MODE_MISMATCH");
        // Bound to this mode before the processor is contacted, so a retry after a mode change cannot reuse it.
        const claimed = await admin.rpc("money_claim_checkout_mode", { p_attempt: data.id, p_mode: moneyMode });
        if (claimed.error) throw new Error("SESSION_MODE_MISMATCH");
        return { id: data.id, snapshotId: data.snapshot_id, amount: Number(data.amount), currency: data.currency, idempotencyKey: data.stripe_idempotency_key, createdAt: data.created_at, expiresAt: data.expires_at, status: data.status, sessionId: data.stripe_session_id, url: data.checkout_url } as CheckoutAttempt;
      },
      attach: async (attempt, id, checkoutUrl) => {
        const { error } = await admin.rpc("money_attach_checkout", { p_attempt: attempt, p_session: id, p_url: checkoutUrl });
        if (error) throw new Error("CHECKOUT_ATTACHMENT_PENDING");
      },
      flag: async (attempt, code) => {
        const { error } = await admin.rpc("money_flag_checkout", { p_attempt: attempt, p_code: code });
        if (error) throw new Error("RECONCILIATION_WRITE_FAILED");
      },
    }, {
      create: async input => {
        const created = await stripe.checkout.sessions.create({
          mode: "payment", payment_method_types: ["card"],
          expires_at: Math.floor(Date.parse(input.expiresAt) / 1000),
          client_reference_id: input.attemptId,
          metadata: { money_attempt_id: input.attemptId },
          payment_intent_data: { metadata: { money_attempt_id: input.attemptId } },
          line_items: [{ price_data: { currency: input.currency, unit_amount: input.amount, product_data: { name: "Mercurius service payment" } }, quantity: 1 }],
          success_url: `${origin}/checkout/${snapshotId}?mode=${mode}&submitted=1`,
          cancel_url: `${origin}/checkout/${snapshotId}?mode=${mode}`,
        }, { idempotencyKey: input.idempotencyKey });
        if (!created.url) throw new Error("CHECKOUT_URL_MISSING");
        return { id: created.id, url: created.url };
      },
    }, identity.user.id, snapshotId, mode, new Date());
    return json({ url: session.url });
  } catch {
    return json({ error: "CHECKOUT_NOT_READY", message: "Payment could not be started. Review the current terms or contact Mercurius; retries preserve the same checkout attempt." }, 409);
  }
}
