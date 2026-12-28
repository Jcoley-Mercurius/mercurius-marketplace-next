# Runbook: operational queues (OQ-1 Q-01..Q-14)

**Status: PROPOSED FOR OWNER ADOPTION.** It describes implemented behavior on `main` `85715cf`. It authorizes nothing.

**Read first:** [README](README.md) §1 (roles), §2 S-1..S-7 (shared steps). Each queue below gives eight items:
1. Entry
2. Where
3. Statuses
4. Control
5. Permission and confirmation
6. Verify
7. Unknown outcome
8. Stop and escalate

"S-n" points to the shared procedure.

**Authorities:**
- [OQ-1 contract](../PHASE-7-OPERATIONS-QUEUES-CONTRACT.md) §4 (the complete list of approved timing rules) and §5;
- CFG-009, CFG-010, CFG-015;
- DEC-2026-006, 049, 050, 053, 054, 063, 068, 069, 070.

**Thresholds:**
- A queue without an approved rule has **no threshold, age target or priority** (OD-6 OPEN). Do not treat its "since" time as late.
- Where a rule exists, it is cited.

**Reachability (OQ-1 X-7):**
- R1 is closed, R0 admission is closed by default, and the `offer_terms` and promotions gates are off.
- The quote, payment, recurring-visit, fulfillment, cancellation and finance queues (Q-03..Q-07, Q-10) should receive no Production items. Q-01 and Q-02 can, because a request can reach matching while the gates are off.
- An item in Q-03..Q-07 or Q-10 on Production is unexpected. Record it and escalate (S-6) before acting.

**Communication:**
- None of these queues sends anything to anyone on its own.
- Where an authority forbids a message, say nothing outside the documented commands: CFG-015 for quotes and payments, N-REC-04 for recurring visits.
- Where a message is missing (N-REQ-04, N-SUP-01), it is OPEN under FD-C. Do not improvise one.

---

### Q-01 Sourcing (`/admin/sourcing`; work on `/admin/requests`)

1. **Entry:** a `pending` request whose matching state is `exhausted`, `awaiting_consent` or legacy `sourcing` (`admin_sourcing_queue`, 7.5G-2). *From `20270108001000` (DEC-2026-105, 2026-12-21; applies once released):* also a request awaiting its first offer: saved, never offered to any provider, not a plan visit. Cancelled requests, offers past expiry and every other `awaiting_match` request are excluded; a failed rematch is in Q-02.
2. **Where:** the overview row "Sourcing" opens `/admin/sourcing`. That page has **Refresh** only and no row links (DEC-2026-070; SG-9). Open the request from `/admin/requests`.
3. **Statuses:**
   - "No provider accepted", "Awaiting fallback consent", "Legacy sourcing", "Awaiting first offer".
   - **"Awaiting first offer" does not mean late.** A new quote request shows here for the moment between saving it and matching. If it is still there after a refresh, matching may not have started: use **Offer next**. A fixed-price request waits for an operator's offer by design. The list does not check whether an eligible provider exists.
   - A deposit quote can be here and in the quote queue at once: one needs an offer, the other a deposit review. Do not add the two counts together.
   - The time shown names the stored event it comes from: "Provider cancel or no-show recorded", "Offer last closed", "Request created".
   - A plan visit stays with the plan's provider (DEC-2026-049 item 8).
   - An offer-terms cross-reference means the request is also in Q-02.
   - **No sourcing deadline, aging or priority** (DEC-2026-070 "What it is not"; OD-6).
