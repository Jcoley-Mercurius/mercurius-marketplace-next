# Phase 7 O1 — structured-log coverage for API routes (TRACE-162)

**Status:** **IMPLEMENTED FOR REVIEW (Codex).** Not merged or deployed. No migration, hosted query or action, provider setup, email activation, scheduler, booking or payment change. Not Phase 7 acceptance. It approves no deferral.
**Base:** `main` `33ba3d5` (#221 and #222 merged; no open PRs), re-fetched 2026-11-29 ET before work.
**Branch:** `claude/phase7-o1-structured-logs`.
**Date:** 2026-11-29 (America/New_York).
**Authority:**
- The owner's O1 instruction (2026-11-29 ET).
- [Scope-freeze proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) MR-4 → package O1: "the 11 routes and two helpers on `mercurius.oplog.v1` with correlation IDs; repository check against direct `console.*` in `src/app/api`".
- CFG-011: no secrets or unnecessary personal data in logs.
- MTS §11; roadmap Phase 7: "PII-safe structured logs, and correlation IDs".
- The existing logger: [7.1 record](PHASE-7-APPLICATION-NOTIFICATION-TRACING.md) (TRACE-151) and its v2 extension (TRACE-154).

## 1. Outcome

Every API route now logs only through `src/lib/observability/operationalLog.ts`, and so do the helpers those routes import. Each line is a fixed-key JSON record.

- **Correlation:** each request mints one server correlation ID. The route passes it to its helper, so the route's lines and the helper's lines share it.
- **Excluded:** request bodies, email addresses, phone numbers, ZIP codes, tokens, keys, storage paths, provider and database messages, and raw errors.
- **Unchanged:** responses, statuses, headers and business behavior.

## 2. Characterization (before, at `33ba3d5`)

`grep console.` over `src/app/api`: 11 of 18 routes. A transitive scan of every file the 18 routes import found two helpers. This matches MR-4.

| Route or helper | What it logged before |
|---|---|
| `early-access` | Raw caught error (message, stack, properties) |
| `early-access/manage` | Raw caught error |
| `early-access/unsubscribe` | Raw caught error |
| `request-coverage` | Raw caught error, e.g. a database error |
| `invitations/open` | Refusal: attempt and the database `details`. Failure: attempt and `error.message`. Auth messages can carry the recipient address |
| `renewal-documents` (upload URL) | Raw caught error, including storage errors that name the object path |
| `renewal-documents/retention` | Storage warning: `documentId`, action and `storageError.message` (names the path). Failure: raw error |
| `renewal-documents/uploads/retention` | Storage warning: action and `storageError.message`. Failure: raw error |
| `vendor-applications/retention` | Storage warning: `applicationId`, action and `storageError.message`. Failure: raw error |
| `vendor-applications/documents` | Raw caught error, including storage errors with paths |
| `admin/package-draft-emails` | `draftId` and `error.message` |
| `src/lib/earlyAccess.ts` (helper) | Free-text refusal reason (`trap`, `too_fast`, `email_limit`, `ip_limit`) |
| `src/lib/draftEmailNotices.ts` (helper) | Free text with `draftId`, attempt, outcome and a database code |

None of these lines carried a correlation ID. The other seven routes were already on the logger: `vendor-applications`, `admin/application-notifications`, `contact-submissions`, `renewal-documents/submit`, `admin/owner-emails`, `webhooks/resend` and `admin/email-evidence-probe`.

## 3. What changed

### 3.1 Logger (`operationalLog.ts`, additive only)

- **Events:** 19 new v2 events (below). The schema version stays fixed per event name. No v1 or existing v2 event changed.
- **Routes:** 11 new route names, one per migrated route.
- **Source kinds:** `package_draft` (the draft UUID) and `provider_invitation` (the invitation-attempt UUID from the link, never the key).
- **Error codes:**
  - `invitation_link_invalid` and `invitation_open_limit`: the invitation refusal's database detail, reduced to one of two codes.
  - `auth_error`: Supabase Auth errors (`__isAuthError`, `AuthApiError`, `AuthRetryableFetchError`). Before this, they were `unexpected`.
- **Levels:** `.not_sent` is `error`. `.storage_step_error` is `warn`, as the old `console.warn` was.

| Route (`route`) | Events | ID fields |
|---|---|---|
| `early_access_submit` | `early_access_submission.refused` (helper, `intake_*` codes), `early_access_submission.failed` | none |
| `early_access_manage` | `early_access_manage.failed` | none |
| `marketing_unsubscribe` | `marketing_unsubscribe.failed` | none |
| `request_coverage` | `request_coverage.failed` | none (the ZIP is not logged) |
| `invitation_open` | `invitation_open.refused`, `invitation_open.failed` | `provider_invitation` / attempt |
| `renewal_document_upload` | `renewal_document_upload.failed` | none |
| `renewal_document_retention` | `renewal_retention.storage_step_error`, `renewal_retention.failed` | `renewal_document` / document, once the body names one |
| `renewal_upload_retention` | `renewal_upload_retention.storage_step_error`, `renewal_upload_retention.failed` | none (only a storage path names the upload) |
| `application_document_retention` | `application_retention.storage_step_error`, `application_retention.failed` | `application_id`, once validated |
| `application_document_finalize` | `application_document_finalize.failed` | `application_id`, only after the upload grant confirms it |
| `package_draft_email` | `package_draft_email.failed` (route), `.not_sent`, `.record_failed`, `.provider_result` (helper) | `package_draft` / draft; `mode`; `attempt` |

### 3.2 Routes and helpers

- Each route creates `{ route, correlationId: createCorrelationId() }` at entry and adds `duration_ms` to its own lines.
- `submitEarlyAccess(supabase, body, ip, trace?)` and `deliverDraftEmail(client, draftId, mode, send?, trace?)` take the route's trace. A direct call without one gets its own ID under `unattributed`, as `deliverOwnerEmail` already does.
- The client's `x-correlation-id` header and any body field are never read.
- No response gains a header or field. The correlation ID is not returned to the client.

### 3.3 Guards

- `eslint.config.mjs`: `no-console: error` for `src/app/api/**/*.ts`.
- `tests/unit/api-logging-guard.test.ts` covers what ESLint does not:
  - it walks every API route and, transitively, every repository file those routes import (`@/…` and relative imports);
  - it fails on any `console.*` call outside the logger;
  - it pins the 18 routes and checks that the two MR-4 helpers are reached.

### 3.4 Tests

`tests/unit/api-structured-logs.test.ts` (37 tests) uses synthetic sentinels and fake Supabase clients. It drives 17 scenarios across all 11 routes, covering failure and refusal paths. The sentinels include email, phone, ZIP, tokens, the invitation key, the finalize token, storage paths, the retention reason and key, database message, detail and hint, Auth and storage messages, the service-role key, a client correlation header, the vendor name and the recipient.

- **Exclusion:** every line has exactly the 16 v2 keys and no sentinel. It contains no `stack`, `Error:`, URL or `@example`. ID fields are UUIDs only.
- **Correlation:**
  - `createCorrelationId` is observed. Exactly one ID is minted per request, and every line of that request carries it, including helper lines.
  - Across 34 requests, all IDs are distinct.
  - Four scenarios log more than one line in a single request: the three retention routes and the draft-email helper.
- **Logger failure:** with every console method throwing, each scenario's status, body and headers equal those with a working sink. A thrown value whose every property read throws still reduces to `unexpected`, and its response is unchanged.

**Changed on purpose:** `tests/unit/email-evidence-ledgers.test.ts:248`. It pinned the old free-text message and now asserts the structured `package_draft_email.not_sent` line.

## 4. Verification evidence (local, 2026-11-29 ET)

| Check | Result |
|---|---|
| `npm run typecheck` | Pass |
| ESLint on the changed and new files | Clean (0 errors, 0 warnings) |
| `npm run scan:secrets` | Pass |
| `npx vitest run --exclude '.phase5-local/**'` | 91 files, 1,525 tests passed. The exclusion skips git-ignored local worktree copies |
| Targeted: new tests, plus `email-evidence-ledgers`, `invitation-open-link`, `posthog-routes`, `early-access`, `application-notification-tracing`, `owner-email-ledger`, `resend-webhook` | Pass |
| Response parity with `main` | Harness: snapshot all 17 scenarios' status, body and headers on this branch, then with `main`'s versions of the 14 changed source files. **Identical (0 differences).** The harness was temporary and is not committed |
| Mutations (each reverted after its run) | All caught: a raw `console.warn` added to `earlyAccess.ts` (guard); a raw `console.error` in `request-coverage` (3 tests fail); the logger's `try/catch` removed (17 fail); the draft helper minting its own correlation ID (1 fails); the early-access route not passing its trace (3 fail) |
| `npm run build` | `EXIT=0`, built with CI's synthetic `NEXT_PUBLIC_SUPABASE_*` values, `MERCURIUS_BUILD_WORKERS=1`. The hosted project host appears in 0 files under `.next/server` or `.next/static` |
| Exact-head CI | In the PR body after push |

The draft-email helper initially survived the correlation mutation: it minted its own ID and still passed. The test was strengthened to observe minting before this evidence was recorded.

## 5. Implementation choices for Codex review

| ID | Choice | Why |
|---|---|---|
| I-1 | New events go in the v2 list, so they carry `source_kind`/`source_id` (often null). No v3 schema, no new field | Precedent: the `email_webhook.*` and `email_probe.*` events are v2 with null sources. Adding a field would change every v2 consumer |
| I-2 | The retention step's `action` (quarantine, restore, delete) is **not** logged | v2 has no field for it, and `mode` means initial or resend. Adding it needs a schema decision |
| I-3 | `provider_invitation` / attempt UUID is logged on refusal and failure | It was logged before. It is the link's attempt ID, not the key, and the logger accepts only a canonical UUID. On the refusal path it is unverified input |
| I-4 | Retention document and application IDs come from the request body. They are format-checked by the route and accepted by the logger only as UUIDs | Logged before. They let an operator find the record |
| I-5 | `application_document_finalize` logs `application_id` only after the upload grant confirms it | Before the grant, the ID is unauthenticated input |
| I-6 | `auth_error` added to `classifyOperationalError` | Existing routes that hit an Auth error now report `auth_error` instead of `unexpected`. This is additive, and no existing test pinned the old code |
| I-7 | `package_draft_email.provider_result` is logged only when the outcome is not `sent`, as before | Strict replacement. `deliverOwnerEmail` logs every result; parity there is a separate choice |
| I-8 | The invitation refusal detail becomes `invitation_open_limit` when `details = 'open_limit'`, and `invitation_link_invalid` otherwise | The migration raises only that one detail. Anything else is not copied |
| I-9 | Not-sent and record-failed lines log `attempt` as null when the claim's attempt is outside 1..10,000 | The logger clamps attempts, so 0 would read as 1 |
| I-10 | No correlation ID in responses or headers | The instruction requires unchanged headers. Support can correlate by time and route |
| I-11 | The guard covers API routes and their imports only | MR-4's scope. §6 lists other server logging outside it |

## 6. Unresolved and out of scope

- **Server logging outside the API boundary (not in MR-4, not changed):** `src/lib/providerProfile/publicProfile.ts`, `photoServices.ts` and `publicOffers.ts` log raw Supabase errors from server-rendered pages. `src/lib/requestPhotos.ts:100` logs a count only. `src/lib/analytics/client.ts` is browser code. Whether O1 or O3 should cover page-level server logging is for Codex.
- **Old log text:** searches or runbooks that match the old free-text messages will no longer match. No runbook exists yet (MR-10, V2).
- **TV-10:** production log readback of these lines is not done. It needs a deployment and owner authorization (V3).
- **Log retention** (CFG-011, FD-E) and **error reporting** (FD-D) stay with O3.

## 7. Documentation corrections carried in this PR (owner-requested)

These are in [the proposal](PHASE-7-SCOPE-FREEZE-PROPOSAL.md) and the [7.5G-1 record](PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md). They approve nothing and defer nothing.

1. **Email activation:**
   - TV-7, X-5 and the §9.4 evidence now keep every mandatory step of the [checklist](PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-ACTIVATION-CHECKLIST.md) §3, steps 1–32. That includes the H-8a..H-8e rotation rehearsal with its rotation evidence (steps 22–28), H-3..H-6, H-9 with the expiry readback, H-11 and the step 31 record.
   - A step not run is recorded as not run or unproven, never dropped.
2. **Notification retention:**
   - G3-06 is split into G3-06a (expiry: class, period, removal) and G3-06b (early recipient deletion; current RLS allows recipients to delete their own rows). They are separate policy questions.
   - PD-9 concerns G3-06a only and does not decide G3-06b.
3. **Codex's conversation ruling, recorded verbatim:**
   - "7.5G-1's implementation choices I-1–I-6 are acceptable."
   - It covers I-1..I-6 only, not 7.5G-1's V-1..V-4, its §8.6 release checks or Phase 7 acceptance.
   - The proposal's "no implementation review found" count becomes 10 (7 with design rulings).

## 8. Next

- Codex reviews the diff (I-1..I-11 and §6) and the §7 corrections.
- The owner decides on merge (release under DEC-2026-037). No migration is involved, so no hosted push precedes it.
- TV-10 log readback comes later, under V3 with owner authorization.
