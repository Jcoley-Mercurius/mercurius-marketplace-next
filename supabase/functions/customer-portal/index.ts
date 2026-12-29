// Returns a Stripe Billing Portal URL for the authenticated homeowner.
// Lazily creates a Stripe Customer and records it, per processor mode, in money_card_customers.
import Stripe from "npm:stripe@17.5.0";
import { createClient } from "npm:@supabase/supabase-js@2.45.0";
import { moneyGate } from "../_shared/moneyGate.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing Authorization header");

    // #379: saved cards belong to taking payments, so they open and close with new payments.
    const gate = moneyGate((name) => Deno.env.get(name), "new_payment");
    if (!gate.open) {
      return new Response(JSON.stringify({ error: "MONEY_NOT_ACTIVATED", message: "Saved cards are not available until online payment opens." }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const stripeKey = gate.key;

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr || !userData.user) throw new Error("Unauthorized");
    const user = userData.user;

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const stripe = new Stripe(stripeKey, { apiVersion: "2024-12-18.acacia" });

    // Find or create this person's customer for the current mode. #379: the record is server-only, and a
    // customer saved in one mode is never sent to the other.
    const { data: saved, error: savedErr } = await admin
      .rpc("money_card_customer", { p_user: user.id, p_mode: gate.mode });
    if (savedErr) throw new Error("Saved cards are not available right now");

    let customerId: string | null = saved ?? null;

    if (!customerId) {
      // Try matching by email first to avoid duplicates if a customer was created via Checkout
      if (user.email) {
        const existing = await stripe.customers.list({ email: user.email, limit: 1 });
        if (existing.data.length > 0) customerId = existing.data[0].id;
      }
      if (!customerId) {
        const { data: profile } = await admin
          .from("profiles")
          .select("full_name")
          .eq("user_id", user.id)
          .maybeSingle();
        const created = await stripe.customers.create({
          email: user.email ?? undefined,
          name: profile?.full_name || undefined,
          metadata: { supabase_user_id: user.id },
        });
        customerId = created.id;
      }
      const { data: recorded, error: writeErr } = await admin
        .rpc("money_save_card_customer", { p_user: user.id, p_mode: gate.mode, p_customer: customerId });
      if (writeErr || !recorded) throw new Error("Saved cards are not available right now");
      customerId = recorded;
    }

    const origin = req.headers.get("origin") ?? "https://brandinghousepreview.com";

    const session = await stripe.billingPortal.sessions.create({
      customer: customerId!,
      return_url: `${origin}/dashboard?tab=payment-methods`,
    });

    return new Response(JSON.stringify({ url: session.url }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.error("customer-portal error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
