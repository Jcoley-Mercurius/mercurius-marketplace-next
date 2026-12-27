# Vendor application: "Vendor Application 2.0 — A+" (TRACE-216, provisional) — 2026-12-27

**Owner instruction (2026-12-27, Josh):** follow the supplied implementation prompt and handoff (`Mercurius-Vendor-Application-2.0-APlus-Claude-Handoff.zip`: Stage 3 to 5 records, twenty reference captures, acceptance matrix VA5-01 to VA5-32, QA protocol). The handoff states the A+ design is founder-approved; the built page has not been seen by the owner.
**Status:** implemented on branch `claude/youthful-faraday-6b871n`, PR #366. On 2026-12-27 the owner instructed the merge once CI is green ([OWNER-APPROVALS](OWNER-APPROVALS.md)); merging releases it (DEC-2026-037). Independent Codex review, the trace number and the checks in §8 that could not be run here remain open and are owed after release.
**Scope:** presentation and interaction of one public route, `/vendors/apply`. No migration; no change to an API route, RLS policy, storage bucket, token, email, notification, analytics event, approval or invitation rule; no dependency added or upgraded.
**Trace number:** TRACE-216 is the next free number and is provisional until Codex confirms it. No DEC number is taken. The handoff's local ids (VA2-F01 to F13 findings, VA4-01 to 10 references, VA5-01 to 32 criteria) are mapped in §3.
**Supersedes:** the page composition of the application (shared header and footer, toast-only validation, three per-kind dropzones). TRACE-105's field, required/optional, Lee County and catalog rules stand unchanged.

## 1. Before (characterized at `main` `0894751`)

One 862-line client page under the shared `Header`/`Footer`. Steps "Business Basics, Contact Info, Service Area, Credentials, Review & Submit". A blocked step raised one fading toast and marked nothing. Years used `Number.parseInt(value) || 0`, so blank, `2.5` and `abc` were sent as `0`, `2` and `0`. Areas and services were `aria-pressed` chip buttons. Any thrown error, including a response lost after the row was saved, showed "Submission failed", which invited a duplicate. A document failure after a save was a toast over a normal success screen. `console.error` logged the storage error object.

## 2. What changed

| Part | Implementation |
|---|---|
| Shell | Route-local `ApplicationShell`: `<header data-public-header>` with the logo and "Mercurius / Marketplace" wordmark (home), "Need help?" (`/contact`, from 640 px) and "← For Vendors" (`/vendors`); a focused footer with Contact, Privacy policy, Terms of service and the analytics preferences button. The shared `Header`/`Footer` files are untouched and every other route keeps them. |
| Welcome | Step 1 only: "Join the Mercurius network", H1 "Grow your business. Build with Mercurius." (coral-dark "Mercurius."), one photograph captioned "Representative image", "Free to join / No setup fee" and "`STANDARD_COMMISSION_LABEL` commission / On completed jobs" from `src/lib/commission.ts`. No rate is written into the page. |
| Progress | `nav` "Application progress" with an ordered list and `aria-current="step"`. Numbered circles and labels from 1024 px; "Step N of 5", the step name and five segments below. A completed earlier step is a button; later steps are not reachable. |
| Steps | Business; Contact; Service area & services; Credentials & documents; Review. Same fields, required/optional rules and limits as before (§4). Real checkboxes for areas, services and credentials. |
| Services | The live catalog read (same two queries). Primary category first and open; other groups collapsed with selected and total counts; case-insensitive search over service and category names; "Show selected only"; a selected tray with removable entries; one optional Other with a description. The 50-entry cap counts Other and disables further ticks. Loading, read failure with retry, empty catalog and no-match states are distinct. |
| Validation | On Continue: an error summary ("Please review N items before continuing.") that takes focus and links to each field, plus an inline message tied to each field with `aria-invalid` and `aria-describedby`. Entries are kept. |
| Documents | One type select and "Choose file"; a list with name, type, size and Remove. A refused file names the reason and leaves the others. Nothing is sent before Submit. |
| Review | Four sections with Edit. An edit returns straight to Review once valid. Omitted optional fields read "Not provided"; documents read "Selected, not attached yet". Commercial terms come from `standardSplit`. |
| Submission | `src/lib/vendorApplication/submission.ts`, §5. |
| Receipt | "Application received." with the applicant's first name and business, a document statement (all, none, or an amber partial statement with the confirmed count), four next steps, For Vendors and Contact Mercurius. It says pending review, not approval, account or listing, and gives no time estimate. |
| Leaving | In-page links ask "Leave this application?" once anything is entered (`Link` `onNavigate`, documented in the installed Next.js docs); refresh and tab close use `beforeunload`. Nothing after a receipt. State is memory only. |

