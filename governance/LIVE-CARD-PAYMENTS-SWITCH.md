# Live card payments: the switch

Issue #379 (L-06). This is the procedure for opening, checking and closing live card payments.
**Nothing here is activated by merging this document or its code.** Opening live checkout is a separate,
owner-authorized step at the go/no-go, and needs the Codex money review of this change first.

## What the code does

| Setting (Supabase Edge function secrets) | Values | Effect |
| --- | --- | --- |
| `MERCURIUS_MONEY_MODE` | empty, `test`, `live` | Empty or anything else: every payment function refuses before it contacts Stripe |
| `STRIPE_SECRET_KEY` | `sk_test_…` or `sk_live_…` | Must be of the same kind as the mode. Restricted (`rk_`) keys are refused |
| `MERCURIUS_LIVE_CHECKOUT` | empty or `enabled` | Live mode only: needed to start a **new** payment |
| `STRIPE_WEBHOOK_SECRET` | the signing secret of that mode's endpoint | A signed event whose `livemode` differs from the mode is refused |

| State | New payment | Refund | Stripe events |
| --- | --- | --- | --- |
| Nothing set (today) | Refused `MONEY_NOT_ACTIVATED` | Refused | Refused |
| `live`, checkout not `enabled` | Refused `LIVE_CHECKOUT_OFF` | Works | Works |
| `live`, checkout `enabled` | Works | Works | Works |
| Mode and key differ | Refused `PROVIDER_KEY_MISMATCH` | Refused | Refused |

A checkout attempt belongs to the mode that first claims it, before Stripe is contacted, even if no session
was recorded; the other mode refuses it. The Stripe customer for saved cards is kept per mode in a
server-only table, so live mode never sends a test customer: a homeowner's live customer is found or made on
first use, and a card saved in test mode does not carry over. Refunds still need their own
two-person authorization; this switch grants no one any money authority.

## Before opening (all required)

1. Owner approval of the go/no-go, in writing, naming this step.
2. The Codex money review of #376 and #379 recorded, and both releases read back.
3. At least two people hold finance authority, so one can prepare and another approve.
4. Tax rules approved (DEC-2026-015 item 4) and price publication opened (#376, #377).
5. No test payment is left in production. New checkouts stay refused from the first step here until step 5
   of "Opening", so a call that was already running is the only thing left to rule out:
   1. **Stop new checkouts.** Clear `MERCURIUS_MONEY_MODE`. Readback: a new checkout is refused with
      `MONEY_NOT_ACTIVATED`. Write down the time of that refusal.
   2. **Cut off earlier calls.** In Stripe **test** mode, roll the secret key and expire the old one at once. A
      call that passed the switch earlier can then no longer open a session.
   3. **Show that they ended.** A function worker can live for up to 400 seconds and may keep the old setting
      until then. Wait at least 10 minutes from the refusal. Then check the logs of `checkout-request`: every call
      since the refusal was refused, and no earlier call is unfinished. If the logs cannot show this, stop.
   4. **Count.** `select count(*) from public.money_checkout_attempts` and
      `select count(*) from public.money_plan_checkouts` are both **0**, and Stripe test mode has no open
      Checkout session.

   If a count or session remains, **stop**: live mode refuses the events and refunds of a test payment. Set the
   mode back to `test` with the new test key, expire the open sessions, let their events arrive, finish any test
   refund and reconcile. Finance and Codex then agree how the remaining rows are handled, and this requirement
   starts again from its first step.
6. In Stripe **live** mode: a webhook endpoint for the `stripe-webhook` function, with the same event types
   as the test endpoint, and its own signing secret.

## Opening

The owner sets the values; no one pastes a key into chat, a ticket or a log.

1. Confirm `MERCURIUS_LIVE_CHECKOUT` is empty. Set `STRIPE_WEBHOOK_SECRET` and `STRIPE_SECRET_KEY` to the live
   values, then `MERCURIUS_MONEY_MODE=live`. New checkouts are still refused.
2. Readback A: start a checkout from a prepared booking. It must be refused with `LIVE_CHECKOUT_OFF` and
   no session may appear in Stripe.
3. Readback B: send a test event from the live endpoint in the Stripe Dashboard. It must be answered without
   a signature or mode error.
4. **Final count.** Repeat both counts of requirement 5, at least 10 minutes after step 1. Both must still be
   **0**. Nothing could start a payment since the switch was cleared, so a row here is a late test call: clear
   `MERCURIUS_MONEY_MODE` and go back to requirement 5.
5. Set `MERCURIUS_LIVE_CHECKOUT=enabled`.
6. Readback C: one real, owner-approved booking is paid. Check the same amount in Stripe, the captured
   amount in finance reconciliation, and the job's paid state. Then authorize and send one refund through the
   two-person flow and check it in the same three places.

## Closing

1. Clear `MERCURIUS_LIVE_CHECKOUT`. New payments stop; refunds and events continue. **This is the normal stop.**
2. In Stripe, expire Checkout sessions that are still open: a homeowner who already has the page open can
   otherwise still pay. Their events are still recorded, so any late payment is reconciled, not lost.
3. Readback: a new checkout is refused with `LIVE_CHECKOUT_OFF`.
4. Clear `MERCURIUS_MONEY_MODE` only if events or refunds themselves are misbehaving. Stripe then retries
   events for a limited time; restore the mode before that ends, and reconcile every payment afterwards.

## Evidence

- `supabase/runtime-tests/handler_test.ts`: every mode, key and event mismatch; the live path; refunds while
  live checkout is off; repeated and late events; no contact with Stripe on a refusal.
- `tests/unit/money-gate.test.ts`: the full table of mode, key and switch values.
- SQL `020_phase5_contracts` and `171_payment_event_order`: duplicate and out-of-order events;
  171 also covers the mode claim and that clients cannot reach the claim or the saved-card customers.
- No live key was used in any test.
