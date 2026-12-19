# Plan checkout: lock order and pin revisit (TRACE-172 b)

Migration `20261220001000_plan_checkout.sql` adds one payment for a multi-service plan
(DEC-2026-088, DEC-2026-089). SQL 144 T-B8 says that when a traced money writer changes, the lock
trace in `governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md` §2 and the concurrency evidence must be
revisited. This note is that revisit. It is implementation evidence for Codex money review, not an
acceptance.

## 1. Lock order of the new commands

The established order is L1 request advisory lock → L2 dispute row → L3 request row → L4 obligation,
with several requests taken in request-id order (`private.money_lock_lifecycle`). Webhook processing
takes the event row first, then the obligation.

| Command | Locks, in order |
|---|---|
| `public.money_prepare_plan_checkout` | submission row → latest plan-checkout row → for each request of the submission in request-id order: L1, L3 → each member's obligation (L4) inside the existing guarded prepare, which re-takes L1/L3 of the same request (re-entrant) |
| `public.money_attach_plan_checkout` | plan-checkout row only |
| `public.money_flag_plan_checkout` | plan-checkout row → `private.money_lock_plan_checkout` |
| `public.money_process_plan_event` (`plan_capture`, `plan_checkout_expired`) | event row → plan-checkout row → `private.money_lock_plan_checkout` → per attempt: obligation, attempt (already held) |
| `private.money_lock_plan_checkout` | `money_lock_lifecycle` over the plan's obligations (L1, L3 per request, request-id order) → the plan's obligations `FOR UPDATE` in obligation-id order |

So every plan command follows: (event row) → (submission row) → plan-checkout row → L1 → L3 → L4.

- No plan command takes L1 or L3 after an obligation lock.
- Nothing that already holds L1, L3 or L4 goes on to lock a submission row or a plan-checkout row.
  The table trigger `plan_attempt_guard` and the `money_prepare_checkout` wrapper only read
  `money_plan_checkouts`; the refund and cancellation functions never touch it.
- A plan holds several obligations at once. They are locked only after every L1 of the plan is held,
  and in one fixed order. The existing multi-obligation writer (`money_prepare_ach`) also takes all L1
  first through `money_lock_lifecycle`, so the two cannot hold obligations while waiting on each
  other's request locks.
- A single-request writer that meets a plan at L4 without L1 (hold placement and release, refund
  authorization, single-payment webhook processing) holds one obligation and asks for no further
  request or obligation lock, so it cannot form a cycle with a plan command.

The first draft of this migration locked obligations before the request advisory locks. That was
found by reading §2 and corrected before any pin was changed.

### 1a. The plan-ready notice (TRACE-178, migration `20261222001000`)

`private.plan_ready_notify` takes one new lock: a transaction-level advisory lock on the plan
(`pg_advisory_xact_lock(20261222, hashtext(submission id))`). Nothing else takes it.

- It is taken from a deferred constraint trigger on `private.plan_ready_checks`, so at commit, after
  every lock the command itself takes. The function then only reads (`money_plan_payment_state`) and
  inserts one notification and one ledger row. It asks for no request, obligation, submission or
  plan-checkout lock, so it adds no edge to the order above.
- Why it exists: two commands that complete the same plan concurrently each read the other's change
  as uncommitted. Without the lock neither would announce. With it the second waits for the first
  to commit and reads its result (READ COMMITTED).
- A transaction that changes services of two plans takes two of these locks, in row order. Two such
  transactions over the same two plans could deadlock; Postgres rolls one back. No command today
  changes services of two plans in one transaction.
- The two row triggers on `service_requests` and `money_obligations` only insert into the private
  queue, and only while the `plan_checkout` gate is open. The deferred trigger is on the queue, not
  on those tables, so a transaction can still `ALTER` them after updating rows.
- Pin changed: SQL 137 Z (triggers, policies and grants on `money_*` tables) for the one new trigger
  on `money_obligations`. No function in the money fingerprint changed.

