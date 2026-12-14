# Phase 8 S0/S1 handoff for Codex: remaining findings and proposed S2 scope (TRACE-170)

**Status:** for Codex review. Records only: it authorizes nothing and changes no inventory row, decision or slice. S0 (Codex review of the [Phase 8 inventory](PHASE-8-SECURITY-RECOVERY-INVENTORY.md)), the slice sequence and owner decisions P8-D1..P8-D8 remain **not approved**.
**Authority:** the owner's instruction of 2026-12-14 ET, in part: "After the Vercel read, prepare a repository-only handoff for Codex covering the remaining S0/S1 findings and the proposed S2 scope." The Vercel read did **not** run, because the owner's scratch link was not prepared ([S1 record](PHASE-8-S1-READ-ONLY-READBACK.md) §8, "R5 Vercel"). This handoff was prepared anyway, with Vercel marked not run. If the listings run later, §2 row S1-5 and §3 row A-6 need amending.
**Base:** `main` `777cbbc` (#304). **Prepared by:** Claude, 2026-12-14 ET. **Evidence used:** the S1 record's §8 (hosted reads already recorded) and repository source at `777cbbc`. **No hosted read was made for this handoff.**

## 1. What S1 has observed (summary; the S1 record §8 is authoritative)

| Read | Date (ET) | Result |
|---|---|---|
| R1 local baseline | 12-12 | Exact replay of `2fdf8a8`'s 253 migrations. Fingerprint `ALL` `51dd014a…` |
| R2 security readback | 12-12 | Every row compared with the baseline is equal. `admin=2`; admin posture `verified_mfa=0`, `never_signed_in=1`, `owner_address=1`. Six buckets as in migrations. `record_match_offer` detached. No webhooks, cron or `net.http_` callers |
| R3 schema fingerprint | 12-12 | Comparison valid. 13 of 1,195 objects differ: R3-1 (11 functions, `def=`) and R3-2 (`storage.buckets`/`storage.objects`, `grants=`) |
| R3-F storage grants | 12-13 | R3-2 confirmed by direct read. Hosted `anon` and `authenticated` lack `MAINTAIN`, `REFERENCES`, `TRIGGER`, `TRUNCATE` on both tables. Unchanged since R3 |
| R4 Edge functions | 12-12 | 11 slugs, all ACTIVE. `verify_jwt=true` except `stripe-webhook`. Versions +90/+91 since 2026-09-03. All 11 share the update time 2026-11-27T16:01:46.589Z |
| R5 GitHub Actions | 12-13 | Repository secrets 0, variables 0. Complete |
| R5 Supabase Edge secrets | 12-14 | `status=partial`: 17 entries, 12 printed, 5 withheld (`unreviewed:4`, `whitespace:1`). Of the 15 expected names, 6 are missing as exact names. All three invitation settings present. Two identical listings ran where one was authorized (deviation) |
| R5 Vercel | 12-13, 12-14 | **Not run** either time: no owner-prepared scratch link |
| R7 backups | 12-12 | 8 daily physical backups, all COMPLETED; PITR off. Latest backup 11.73 h old at the read. One interval was 24 h + 4.021 s. Plan Pro (owner-verified). No restore drill |
| R2b, R6, R8 | — | R2b and R6 not run; R8 excluded by ruling |

## 2. Remaining S1 findings and open items

| # | Finding | State | Who acts next |
|---|---|---|---|
| S1-1 | **R3-2:** hosted storage-table client grants are narrower than the local replay (§1). Not classed as acceptable (Q7) | Open | Codex: disposition, for example a platform storage-version difference to be confirmed, or a follow-up read to scope |
| S1-2 | **R3-1:** CRLF in 11 hosted function bodies | Explained (Codex disposition). Stays visible in every R3 run until hosted is redefined from LF source. That would be a write needing its own authorization | Codex: whether to schedule a redefinition or keep the check as a known difference |
| S1-3 | **R4 deployment provenance:** all 11 functions redeployed at one instant, 2026-11-27T16:01:46.589Z, 90–91 versions after 2026-09-03. The listing shows no actor, commit or code. This is related to the unestablished migration-apply mechanism (Phase 7 closeout §2; O2 §9) | Open | Codex: scope a provenance check (for example the Supabase GitHub integration's settings, read by the owner). It bears on S2 (§4, Q-S2-5) |
| S1-4 | **R5 Supabase, six expected names missing as exact names:** `JOB_LIFECYCLE_ENABLED`, `LOVABLE_API_KEY`, `MERCURIUS_MONEY_MODE`, `RESEND_API_KEY`, `TEAM_NOTIFICATION_EMAIL`, `TEAM_NOTIFICATION_FROM`. Five entries withheld and unidentified | Open | Codex and the owner. The source reading below suggests the absences are consistent with closed gates and legacy-only use. It is not evidence of hosted behaviour |
| S1-5 | **R5 Vercel:** names per environment not observed. A-6 cannot move past Partial without them | Open | The owner: prepare the scratch link (§3 R5) and authorize a dated run (§7 block 5) |
| S1-6 | **R7 / P8-D2:** one daily interval exceeds 24 h by 4.021 s. PITR add-on billing status unverified. RPO 24 h not demonstrated (no F-3 drill) | Open | The owner: P8-D2. The PITR dashboard observation. S8 drill |
| S1-7 | **AG-1 / P8-D1:** two admins. R2b and the private label comparison not run. `verified_mfa=0` across admins; one admin has never signed in (counts only) | Open | The owner: R2b, then AG-1 by ordinal (§4 card). The MFA rule is an open MTS decision (S7) |
| S1-8 | **Process:** one owner authorization was acted on by two sessions (R5 Supabase retry). The R1 CLI-path gap and the §3 exit-2 metadata wording are recorded as procedure points | Open | Codex: amend the runbook, for example "one authorization, one named session"; the R1 tool-path step |
| S1-9 | R6 (project upload limit, dashboard) | Optional, not run | The owner, if wanted |

**Source reading for S1-4** (repository `777cbbc`; it shows what the source does, not what is deployed or configured, and R4 shows versions, not code). If deployed code equals source:
- `JOB_LIFECYCLE_ENABLED` absent → `job-lifecycle-worker` answers 503 "Lifecycle processing is inactive". This is consistent with the scheduler staying closed (PD-1), and R2 found no cron.
- `MERCURIUS_MONEY_MODE` absent → `_shared/moneyCheckoutHandler.ts`, `refund-invoice` and `stripe-webhook` refuse before any Stripe call (`MONEY_NOT_ACTIVATED`). This is consistent with payment staying closed.
- `RESEND_API_KEY`, `TEAM_NOTIFICATION_EMAIL` and `TEAM_NOTIFICATION_FROM` are read **only** by the legacy `vendor-application-notify`. `LOVABLE_API_KEY` is read by that function and by `loyalty-recommend`. Without the transport names the legacy function answers `emailed: false`, **but it first logs the applicant's business name and email to the function log** (`index.ts` lines 58–63). That is a data-handling point for S2 (below). Without `LOVABLE_API_KEY`, `loyalty-recommend` answers 500 "AI not configured".
- A withheld entry could be a variant of any of these names (for example the `whitespace` entry), so none of the six is confirmed absent in every form (S1 §8).

## 3. Remaining S0 items

S0 has had no Codex disposition. Below, the inventory rows S1 evidence bears on. Each is a **proposed** change of state for Codex to accept or revise. None is applied.

| Row | Inventory state now | S1 evidence | Proposed state |
|---|---|---|---|
| A-1 | Unknown / open | `admin=2`; posture counts; R2b not run | Stays open until R2b and AG-1 |
| A-2 | Partial | Every R2 A2 row equals the replay. R3: 1,182 of 1,195 objects equal; R3-1 explained; R3-2 open | Partial, with the drift check run once; R3-2 the only open difference |
| A-4 | Absent; hosted state unknown | Deployed, ACTIVE, v101, `verify_jwt=true`; no database webhook, cron or `/functions/v1/` caller | Absent (still deployed); hosted state known as of 2026-12-12 |
| A-5 | Unknown | Function present (md5 equal to baseline); no trigger executes it; no client execute grant | Present (detached), as of 2026-12-12 |
| A-6 | Partial | GitHub 0/0; Supabase partial; Vercel not run | Partial |
| B-2 | Partial | Hosted bucket settings equal to migrations; the public buckets have no size or MIME limit; aggregate counts recorded | Partial (S4) |
| D-5 | Absent (C-7: "stays Absent until a comparison has run") | A comparison ran on 2026-12-12 | Partial: one comparison run; no repeatable CI drift check (S5) |
| F-1 | Unknown | Daily physical backups observed, PITR off, plan Pro, one interval of 24 h + 4.021 s; no drill | Partial; P8-D2 open |

Also open in S0:
- **G-1 ADR mapping:** not done. ADRs 7–10 are not mapped to DEC entries.
- **Sequence and decisions:** S2–S9 and P8-D1..P8-D8 are not approved.
- **Carried items:** K-10 and K-12 stay open. Phase 7's carried gates stay pre-booking.

## 4. Proposed S2 scope (for Codex to bound; not authorized)

S2 in the inventory: "Notification hardening (A-3) and legacy Edge removal from source (A-4)". The proposal splits it into two PRs, so the migration and the hosted undeploy keep separate gates.

### S2a: legacy `vendor-application-notify` removed from source (no migration)

- **Change:** delete `supabase/functions/vendor-application-notify/`, its `supabase/config.toml` block, its entries in `scripts/check-edge.sh` and `scripts/test-edge.sh`, and its cases in `supabase/runtime-tests/handler_test.ts`. Update `governance/EDGE-FUNCTION-RECOVERY.md`. Leave `EDGE-FUNCTION-INVENTORY.json` as the dated 2026-09-03 record.
- **Why safe in source:** no caller in `src/`, `supabase/migrations/` or another function, at `777cbbc` (`git grep`). R2 found no database webhook, cron job or `/functions/v1/` caller on hosted.
- **Acceptance:** Edge checks (`check-edge.sh`, `test-edge.sh`, runtime handler tests) pass with 10 functions; CI green. The S1 scripts keep their `vendor-application-notify` probes (they detect a hosted webhook to it).
- **Hosted undeploy (G3-09):** a separate dated owner instruction, then an R4-style readback through the filter. It is not part of the PR. Order question Q-S2-5.
- **Data handling:** the deployed function, if its code matches source, logs an applicant's email when transport is unset (§2). Undeploying it ends that. Reading or purging past logs is not proposed.

### S2b: notification table hardening (A-3, P8-1, PD-10), one additive migration

Current source facts (`777cbbc`):
- `public.notifications` has RLS on. There are five policies: recipient SELECT, UPDATE and DELETE of own rows; admin SELECT of all; admin INSERT of any row (`20260427132942`).
- Table grants: `authenticated` SELECT, UPDATE, DELETE; `service_role` ALL (`20260729105050`). Whether `authenticated` also holds INSERT through default privileges is **not established** offline. R3 shows hosted `public.notifications` identical to the replay (owner, RLS, columns, constraints, indexes, five policies, grants, one trigger). S2 can therefore be characterized on a clean replay without a hosted read.
- The recipient UPDATE policy is row-scoped only: a recipient can rewrite `title`, `body`, `link`, `type`, `severity` and related ids of their own rows, not just `read_at`.
- M1-A's `audit_capture_communication` trigger copies a new row into an open audit capture. With **no open capture it returns without recording** (`20261215001000`). A direct admin INSERT, where the grant allows it, is therefore not audited.
- There is no dedupe or event key (M1 D-1).

Proposed bounded change:
1. **Characterize first:** on a clean replay, pin the effective table and column grants and the five policies in a new SQL test, before any change.
2. **Column-scoped recipient UPDATE:** revoke table UPDATE from `authenticated`; grant UPDATE (`read_at`) only. Keep the row policy. Test: a recipient can set or clear `read_at` on their own row and cannot change any other column or another user's row.
3. **Admin INSERT through an audited path only:** drop the direct-insert policy (and any INSERT grant to `authenticated`). Where admins need to send a message, use an existing audited command that opens an M1-A capture. If none fits, that is a product question, not invented here (Q-S2-2). Test: a direct admin INSERT is refused; the audited path inserts and captures.
4. **Dedupe key:** a nullable `event_key text` with a partial unique index on (`user_id`, `event_key`) where it is not null. No existing producer is restated in S2. Producers in the money fingerprint or the matcher pin stay untouched (Q-S2-3). Test: two inserts with one key for one user, the second refused or ignored, per the chosen semantics.
- **Not in S2b:** recipient DELETE of own rows (M1 F-2) stays. Restricting it is a product semantic under MPS §10 "auditable" (Q-S2-4).
- **Acceptance:** new SQL suite; full SQL and concurrency suites; clean replay; the money fingerprint and matcher pin unchanged; bell and notification browser specs green; CI green.
- **Release:** per DEC-2026-037, a dry run, then `db push` before merge, each by owner authorization. The migration stays additive in effect: the live site must keep working between push and deploy. Step 2 must not break the app's mark-read calls. At `777cbbc` every client write to `notifications` in `src/` (`src/hooks/useNotifications.ts`, `src/lib/ownNotificationsController.ts`) is `.update({ read_at: now })`, and `src/` has no client insert or delete. Recheck before writing the migration.

## 5. Questions for Codex

| # | Question |
|---|---|
| Q-S0-1 | Accept or revise the proposed inventory states in §3 (A-2, A-4, A-5, D-5, F-1 especially), and give S0's disposition of the sequence |
| Q-S1-1 | R3-2: disposition, or the scope of a follow-up read |
| Q-S1-2 | R4 provenance and the shared update time: is a provenance check in S1, S2 or S7? |
| Q-S1-3 | The six missing and five withheld secret names: record as consistent with closed gates and legacy use, or scope a further step (for example the owner reading names in the dashboard)? |
| Q-S1-4 | Process: add "one authorization, one named session" to §3's common rules? |
| Q-S2-1 | Split S2 into S2a (source removal) and S2b (migration) as proposed? |
| Q-S2-2 | Does any admin flow need to insert notifications directly? If yes, which audited command carries it? |
| Q-S2-3 | Dedupe key semantics: refuse or ignore a duplicate? Is it acceptable that S2 adds the key without restating any producer? |
| Q-S2-4 | Keep recipient DELETE (M1 F-2) out of S2? |
| Q-S2-5 | Hosted undeploy timing for `vendor-application-notify`: before or after S2a merges? And given S1-3, could merging function-source changes trigger a deployment through an integration? |

## 6. Not done

No hosted read, write, migration, dry run, push, undeploy, account or role change, merge, deployment or activation. No local reset (the `phase5-isolated` stack was not running and was not started). Booking, payment, scheduler and email stay closed. Sentry stays dormant; O3b stays postponed. AG-1, K-10 and K-12 stay open.