4. **Control,** on the request record in `/admin/requests`:
   - **Offer next** (`offer_next_for_request`);
   - **Force offer** (`create_job_offer`): an exclusive four-hour offer (CFG-009) to an eligible provider. "Homeowner fallback consent is still required."

   **A provider who has not answered:** after the four hours, **Offer next** closes that offer as expired and tries the next eligible provider. Sooner, **Force offer** to another provider withdraws the open offer. There is no separate release control (#384: the earlier "Release match" button was refused for every signed-in user).

   Opening `/admin/requests` settles expired offers (S-1).
5. **Permission:** admin. Force offer needs a reason in a confirmation dialog. Offer next has no dialog.
6. **Verify:** the request record shows the provider, matching state, offer expiry and history. Refresh `/admin/sourcing` and the overview count.
7. **Unknown outcome:** both commands are **unkeyed**. Read back the request before pressing anything again. Each confirmed call can make or withdraw an offer.
8. **Stop:**
   - When the request shows "Not available yet in your area. No eligible providers remain…", stop and do not imply active sourcing to the homeowner (CFG-009).
   - **"The sourcing queue's answer couldn't be read."** A tab opened before 2026-12-22 UTC runs the older page, and its Refresh does not help. Reload the whole browser page. No data is affected. If it remains after a full reload, escalate.
   - The homeowner exhaustion message is ABSENT (N-REQ-04; FD-C OPEN), so escalate rather than write one.

### Q-02 Offers at other terms (`/admin/requests#offer-terms-queue`)

1. **Entry:** `admin_offer_terms_queue` kinds:
   - `unanswered`: the homeowner has not answered the provider's terms after 24 h (T-10, DEC-2026-063);
   - `not_acceptable`;
   - `blocked_inactive`: left without an offer while the gate was off;
   - `rematch_failed`.
2. **Where:** the overview row "Offers at other terms". The section header shows "Active" or "Off: no offer at other terms is made".
3. **Statuses:** the item text per kind. For `unanswered`: "Nothing changes automatically." No automatic timeout exists (DEC-2026-063).
4. **Control:** **Retry matching** (`admin_retry_offer_terms_matching`). It is offered for `rematch_failed` at any time, and for `blocked_inactive` only while the gate is active. `unanswered` and `not_acceptable` have no command.
5. **Permission:** admin; a reason in a confirmation dialog. Turning the gate on is SEPARATE AUTHORIZATION.
6. **Verify:** Refresh; the request history.
7. **Unknown outcome:** **keyed** (`_retry_key`). The key is cleared only after a confirmed success. The same reason on the same open page replays (S-4).
8. **Stop:**
   - While the gate is off, a one-time exhaustion can be listed here as `blocked_inactive` and in Q-01 (SD-1, Codex ruling pending, TV-12). Work it once.

### Q-03 Quote exceptions (`/admin/requests#quote-exceptions`)

1. **Entry:** `admin_quote_queue` kinds.
   - **APPROVED thresholds** (CFG-015 T-3): `proposal_missing` at 24 h; `proposal_review` at 4 h; `quote_decision` at 12 h, with the 24-hour expiry unchanged (DEC-2026-008).
   - No threshold: `deposit_review`, `provider_review`, `accepted_change`.
2. **Where:** the overview row "Quote exceptions", with an aged count.
3. **Statuses:**
   - Titles: "Provider proposal missing", "Proposal waiting to be sent", "Homeowner hasn't decided", "Deposit review needed", "Provider not eligible", "Change after acceptance".
   - "Aged" means the approved threshold has passed.
4. **Control:**
   - **Record review** (`admin_record_quote_review`) for provider or deposit review;
   - **Close exception** (`admin_close_quote_exception`) for a change after acceptance;
   - otherwise open the request and send, correct or return the proposal there (`admin_send_itemized_quote`, `admin_return_quote_proposal`).
5. **Permission:** admin; a review note or resolution is required.
6. **Verify:** Refresh. The item leaves when its source row changes.
7. **Unknown outcome:** Record review and Close exception are **unkeyed**. Read back before repeating.
8. **Stop:**
   - **CFG-015: queue items only.** No reminder or external message. No automatic acceptance, cancellation, reassignment, extension, charge, refund or start.
   - A Production item is unexpected (X-7).

### Q-04 Payment exceptions (inside Q-03)

1. **Entry:**
   - `payment_failed`: queued at once, aged at 24 h (CFG-015 T-4);
   - `payment_unresolved`: queued at once, never aged.
2. **Where:** Quote exceptions.
3. **Statuses:**
   - "Payment not completed": the checkout ended unpaid, which is confirmed.
   - "Payment outcome unknown": "Investigate before any new checkout; do not assume success or failure."
4. **Control:** open the request. Reconciliation is worked in Finance (Q-10). No control retries a charge.
5. **Permission:** admin; finance authority for Q-10 commands.
6. **Verify:** the checkout attempt and the webhook state on the request record and in Finance.
7. **Unknown outcome:** `payment_unresolved` **is** an unknown outcome. Never start a new checkout until Finance has resolved it.
8. **Stop:**
   - Payments are inactive, so any item is unexpected.
   - Gap G-4: a scheduled one-time job with no checkout attempt is in no queue.

### Q-05 Recurring visit payments (`/admin/requests#recurring-payments`)

1. **Entry:** `admin_recurring_payment_queue` kinds:
   - `review_missing`, with reasons: price review expired, payment held, terms blocked;
   - `ready_unpaid`;
   - the T-4 kinds.

   An item is visible from 24 h before the appointment, or from a later acceptance (DEC-2026-049 item 6). "Aged" after the appointment start is an implementation choice, **not an approved SLA**.
2. **Where:** the overview row "Recurring visit payments".
3. **Statuses:** "Visit needs commercial review", "Visit price review expired", "Visit payment held", "Visit terms blocked", "Visit ready but unpaid".
4. **Control:**
   - **Start without payment** (`admin_start_visit_payment_exception`), where the page offers it (DEC-2026-050 A). "Nothing is charged, and the provider's payout still waits for full payment."
   - The price review itself is two finance operators in Finance.
5. **Permission:** admin; a reason in a confirmation dialog. The review needs finance authority and a second person.
6. **Verify:** Refresh; the visit shows started, with its exception reason in history.
7. **Unknown outcome:** **keyed** (`_operation_key`, one per visit, cleared on success). Repeat only on the same open page (S-4).
8. **Stop:** no homeowner notice exists by decision (N-REC-04; DEC-2026-049). A Production item is unexpected.

### Q-06 Fulfillment follow-up (`/admin/requests#fulfillment-follow-up`)

1. **Entry:** `admin_fulfillment_queue` kinds:
   - `confirmation_overdue`: 72 h after the homeowner was asked to confirm (T-5, DEC-2026-006);
   - `fulfillment_exception`;
   - `evidence_unverified`.
2. **Where:** the overview row "Fulfillment follow-up". It has **no aged count**, so the row shows "—" (7.5B).
3. **Statuses:** title and "since" per item. Silence never confirms completion (DEC-2026-006).
4. **Control:** **Record follow-up** (`admin_record_fulfillment_follow_up`). "This closes the item until something new happens. It doesn't change the service, charge, refund or message anyone."
5. **Permission:** admin; "What you did or agreed" is required.
6. **Verify:** the item leaves the list, and the follow-up event is in the request history.
7. **Unknown outcome:**
   - **Keyed** per request, kind, since and reason (`_operation_key`).
   - `40001` means the item was already closed.
   - The same reason on the same open page replays (S-4).
8. **Stop:**
   - The DEC-2026-006 72-hour escalation (`run_lifecycle_batch`) is a business action that runs only when invoked. Running it is a SEPARATE AUTHORIZATION (scheduler, HQ-3).
   - A Production item is unexpected.

### Q-07 Cancellation follow-up (`/admin/requests#cancellation-follow-up-queue`)

1. **Entry:** `admin_cancellation_queue`: a cancellation with an obligation, or a provider cancel or no-show, while follow-up remains.
2. **Where:** the overview row "Cancellation follow-up". It has no age.
3. **Statuses:** the entitlement, authorization and movement text, plus the listed follow-up messages.
4. **Control:** no command in the queue. **Open request**, then the refund or waiver commands in Finance and on the request.
5. **Permission:** admin; finance authority for money commands.
6. **Verify:** the item leaves when no follow-up remains.
7. **Unknown outcome:** see the command used (Finance commands are keyed, Q-10).
8. **Stop:** a Production item is unexpected.

### Q-08 Support (`/admin/tickets`)

1. **Entry:** open or in-progress tickets (`admin_support_queue`).
2. **Where:** the overview row "Support tickets". Its aged count is "awaiting first reply past target". Tickets are routed to `project_owner` (CFG-010).
3. **Statuses:**
   - Ticket statuses: `open`, `in-progress`, `resolved`, `closed`.
   - Counts: "Open", "Awaiting first reply — overdue", "Same-day", "Unassigned".
   - Overdue means no participant-visible operations reply by `response_due_at`: one business day, Monday–Friday 9–5 ET, with same-day priority during hours (CFG-010; 7.5D CD-1).
4. **Control:**
   - **Send reply** (`post_support_message`): a participant-visible reply. It counts as the first reply.
   - **Save internal note** (`add_support_note`): does not count.
   - **Save change** (`admin_update_support_ticket`): status, assignee, next action, with a reason.
5. **Permission:** admin. A change needs a reason, and it is bound to the ticket version you read.
6. **Verify:** ticket history and thread; the overdue count.
7. **Unknown outcome:**
   - All three commands are **keyed** (`_request_key`).
   - Save change is also version-guarded: `40001` means the ticket changed first.
   - Read the thread before sending a reply again (S-4).
8. **Stop:**
   - No acknowledgement message to the requester exists (N-SUP-01; FD-C OPEN).
   - 7.5D F-1: the reply notice can link a homeowner to a work-item ticket they cannot open. Escalate, do not work around it.

### Q-09 Disputes (`/admin/disputes`, and dispute tickets in Q-08)

1. **Entry:** a disputed request. Statuses run `open` → `vendor_contacted` / `escalated` → `resolved`.
2. **Where:** "Disputes Queue", "Flagged Jobs".
3. **Statuses:**
   - "Open dispute".
   - "State mismatch — still disputed" is a stop condition.
   - Acknowledgement follows CFG-010 (T-9). **No resolution target and no provider deadline** (DEC-2026-054 items 3–4).
4. **Control:** `admin_decide_dispute`, through **Save Follow-Up — Keep Open** or **Resolve Through Workflow**. Resolution notes are required.
5. **Permission:** admin. Bound to the dispute status and version read.
6. **Verify:** the dispute's status and history in the review dialog; the item leaves Flagged Jobs.
7. **Unknown outcome:** **keyed** (`_request_key`) and stale-guarded. `40001` means the dispute changed first (S-3, S-4).
8. **Stop:**
   - "An open dispute already holds that job's payout until it's resolved." Resolving it releases that hold.
   - Other payout holds are placed in Finance only.
   - #225 D-2 (the decision names no financial record) is **pending review** (README §3).

### Q-10 Finance exceptions (`/admin/finance`)

1. **Entry:** `money_finance_reconciliation` exceptions: ledger mismatch, failed or dead-letter provider event, checkout reconcile, refund pending or failed, chargeback, payout hold, bank outcome, and others.
2. **Where:** the overview row "Finance exceptions". It shows "Finance authority required" without money authority.
3. **Statuses:** the exception kind and "since". **No threshold.**
4. **Control:** the finance commands (TRACE-076–081). High-risk commands go through a stored review that a **different** finance operator approves ([PHASE-5-FINANCE-COMMANDS](../PHASE-5-FINANCE-COMMANDS.md) G2–G3). Recovery paths: [payout recovery](../PHASE-5-PAYOUT-RECOVERY.md), [failed refund recovery](../PHASE-5-FAILED-REFUND-RECOVERY.md).
5. **Permission:** finance authority. A second operator is needed where G3 requires one. "Provisioning two finance operators" is a recorded remaining gate ([PHASE-5-FINANCE-COMMANDS](../PHASE-5-FINANCE-COMMANDS.md), Remaining gates); its hosted state was not re-verified.
6. **Verify:** the exception resolves on Refresh; the review and journal rows.
7. **Unknown outcome:** **keyed** (`p_key`, per operation and subject). Never re-request a refund, payout or replay on a lost answer: read the review list and journal first.
8. **Stop:**
   - A dead-letter or repeatedly failed webhook (SF-11) alerts the project owner only when the recipient presses **Check webhook failures** on `/admin/alerts` ([README §4](README.md); DEC-2026-072 W-1, W-2). Nothing checks automatically, so there is no alert at detection. SQL 128 still pins "alert: none" for SF-11 as characterization (F1); whether MTS §10 step 7 is met is not decided here. On Production the check needs its own authorization (README S-7).
   - Payments are inactive, so any item is unexpected.
   - Anything needing two people while only one exists: stop.

### Q-11 Compliance expiry and renewal documents (`/admin/compliance/renewals`)

1. **Entry:**
   - `vendor_evidence_renewal_queue`: evidence "expiring" within 30 days, or "lapsed" after expiry (T-11, owner decisions 2026-09-13);
   - `vendor_renewal_document_queue`: provider-submitted renewal documents.
2. **Where:** the overview rows "Compliance renewals" and "Renewal documents"; the page "Compliance Expiry".
3. **Statuses:**
   - "Lapsed" and "Expiring within 30 days".
   - Lapsed evidence takes the provider out of matching. It does not suspend them or hold payouts, except lapsed payout onboarding.
4. **Control,** on the provider page (`/admin/vendors/<id>`):
   - accept the document as evidence in the activation checklist;
   - or **Decline** (`vendor_decline_renewal_document`, with a note);
   - retention **Place hold** / **Release hold**.

   Lapsed evidence: "Record renewed evidence in the activation checklist, then record renewal."
5. **Permission:** admin; a note or reason in a confirmation dialog.
6. **Verify:** the provider checklist and Compliance Expiry after Refresh. The page re-reads after each command, and a hold change is confirmed against the re-read.
7. **Unknown outcome:** Decline and the holds are **keyed** (`p_key`). Read the provider page before repeating.
8. **Stop:**
   - No automated renewal notice exists; Mercurius contacts the provider (2026-09-13 decision 4).
   - Strict matching cut-over messages: follow the page.

### Q-12 Applications awaiting review (`/admin/applications`)

1. **Entry:** `admin_application_review_queue` (7.5G-1, [record](../PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md) §2.1) lists an application when all of these hold:
   - its status is not `abandoned`, `rejected` or `approved`;
   - no linked onboarding is `rejected`;
   - no review start is recorded.

   "Since" is when the application was received; intake revisions do not reset it.
2. **Where:** the overview row "Applications awaiting review". **No aging rule.**
3. **Statuses:** "Awaiting review", "In review" and the other `applicationQueueState` labels on the page.
4. **Control:**
   - **Start onboarding review** (`vendor_start_onboarding_review`), or **Start review for existing provider** (`r0_start_existing_provider_review`);
   - the decision is in the activation checklist (`vendor_decide_onboarding`);
   - closure (`vendor_close_application`).
5. **Permission:** admin; a confirmation dialog.
6. **Verify:** the application leaves the queue once review starts.
7. **Unknown outcome:** Start review is **keyed** once per opened application, so a retried confirmation replays while that application stays open. After a reload, read the onboarding state first: a started review shows on the row.
8. **Stop:** the owner email for each application is Q-13.

### Q-13 Email failures (`/admin/owner-emails`, `/admin/recruiting`)

Covered by [Owner-email recovery](OWNER-EMAIL-RECOVERY.md). It is **not in the overview** (CE-2 conditional).

### Q-14 Coverage interest (`/admin/coverage`)

An aggregate (MPS §9), not a work queue: the page shows which areas collect interest. Nothing to work, and no command. Interest retention is separate ([R0-INTEREST](../R0-INTEREST.md)) and outside V2.