## 3. Finding and acceptance mapping

| Finding | Where |
|---|---|
| F01 shell and welcome | `ApplicationShell.tsx`, `Welcome` in `VendorApplication.tsx` |
| F02 years coercion | `parseYearsExperience`, `validateStep(1)` |
| F03, F09 contact and error feedback | `fields.tsx` (`Field`, `ErrorSummary`), `validateStep` |
| F04 areas | `ServiceAreaStep` over `LEE_COUNTY_SERVICE_AREAS` |
| F05 services, Other, cap, stale ids | `ServiceAreaStep`, `groupServices`, `staleServiceIds`, `serviceEntryCount` |
| F06 credentials | `CredentialsStep` |
| F07 documents | `CredentialsStep`, `partitionNewDocuments` (shared `validateVendorDocument`) |
| F08 progress and focus | `Progress`, `goTo` |
| F10 session-only state and leaving | `ApplicationShell` guard, `isDirty` |
| F11 review | `ReviewStep.tsx` |
| F12 submission truth | `submission.ts`, `submit` in `VendorApplication.tsx` |
| F13 receipt | `ApplicationReceipt.tsx` |

The disposition of every VA5 criterion, with its test or capture, is in [`ACCEPTANCE.md`](../docs/agent/evidence/trace216-vendor-application-a-plus/ACCEPTANCE.md).

## 4. Contract kept

- **Request:** `POST /api/vendor-applications` with `{ application, documents, intake }`. The `application` object has the same twenty property names, order and normalization, including `availability: null`, lowercased trimmed email, `service_areas` as a comma-joined string, catalog ids in `services` plus one `Other: …` entry. One difference by design: `years_experience` is the validated whole number, never a coerced one. Asserted whole in `tests/unit/vendor-application-form.test.ts` and `tests/e2e/vendor-application.spec.ts`.
- **Intake:** `IntakeTrapField` and `useIntakeGuard` unchanged; `intake` is `{ trap, elapsedMs }` as before.
- **Documents:** same descriptors, same `uploadToSignedUrl` call (private bucket, `upsert: false`), same finalize body `{ applicationId, finalizeToken, paths }`. Paths and tokens are never rendered or logged; the upload failure log line no longer includes the storage error object, which can name the private path.
- **Server:** no file under `src/app/api`, `supabase/` or `src/lib/analytics` changed. The server remains the authority; client checks repeat its limits.
- **Storage:** no `localStorage`, `sessionStorage`, IndexedDB or cookie write; no draft or resume. Asserted in the browser test.
- **Analytics:** no event added. The route sends no form value, file name or search text to analytics (there is no call).

## 5. Submission truth table

Read from the unchanged routes: 400 (`RequestValidationError`) and 429 (intake refusal) are returned before the insert; 201 follows the insert; 500 can follow it.