TRACE-185 (migration `20261228001000`) adds a third source of these checks: a row trigger on
`money_checkout_attempts` that queues one when a service's own checkout leaves its open states. It
takes no lock of its own; the check it queues is the same deferred check, with the same lock, last.

## 2. Pinned functions that changed, and why

| Pin | Function | Change |
|---|---|---|
| 137 #207, 144 T-B8, 145 #10 | `public.money_process_event(text)` | Routes `plan_capture` and `plan_checkout_expired` to `money_process_plan_event`. Refuses a lone `checkout_expired` for a plan attempt. Refuses a dispute whose payment belongs to a plan checkout ("Plan payment dispute requires reconciliation"): the event stays unprocessed, which holds every payout of the plan through `money_payable`. Locks unchanged for every existing event type. |
| 144 T-B8, 145 #10 | `public.money_authorize_refund` | Earlier refunds of the payment are summed for this obligation only (`obligation_id` added to the filter). For a payment that settles one obligation the result is identical. Locks unchanged (obligation `FOR UPDATE`). |
| 137 #208 | triggers, policies and grants on `public.money_%` tables | One trigger added (`plan_attempt_guard` on `money_checkout_attempts`), and one table added (`money_plan_checkouts`, RLS on, no policy, no grant to any API role). |

New pin values, computed on a database rebuilt from the migrations: `money_process_event(text)=a8ee1625f97740f9adfa0719dc9041f1`
(137 #207), money-table value `3ee496280930893bd1ae0b67d74f5e10` (137 #208), traced writers
`14|a46139ff612d13f0785307780f890084` (144 T-B8, 145 G3). `scripts/m1b-isolation-guard-readback.sql`
and the governance records keep the earlier values: they are the evidence of earlier hosted pushes
and are not rewritten; a readback after this migration must expect the new traced-writer value.

Not changed, and still passing their pins: `public.money_process_payment_event` and the rest of the
61-function promotion-money fingerprint (`61|eb3f9702…`). The plan capture's ledger lines live in
`private.money_apply_capture` so the pinned function stays byte-identical; SQL 147 asserts a plan
capture and a single capture of the same terms write the same lines.

`private.money_refund_blocker` and `private.money_cancellation_refund_line` are also replaced with
the same per-obligation refund sum. They are outside the pinned sets.

## 3. Evidence (local stack, synthetic `example.invalid` users)

- SQL `147_plan_checkout.sql`: 109 assertions.
- `scripts/plan-checkout-concurrency.mjs`: P1 parallel prepares give one plan checkout; P2 a
  duplicated capture event captures once and each service is credited once; P3 a capture racing an
  expiry leaves a consistent outcome; P4 concurrent refunds on two services of one payment are limited
  per service.
- Run after it on the same database, in CI order: `phase5-concurrency`, `phase5-payout-concurrency`,
  `m1b-dispute-context-concurrency`. Also run: `phase5-finance-refund-concurrency`,
  `recurring-payment-concurrency`, `phase5-finance-command-concurrency`,
  `phase5-failed-refund-concurrency`, `phase5-late-reversal-concurrency`, `fulfillment-concurrency`,
  `pricing-concurrency`.

## 4. Open for Codex money review and finance

1. **Finance confirms the allocation (DEC-2026-089 d).** One charge is recorded as one capture
   journal per service (`capture:<payment>:<obligation>`), each for that service's own snapshot total.
   The gate `plan_checkout` stays off until this is confirmed.
2. **Chargebacks on a plan charge are not built.** They fail closed and hold every payout in the plan
   for manual reconciliation.
3. **Reconciliation views.** `money_finance_reconciliation` and `money_operator_request_review` map an
   event to one attempt by payment id (`limit 1`); for a plan payment that picks one of its services.
4. **`REPEATABLE READ` residual** recorded in M1-B §7.8 is unchanged by this work.
