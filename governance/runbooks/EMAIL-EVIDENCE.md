# Runbook: email-evidence recovery and shutdown (`/admin/email-evidence`)

**Status: PROPOSED FOR OWNER ADOPTION.** It describes implemented behavior on `main` `85715cf`. It authorizes nothing.

**Activation stays separate.** Every hosted step (H-1..H-11) and every test send (T-1..T-6) belongs to the [activation checklist](../PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-ACTIVATION-CHECKLIST.md). Each needs a dated owner approval that names it (EO-1). This runbook does not restate those steps or replace them.

**Authorities and records:**
- [7.3D-1](../PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-1.md);
- [7.3D-1 review fixes](../PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-1-REVIEW-FIXES.md) §2.5 (the shutdown procedure);
- [7.3D-2](../PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-2.md) (purge control);
- the checklist's §2 owner decisions.

**EO-1..EO-8 are not approved.**

## 0. Current state (recorded, not re-read for this runbook)

The receiver is **dormant by design**. At the last privileged readback (2026-11-21, checklist §1.1):
- no `RESEND_WEBHOOK_SECRET`, `RESEND_WEBHOOK_SECRET_PREVIOUS` or `EMAIL_EVIDENCE_PROBES_ENABLED`;
- no webhook registration;
- 0 arming events, 0 receipts, 0 purge runs.

Until H-3 and H-4 are approved and done, no report can arrive. There is nothing to recover and no purge duty.

## 1. What brings an item in

- **Provider reports.** Once activated, Resend posts reports to `/api/webhooks/resend` for the EO-3 event types (a proposal). Each stored report gets its expiry once, at receipt (`20261124001000`):
  - 90 days if linked to a Mercurius email;
  - 30 days if unlinked, `other` or `invalid_payload`.

  The intervals are implemented. Approving them is EO-2, which is NOT APPROVED.
- **Coverage windows.** An operator records a start (H-5) and an end. A window labels emails. It turns nothing on or off.
- **Probes.** Unlinked transport tests (T-1..T-4). They run only while `EMAIL_EVIDENCE_PROBES_ENABLED` is set (H-6); otherwise the route answers 404.

## 2. Where to look

`/admin/email-evidence` ("Email Evidence") shows:
- the coverage-window state and its history;
- "Stored provider reports": "Stored reports", "Matched to an email", "Not matched", "Expired, awaiting purge";
- the last purge run;
- the probe section.

The delivery-evidence cards on Owner Emails, Recruiting and price drafts show per-email labels.

## 3. Statuses

| Item | Values |
|---|---|
| Window | "No coverage window has ever been recorded.", open, or "No coverage window is open. The last recorded window has ended." |
| Per-email coverage label | `before_first_arm` "Sent before any coverage window was recorded"; `gap`; `collecting`; `complete`; `partial`; `unknown`. Exact wording: [labels.ts](../../src/lib/emailEvidence/labels.ts) |
| Purge | "No purge has been run.", or the last run's deleted and remaining counts |

## 4. Controls

| Control | Command | Notes |
|---|---|---|
| **Record coverage window start** | `email_evidence_arm(p_reason)` with the attestation "The owner has authorized arming, the Resend webhook signing secret is deployed to Production and the webhook endpoint is registered." | This is **H-5**: SEPARATE AUTHORIZATION, after H-3 and H-4 |
| **Record coverage window end** | `email_evidence_disarm(p_reason)` | Labels only. It stops nothing |
| **Send a test email** | `POST /api/admin/email-evidence-probe` | T-1..T-4 only, each named in EO-6 and approved. Keyed per address per UTC day: a repeat that day replays the first answer |
| **Purge expired reports** | `email_provider_events_purge(1000)` | See [Scans and purges](SCANS-AND-PURGES.md) §3 |

**Permission:**
- Admin. A reason of 1–500 characters on one line for a window start or end.
- The look-only check of step 3 may open the purge dialog, but **never confirms it**: even with nothing to delete, a confirmation writes a run record.

## 5. Verify

- Refresh the page. Read the window history and the counts.
- Keep evidence classes apart, as checklist §4 requires: operator-session readback [O]; privileged read [P]; Vercel log [L]; Resend attempt metadata [R]; inbox check [I].
- A 2xx response or a dashboard status shows only that a request was handled.

## 6. Unknown outcomes

| Action | If the answer is lost | Do |
|---|---|---|
| Window start or end | A repeat is refused with `55000`: "Delivery evidence is already armed" or "…is not armed" | Refresh and read the history. A second press cannot record a second event |
| Probe | "The test could not be reached. Nothing is known to have been sent; check the Resend log before trying again." | Check the Resend log. A same-day repeat replays; it never sends twice |
| Purge | See [Scans and purges](SCANS-AND-PURGES.md) §3.3 item 7 | — |
| Production redeploy (H-4, H-6, H-8, H-10, shutdown) | A different commit, or a configuration other than the one intended, is a **stop** | Restore the last deployment known to carry the intended configuration on that commit (EO-1 deployment provenance). Then set the variables back, and read back which deployment `www` resolves to |

H-10 and H-8c recovery on each failure path: checklist §3 step 11 and §3 G.

## 7. Stop and escalate

Stop, record it, take no further activation step, and return to Codex (checklist §3 "Stop") when any of these happens:
- a provider-originated 400 `webhook_signature_invalid`;
- any `invalid_payload` or `other` receipt;
- a deployment that does not match its reviewed commit or its intended configuration;
- any other checklist stop.

**The owner then chooses:** hold the current state, or shut down (§8).

## 8. Shutdown (checklist §3 step 31; review fixes §2.5)

**Each hosted step needs its own authorization.** In order:
1. **[O]** Record the coverage-window end, with a reason. This labels emails; it stops nothing.
2. **H-3d:** disable or delete the Resend endpoint. Claim nothing about events raised while it is disabled.
3. Remove **both** `RESEND_WEBHOOK_SECRET` and `RESEND_WEBHOOK_SECRET_PREVIOUS` from Production, and the probe flag if it is set. Redeploy the reviewed commit, with deployment provenance.
4. Confirm that H-2 answers 503 and the probe route answers 404.
5. **[P]** Read the arming state and retention (total, expired, oldest `expires_at`). **[O]** The page shows the purge duty.
6. **Purge duty continues** while any report remains, expired or not ([Scans and purges](SCANS-AND-PURGES.md) §3).

**Not a shutdown:**
- `vercel promote`. That is an application rollback; it changes neither the registration nor the secrets.
- Recording a window end alone.
- Removing only one secret slot.

**A shutdown never replaces backup purge coverage.**

## 9. Open (not decided here)

- EO-1..EO-8.
- The EO-2 retention values, deletion lag D = 14 days, the weekly purge, the accountable person and time, and the backup operator: **all NOT APPROVED** proposals.
- PG-1 (whether an endpoint can be created disabled).
- T-6 blocked.
- `email.failed` and `email.delivery_delayed` have no fixture.
