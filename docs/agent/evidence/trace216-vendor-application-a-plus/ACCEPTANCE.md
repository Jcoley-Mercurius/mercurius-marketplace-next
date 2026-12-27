# TRACE-216 acceptance dispositions (VA5-01 to VA5-32) — 2026-12-27

PASS means the named automated check or capture exists and passed in this container (Chromium only, all writes mocked in the browser). It is not owner or Codex acceptance. Spec = `tests/e2e/vendor-application.spec.ts`; TRACE-105 spec = `tests/e2e/vendor-service-areas.spec.ts`; form unit = `tests/unit/vendor-application-form.test.ts`; submission unit = `tests/unit/vendor-application-submission.test.ts`. Captures are in this folder.

| ID | Disposition | Evidence |
|---|---|---|
| VA5-01 | PASS | Spec "the route has its own focused header and footer; other routes keep the shared header"; `vendors.spec.ts` (amended assertion plus three other routes); `public-white-surfaces.spec.ts` unchanged and passing |
| VA5-02 | PASS; image placement REVIEW REQUIRED (owner) | Spec "the welcome appears on the first step only…"; `01-business-*.jpg`; rate from `STANDARD_COMMISSION_LABEL`; manifest updated |
| VA5-03 | PASS | Spec "progress names the current step…", "review shows what was entered and each Edit returns to review", "reduced motion…" |
| VA5-04 | PASS | Form unit "years in business"; spec "a blocked step lists every problem…" (2.5, -1, 101, text refused; 0 accepted) |
| VA5-05 | PASS | Same spec test (email, five required items); TRACE-105 spec "required contact, area and license fields…"; `07-contact-error-*.jpg` |
| VA5-06 | PASS | TRACE-105 spec "service area step lists Lee County only" at 320 and 1440; payload test |
| VA5-07 | PASS | Spec "services: primary category first…", "a service retired before submit…"; payload carries ids |
| VA5-08 | PASS | Spec "services: primary category first, search, selected-only, collapse, remove and the Other rule" |
| VA5-09 | PASS | Spec "a catalog that cannot be read…", "an empty catalog…", "a service retired before submit…" |
| VA5-10 | PASS | Form unit "needs a listed service even when Other is described", "needs a description…"; spec and TRACE-105 spec; existing `vendor-application-services.test.ts` passing |
| VA5-11 | PASS | Form unit "counts Other as one of the 50 service entries"; spec "the 50-entry cap counts Other and stops further ticks" |
| VA5-12 | PASS | TRACE-105 spec (license required, insurance and documents optional); reflow test ticks "Other certification" |
| VA5-13 | PASS | Form unit "document selection" (empty, over 10 MB, wrong type, long name, cap); the exact 10 MB boundary is covered by the existing shared-helper tests, not re-tested here |
| VA5-14 | PASS | Spec "documents: bad files are refused with a reason, good ones stay, nothing is sent before submit"; `08-document-error-*.jpg` |
| VA5-15 | PASS | Spec "review shows what was entered…"; TRACE-105 spec commission sentence; `05-review-*.jpg` |
| VA5-16 | PASS (Contact and Services edits exercised; Business and Credentials edits share the same handler and are not separately tested) | Spec "review shows…", "a service retired before submit…" |
| VA5-17 | PASS | Spec payload assertion (`intake: { trap: "", elapsedMs }`); `intake-protection.test.ts` passing in `npm run check`; no API file changed |
| VA5-18 | PASS | Spec "one submit interaction sends one request and the unchanged payload" (double click and Enter, one POST, disabled "Submitting…") |
| VA5-19 | PASS | Spec "a 400 is a known refusal…", "a 429 is a known refusal…"; submission unit |
| VA5-20 | PASS | Spec four "…is an unconfirmed save" tests; submission unit (eight response shapes and a timeout); `09-save-unknown-*.jpg` |
| VA5-21 | PASS | Spec "one submit interaction…" (no upload or finalize request; "No documents included") |
| VA5-22 | PASS | Spec "documents transfer privately after the save and the receipt counts what was confirmed" |
| VA5-23 | PASS | Spec seven "after a confirmed save, …" tests; submission unit; `10-partial-receipt-*.jpg` |
| VA5-24 | PASS by diff inspection; REVIEW REQUIRED for a real private upload and finalize, which were not run | No file under `src/app/api` or `supabase/` changed; paths and tokens asserted absent from the page |
| VA5-25 | PASS | Spec receipt assertions; `06-receipt-*.jpg`, `10-partial-receipt-*.jpg` |
| VA5-26 | PASS for in-page links and storage; the browser Back button cannot be intercepted and `beforeunload` was not driven in a test (REVIEW REQUIRED by hand) | Spec "leaving with entries asks first…", "leaving through the dialog…" |
| VA5-27 | REVIEW REQUIRED | Twenty captures compared with the twenty references (PR table). Geist is not applied on public pages (pre-existing, record D-1). Owner visual acceptance outstanding |
| VA5-28 | PASS at 320, 390, 768, 1440 with long names and a 52-service catalog; 200% zoom by hand NOT RUN | Spec four "…every step and the receipt reflow, pass axe and keep 44px targets" tests; `*-320.jpg`, `*-768.jpg` |
| VA5-29 | PASS for axe (WCAG 2.2 AA tags) on every state and width, keyboard path on step 1, focus targets, 44 px targets; screen reader NOT RUN | Spec reflow tests, "keyboard: the first step can be completed without a pointer" |
| VA5-30 | PASS | `light-only.spec.ts`, `public-white-surfaces.spec.ts`, secret scan in `npm run check`; no analytics call, no dependency or API change in the diff |
| VA5-31 | PASS | `vendors.spec.ts`, `home.spec.ts`, `security-headers.spec.ts` |
| VA5-32 | REVIEW REQUIRED | `TEST-RESULTS.md`; Node 22 instead of 24; Codex review and owner acceptance outstanding; not merged, not deployed |
