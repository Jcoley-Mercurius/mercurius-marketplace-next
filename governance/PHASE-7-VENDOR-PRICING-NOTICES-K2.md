# Phase 7 closeout item 2 — vendor pricing notices without operator reasons (TRACE-162, K-2)

**Status (2026-12-06 ET): implemented for Codex review on branch `claude/phase7-k2-reason-notice` from `main` `1c87500` (#262 merged). Not merged, not pushed to hosted, not production-verified.** Not F1 completion or Phase 7 acceptance.

- **Authority:** [DEC-2026-077](DECISION-LOG.md) (card line K-2, approved 2026-12-06 ET): DEC-2026-076 row 7 ("New notices stop copying free-text reasons into the stored title and body. Existing rows are unchanged.") applies to the vendor rows written by `admin_publish_package_draft` and `admin_suspend_package`, new rows only. Its condition: before changing copy, show where the vendor can read the reason on an access-checked page, or stop and report.
- **Instruction:** the owner's instruction of 2026-12-06 ET to implement DEC-2026-077 / K-2 as one bounded Phase 7 PR, recorded in [OWNER-APPROVALS](OWNER-APPROVALS.md) ("Phase 7 vendor pricing-notice reasons — 2026-12-06"). It authorizes the implementation, tests, records, a push and a PR for Codex review. It does not authorize a hosted query or push, merge, deployment, email or activation.
- **Scope:** [closeout checklist](PHASE-7-FOLLOW-UP-REGISTER.md#phase-7-closeout-checklist--2026-12-06-et) item 2; G3-05 for the two vendor producers (NM-1 N-PRC-03, N-PRC-04). Other K-card lines stay undecided.

## What this slice does not do

No hosted query, dry run or migration push. No merge, deployment, production check, email or activation. No change to `notify_user`, the notifications table, its RLS or grants, or any existing notification row. No change to a money-fingerprinted function (the 61 in `scripts/promotion-money-fingerprint.sql`) or to matching. No other producer changes: `create_recurring_visit_core` (N-REC-01) still waits for PD-4. O3b stays postponed; Sentry reporting stays dormant.

## 1. The condition: where the vendor reads each reason

Shown before any copy was changed, on a clean local replay of `main` `1c87500` (248 migrations).

| Reason | Stored by (unchanged) | Reader | Page | Access checks |
|---|---|---|---|---|
| Publish reason (`admin_publish_package_draft`, with or without the vendor's approval) | `private.vendor_package_price_corrections.reason` (one row per publish; `changes` lists the new price levels, or `{"kind":"quote"}` for a quote with no levels). Also `operator_package_drafts.publish_reason` and the `published` draft event's note | `vendor_my_package_price_corrections()` (`20261016001000`, never restated): security definer, raises 42501 without a session, returns only rows whose provider's `user_id = auth.uid()`, with package name, changes, reason and time, not the actor | **`/vendor/packages`** (the notice's link): "Price changes by Mercurius" panel (`VendorPriceCorrections`), shown in `VendorPackagesManager`. Also on `/vendor/pricing` | `src/proxy.ts` requires a session with the vendor role for `/vendor/:path*`; `src/app/vendor/layout.tsx` re-checks `has_role(…, 'vendor')`; the reader filters by `auth.uid()` |
| Pause reason (`admin_suspend_package`) | Same table, `changes = [{"kind":"suspended"}]` | Same reader | Same panel: "Listing suspended by Mercurius" with "Reason: …" | Same |

Evidence: SQL 141 F (the vendor reads the publish, approved-publish and pause reasons; another vendor reads only its own; a homeowner reads `[]`; anon is refused; the actor is not returned), SQL 080's existing "the vendor sees why", the browser tests "the pricing notices' destination shows the publish and pause reasons" (`vendor-listing.spec.ts`, `/vendor/packages`) and the existing "the vendor sees what Mercurius changed and why" (`vendor-prices.spec.ts`, `/vendor/pricing`).

Limits, all pre-existing and unchanged: the reader returns the vendor's 50 most recent price-history rows (the panel shows three and folds the rest); the panel renders nothing if the read fails; a provider with no account has no vendor to read it (and gets no notice, as before). An older reason past the 50 is still in the operator history (`admin_package_price_corrections`). Nothing was found that makes either reason unreachable, so the condition is met and the copy was changed.

## 2. What changed

| Area | Change |
|---|---|
| Migration `20261213001000_phase7_k2_vendor_pricing_notice_reasons.sql` | Restates `admin_publish_package_draft` and `admin_suspend_package` with `create or replace` from `pg_get_functiondef` on the clean replay of `1c87500`. Only the vendor notice body differs (plus a comment above it): `<package name>: <reason>` → `<package name>: the reason is under Price changes by Mercurius in Pricing & Packages.` Titles (`Mercurius published a price for you`, `Your approved price is live`, `Mercurius paused one of your prices`), type, severity, link `/vendor/packages`, recipient and related provider are unchanged. No DML on `notifications`. |
| `src/lib/vendorNotificationPresentation.ts` | The fixed vendor copy for N-PRC-03/04 now says where the reason is: "… Check Pricing & Packages for your current prices. The reason is under Price changes by Mercurius." Still nothing from the row is shown (DEC-2026-065). |
| `src/components/vendor/VendorPriceCorrections.tsx` | Panel description names published prices too: "Prices Mercurius published or corrected for you and any listing Mercurius paused, each with its reason." The rest is unchanged. |
| Operator copy (`PackageDrafts.tsx`, `VendorServiceActions.tsx`, `admin/pricing-reviews/page.tsx`) | Kept true: "The vendor is notified with your reason" → "The vendor is notified and can read your reason in Pricing & Packages" (and equivalents). `VendorServiceActions` said the vendor "sees this reason in their inbox", untrue since DEC-2026-065 hid stored text. "Enter the reason. The vendor will see it." stays (still true). |
| Tests | SQL 141 new; SQL 080, 091, 099 changed on purpose (§3); unit and browser tests (§3). |

## 3. Tests

**SQL 141** (new, 52 assertions; synthetic data, rolled back):
- **A** publish without approval: stale read (40001) and blank reason refused as before; result keys and values unchanged; exactly one new row, to the bound vendor, with the fixed body; the reason in the price history, the draft's `publish_reason` and the event note; the package is live without a review flag. **Replay:** a repeated publish is refused ("already published", P0001) and writes no notice or package.
- **B** publish with the vendor's approval: "Your approved price is live", fixed body; no email claim from publishing.
- **C** provider with no account: not notified, no row; the history keeps the reason.
- **D** suspend: stale read and blank reason refused; result keys unchanged; one row, `warning`, fixed body; history has both reasons and the suspension; the listing is paused; no email claim. **Replay:** a repeat is refused (55000), a repeat from the earlier read is refused as stale (40001); neither writes a notice or history row.
- **E** permissions: a vendor, a homeowner and anon cannot publish or suspend (42501); refused calls write nothing.
- **F** access, as §1.
- **G** sweep: no notice carries any synthetic reason; the four new rows name the package and point to the history; an existing row in the old shape (`<name>: <reason>`) is byte-identical afterwards.
- **Z** md5 and ACL of the two restated functions (`31cc3d17…`, `0fd6b661…`; ACL `{postgres=X/postgres,authenticated=X/postgres}`, as on `main`); the promotion-money fingerprint `61|eb3f9702…` is unchanged.

**Changed on purpose:** SQL 080 #39 (approved publish row: body now fixed text), SQL 091 `pg_temp.notice` (joins on the fixed body), SQL 099 #9 (the two Custom Quote notices carry the fixed body and not the reason). Each still asserts the recipient, title and link.

**Mutation:** restoring the `main` definitions on the stack failed SQL 141 (6: A, B, D, G ×2, Z), 080 (1), 091 (2) and 099 (1); re-applying the migration passed them.

**Unit:** `vendor-notification-presentation.test.ts` adds "vendor pricing notices (K-2)": the old reason-bearing body and the new fixed body render identical fixed copy for all three titles; neither the reason nor the package name is shown; the copy names "Price changes by Mercurius". The existing sweeps (no stored text, each description says Check/Open) still pass.

**Browser:** `vendor-listing.spec.ts` adds "the pricing notices' destination shows the publish and pause reasons" (`/vendor/packages`, 320 px, axe on the panel, no horizontal overflow). Mocked readbacks only.

## 4. Decisions and deviations for Codex review

1. **Package name kept.** The stored body keeps the package name before the fixed sentence. It is the price's display name (public on the storefront once live), not a reason. Row 7 is about free-text reasons; removing the name too would be a wider change than approved.
2. **Wording.** The stored sentence and the vendor presentation sentence are Claude's drafting; the owner approved the rule, not the sentences. Both point to the panel by its heading.
3. **Presentation copy changed.** DEC-2026-065's fixed copy for N-PRC-03/04 now names where the reason is. Without it the notice gives no route to the reason other than its link.
4. **Operator promises.** Three operator strings that said the vendor is notified "with your reason" (or reads it "in their inbox") were reworded so they stay true. Their reason fields and validation are unchanged.
5. **NM-1 not edited.** N-PRC-03/04 in the [notification contract](PHASE-7-NOTIFICATION-CONTRACT.md) still describe the old body; NM-1 is a dated characterization, so this record supersedes those two cells for new rows.

## 5. Verification (local, synthetic data only)

Isolated stack `mercurius-phase5-isolated`, clean `supabase db reset` replaying 249 migrations (248 on `main` + `20261213001000`).

| Check | Result |
|---|---|
| SQL suite (`supabase test db`, clean replay) | Result: PASS — 134 files, 10,066 assertions (133 files before this slice plus SQL 141) |
| SQL 141 | 52 / 52 |
| SQL 080, 091, 099 (changed) | pass (in the suite) |
| Mutation (`main` definitions restored) | 141: 6 fail; 080: 1; 091: 2; 099: 1; all pass again after re-applying the migration |
| Unit (`vitest run --exclude '.phase5-local/**'`) | 104 files, 1,735 tests passed |
| Lint; secret scan | `eslint` on the seven changed source and test files: exit 0 (the full `npm run lint` was OOM-killed on this 5.6 GB host while the stack ran; CI runs it); `npm run scan:secrets`: passed |
| Browser | not run locally (host load 8–25 during the session); the new spec runs in exact-head CI (§5.1) |

### 5.1 Exact-head CI

To be recorded after the push.

## 6. Rollout and rollback (each hosted step needs the owner's separate authorization)

1. Codex reviews this PR; exact-head CI.
2. Before merge (DEC-2026-037): read-only readback, then `supabase db push --linked --dry-run` (expect only `20261213001000`), then `supabase db push --linked`.
3. Readback after the push: the migration is recorded; the two md5s in SQL 141 Z; the money fingerprint `61 | eb3f9702…`; grants unchanged.
4. Merge is the release. The stored-text change and the UI change are independent: the old vendor page already shows fixed copy whatever the body, and the old operator copy is only inaccurate, not unsafe; either order is safe.
5. Rollback: forward fix. Restating the `1c87500` definitions would bring the reason back into new rows; rows written meanwhile stay as written.

## 7. Still open

G3-05 is not completely resolved until N-REC-01 (`create_recurring_visit_core`, PD-4, card K-4) lands. All other closeout items and card lines (K-1, K-3..K-13) are unchanged by this slice.