| Answer to the create request | Shown | Further requests |
|---|---|---|
| 400 | "Your application was not submitted." with the route's sentence; entries kept; the catalog is re-read; Submit enabled | Only on a new deliberate Submit |
| 429 | Same, "Nothing was saved. Your entries are still here." | Only on a new deliberate Submit |
| 500, any other status, lost connection, 60 s timeout, unreadable body, 201 without a UUID `applicationId` | Amber "We could not confirm whether your application was saved." It may have been saved; keep the page open; do not send a second application; Contact Mercurius | None. Submit and Edit stay disabled for the session |
| 201 with an application id | Saved. From here the result is always the receipt | Uploads, then one finalize request when at least one file transferred |

After a save, a missing upload instruction, a failed transfer, a missing finalize token, a finalize refusal, error, timeout, unreadable body, answer for another application or impossible count each leave the receipt in place with the confirmed count: "X of N selected documents confirmed attached", unresolved files "may or may not have reached us", "Do not send a duplicate application." The count is the finalize route's `attachedCount` and nothing else. A synchronous lock allows one create request per interaction (double click and Enter tested).

## 6. Image

No image was sourced, generated or added. The welcome reuses the approved `/vendors` hero (`public/images/vendors/hero-vendors-banner-*.webp`, Higgsfield, `approved_by_owner` 2026-12-24) with its existing alt text and the caption "Representative image"; the placement is added to [`vendors-imagery-manifest.json`](../docs/imagery/vendors-imagery-manifest.json) and awaits owner acceptance. The handoff's reference PNGs, prototype HTML and asset copies are not in the repository.

## 7. Deviations and decisions for review

| # | Item |
|---|---|
| D-1 | **Geist is not applied.** The computed font on this route, as on every public page, is the system stack (pre-existing, recorded under TRACE-215). VA5-27 asks for production Geist; fixing it is a site-wide change outside this slice. Fixed afterwards in TRACE-217 (provisional): the font variables now sit on `<html>`. |
| D-2 | Years field has no "0" placeholder (a placeholder zero reads as an entered value); helper text says "Whole years. Enter 0 if you are just starting." |
| D-3 | After an Edit from Review the button reads "Return to review" instead of "Continue". |
| D-4 | After an unconfirmed save Submit and Edit stay disabled until the page is left, including when the request may never have left the device. The reference shows the disabled Submit; the rule that nothing re-posts is the handoff's. An applicant who was offline must contact Mercurius or start again. Owner/Codex may prefer a different recovery; none is possible without a status lookup, which is out of scope. |
| D-5 | Footer adds Contact, Terms of service and analytics preferences to the reference's Privacy policy link, so the legal and consent links of the shared footer stay reachable. |
| D-6 | "Need help?" is hidden below 640 px, as in the mobile references; Contact remains in the help panel and the footer. Help links inside the form open `/contact` in a new tab so entries are not lost. |
| D-7 | Phone layouts keep 15 to 16 px body and input text (the references render about 13 px), so pages are taller than the references. Inputs at 16 px avoid iOS focus zoom. |
| D-8 | The receipt adds "No documents included" when none were selected, and one line that review times vary and no tracking link is sent. |
| D-9 | Review labels carry counts ("Communities (3)", "Documents (2)"). |
| D-10 | The compact progress bar is used below 1024 px (so at 768 px), where five labelled steps and the help column do not fit. |
| D-11 | The header is not sticky. |
| D-12 | A 400 that reports a retired service rewrites the route's "Refresh the page and choose again." to "Edit your services and remove it.", because a refresh would clear the session-only entries; the retired entry is marked "No longer listed" and blocks the step until removed. |

## 8. Not verified here

Safari, Firefox, a screen reader, a physical phone, 200%/400% zoom by hand, a real upload to private storage and a real finalize against a staging database (all writes were mocked in the browser), `npm run test:db`, Node 24 (the container has Node 22.24; the repository asks for 24), and the project skills named in the prompt that are not installed in the repository (only `.claude/skills/impeccable` exists). Exact commands and counts: [`TEST-RESULTS.md`](../docs/agent/evidence/trace216-vendor-application-a-plus/TEST-RESULTS.md).
