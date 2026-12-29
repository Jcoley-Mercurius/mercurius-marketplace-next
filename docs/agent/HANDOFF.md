# Find a Pro fits large screens; spotlight logo fix (TRACE-222, provisional) — 2026-12-29

- **Base:** `main` `61e6ad0` (PR #413); branch `claude/dazzling-franklin-sfomdx`. No migration, no dependency change.
- **Done:** `/providers` uses `MarketingShell wide` (TRACE-221): content grows from 1440 px, cards go four across from 1440 px, photo `sizes` updated. The spotlight photo no longer shows an initials plate (`ProviderCover plate={false}`); the logo appears once, beside the name.
- **Owner:** reported both on 2026-12-29 with screenshots; PR #416 merged as `7db562f` on "Please merge when you can."
- **Follow-up (PR #417, merged as `1689798` on "Yes please merge"; no independent review):** owner asked to "Fix the spotlight shape and the loading placeholders": spotlight card at least 26rem tall from 1440 px with up to five lines of introduction; placeholders fill two whole rows.
- **Open:** Codex review and trace number. Safari and Firefox not checked. Cards show a photo only when the business has added one linked to a listed service; no code change makes the others populate.

# Home page fits large screens (TRACE-221, provisional) — 2026-12-29

- **Base:** `main` `e55f5a0` (PR #411); branch `claude/festive-ritchie-wodjsn`. No migration, no dependency change.
- **Done:** `/` opts in to a wide layout (`MarketingShell wide`, `.page-wide` in `globals.css`): from 1440 px its header, sections and footer grow with the window. The shared public header uses `container-wide`, so it lines up with page content on every public page. Photo `sizes` updated.
- **Owner:** reported that the desktop home page "doesn't fit the width", saw a preview at 1920 px, and answered "Yes please" to building it as its own pull request, then instructed the merge ("Yes please merge it").
- **Release (2026-12-29):** PR #413 merged to `main` as `61e6ad0` with CI green; deployed. Live page measured after deploy: content 1,325 px at 1440, 1,606 px at 1920, no sideways scroll.
- **Open:** Codex review and trace number. The two 766 px service photos are softer on 2x large screens. Safari and Firefox not checked.

# Authentication Experience 2.0, Concept C+ (TRACE-220) — 2026-12-28

- **Codex review (2026-12-29, after release of #411):** request changes, one P2 (keyboard focus lost after "Try again" on a refused invitation) and P3s; TRACE-220 confirmed. Follow-up on `claude/trace-220-codex-review`. [Record §9](../../governance/AUTHENTICATION-EXPERIENCE-C-PLUS.md).
- **Base:** `main` `aa3ef8c` (PR #368); branch `claude/optimistic-franklin-lt4jrn`. Draft pull request #411 (the draft pull request is slice P5). No migration, no dependency change.
- **Done (P4 of five):** homeowner dashboard status regions on one neutral card (existing words and actions; icon chip on the waiting home only); portal role-check and refusal screens on the task shell in the three layouts. No role check, redirect or route guard changed. 25 browser tests in `tests/e2e/auth-access.spec.ts`.
- **Done (P3 of five):** `/invitation/open` and `/invitation` on the task shell: board headings, one state per outcome, existing governed sentences kept, refusal state with a retry. Scanner-safe landing and the explicit Continue and Accept requests are the existing code. 32 browser tests in `tests/e2e/auth-invitation.spec.ts`.
- **Done (P2 of five):** `/forgot-password` and `/set-password` on the image-free task shell: neutral reset result, four set-password states, validation beside the field, no provider text. Link exchange, password rule, save call and routing are the existing code. 41 browser tests in `tests/e2e/auth-recovery.spec.ts`.
- **Done (P1 of five):** shared `AuthenticationShell` and `/login`, `/login/vendor`, `/register` rebuilt on it; entry photography (two pools of five, one per page load, none on a phone); feedback in the form in Mercurius wording. Auth calls, role routing, continuation and link targets are the existing code. [Record](../../governance/AUTHENTICATION-EXPERIENCE-C-PLUS.md) (preflight, G1 to G8, deviations D-1 to D-8), [evidence](evidence/trace220-authentication-c-plus/EVIDENCE.md).
- **Evidence:** `npm run check` exit 0 (2,546 unit tests after merging `main`). 139 new browser tests across P1 to P4. Whole browser suite run in P5 (next line). The browser suite needs the container's Chromium path (evidence register).
- **Owner:** accepted the plan and P1, stated the six new photographs were generated with ChatGPT and may be used, and asked for the wording fix and the trace number, then accepted P1, P2 and P3 and asked for P4, on 2026-12-28.
- **P5 (2026-12-29):** `main` `3495ccb` merged in; renumbered from TRACE-219 to TRACE-220 because #369 took 219. `npm run check` exit 0. Whole browser suite: 1,737 passed, 2 skipped, 7 failed (six `@visual` tests with no Linux baselines; one intermittent admin contrast scan that passed 4 of 4 on repeat). Draft pull request #411 opened.
- **Release (2026-12-29):** the owner instructed: fix any issues on #411 and merge. Marked ready for review; merged once CI is green and review findings are handled. No migration. Merge deploys to production.
- **Next:** merge the Codex review follow-up; hosted checks listed under Not checked. Superseded plan: owner acceptance of P4, then P5 (combined validation, draft pull request, Codex review request). Stop at each checkpoint.
- **Open:** S05 verification return deferred and S14 vendor status region omitted (no such surfaces); route-protection difference filed as finding 15, not changed. Not checked: screen reader, Safari, Firefox, physical phone, password manager, hosted sign-in.

# Contact submission: uncertain outcomes (TRACE-219, provisional) — 2026-12-28

- **Base:** `main` `aa3ef8c` (PR #368). Branch `claude/nice-lovelace-ewoz8h`, restarted from `main`. No migration, no dependency change. Owner instruction 2026-12-28: open a pull request and merge once green.
- **Done:** a route `500` is read as unconfirmed, not as a refusal, and its wording is neutral; a saved submission whose owner email cannot be scheduled answers `201`. Record: [§6b](../../governance/HELP-CENTER-CONTACT-C-PLUS.md).
- **Evidence:** unit tests on the real route with stand-ins; a real-database test with a stand-in email provider and the Owner Emails readback, run by the CI lifecycle job (`scripts/contact-route-integration.mjs`): 6 of 6 passed on `7506589`. It cannot run in the implementation container: the image hosts are outside its network allowlist.
- **Open:** Codex review and trace number; F-1 (`201` on scheduling failure) for review; F-2, the route is not idempotent and a second send stores a second row, to be raised as its own slice (needs a schema and contract change).

# Help Center & Contact 2.0, Concept C+ (TRACE-218, provisional) — 2026-12-27

- **Base:** `main` `889b5c4` (PR #367) merged in; branch `claude/nice-lovelace-ewoz8h`; PR #368, merged to `main` as `aa3ef8c` on 2026-12-27 on the owner's instruction and deployed. No migration, no dependency change.
- **Done (Slices 1 to 3):** `/faq` rebuilt as the Help Center and `/contact` rebuilt on the unchanged submission contract (optional guide, in-page states, generic request note, leave prompt). Renumbered from TRACE-217 when PR #367 took that number; its page-level Geist override is removed now that Geist is applied from the root. [Record](../../governance/HELP-CENTER-CONTACT-C-PLUS.md) (preflight, acceptance mapping, deviations D-1 to D-14), [evidence](evidence/trace218-help-center-contact-c-plus/EVIDENCE.md).
- **Evidence:** `npm run check` passes with the synthetic build values; 29 unit and 51 browser tests for the two pages; analytics and error-reporting lanes pass. The contact endpoint is mocked in the browser tests. The browser suite needs the container's Chromium path (evidence register).
- **Owner:** approved the trace number and Slice 1, then Slice 2 and Geist on the header and footer, then Slice 3 and the draft pull request, then watching, fixing and merging PR #368, on 2026-12-27.
- **Next:** Codex review of the merged change; the follow-up above (TRACE-219).
- **Open:** operations confirmation of phone, email, hours and response time; eligible and wrong-role account checks; a write-capable check of the real route on an isolated stack; Codex review and trace number; founder acceptance of the built pages; release is a separate decision. Not checked: screen reader, Safari, Firefox, physical phone, zoom, dark theme.
# Geist on every page (TRACE-217, provisional) — 2026-12-27

- **Base:** `main` `a7bb4c9` (PR #366, TRACE-216). Branch `claude/geist-root-font-6b871n`. One shared-shell change in `src/app/layout.tsx`; no migration, API, storage or dependency change.
- **Done:** the Geist font variables moved from `<body>` to `<html>`, where the `@theme` font tokens resolve them, so text renders in Geist instead of the device's system font. Closes the finding recorded under TRACE-215 and TRACE-216 D-1. `home.spec.ts` now asserts the computed family and that the font is loaded. The two light request-flow visual baselines were regenerated for the narrower type (20px shorter at 390px); the dark ones are skipped for launch (DEC-2026-026) and untouched.
- **Evidence:** [before and after](evidence/trace217-geist-root-font/) at 1440 and 390 on `/`, `/vendors`, `/vendors/apply`, `/services`. `npm run check` exit 0 (2,489 unit tests). Whole `tests/e2e` with the fix: 1,542 passed, 2 skipped, 11 failed — six `@visual` tests with no Linux baseline and `vendor-nav-counts:154` (all pre-existing), the two request baselines regenerated here, and two axe colour-contrast scans (`homeowner.spec.ts:23`, `email-evidence-arming.spec.ts:113`) that are intermittent: `homeowner` also fails 3 runs in 4 on the build without the fix; `email-evidence-arming` passed 3 of 3 re-runs with it.
- **Release:** on the owner's instruction of 2026-12-27, merged to `main` once CI is green (DEC-2026-037).
- **Open:** Codex review and trace number, owed after release. The intermittent contrast scans on the homeowner dashboard (text measured mid-fade) are found, not fixed.
- **Not checked:** Safari, Firefox, a physical phone, Windows visual baselines (`*-win32.png`, not runnable here; they will differ wherever text is drawn).

# Vendor application, A+ (TRACE-216, provisional) — 2026-12-27

- **Base:** `main` `0894751` (PR #365). Branch `claude/youthful-faraday-6b871n`, draft PR. Presentation and interaction on `/vendors/apply` only; no migration, API, storage or dependency change.
- **Done:** focused route shell, welcome, five steps, review, receipt and the submission truth table on the unchanged application and document routes. [Record](../../governance/VENDOR-APPLICATION-A-PLUS.md) (contract kept, truth table, deviations D-1 to D-12), [acceptance dispositions](evidence/trace216-vendor-application-a-plus/ACCEPTANCE.md), [checks run](evidence/trace216-vendor-application-a-plus/TEST-RESULTS.md), [captures](evidence/trace216-vendor-application-a-plus/).
- **Release:** PR #366, merged to `main` on the owner's instruction of 2026-12-27 once CI is green (DEC-2026-037).
- **Open:** Codex exact-commit review and trace number, owed after release; the reused `/vendors` hero and D-4 (Submit stays locked after an unconfirmed save) were described to the owner, not separately approved.
- **Not checked:** a real private upload and finalize (all writes were mocked in the browser), Safari, Firefox, screen reader, physical phone, 200% zoom, Node 24 (container has 22).
- **Found, not fixed:** Geist was not applied on public pages (D-1); fixed in TRACE-217.

# Home page, Homepage 2.0 B+ (TRACE-215, provisional) — 2026-12-26

- **Base:** `main` `f4ac6e7` (PR #362, TRACE-213); branch `claude/festive-ritchie-wodjsn`; draft PR. Presentation and discovery on `/` only; no migration.
- **Done:** the nine approved sections, service tiles from the `/services` featured rules, static Plan Builder gateway, provider rows under the unchanged spotlight selection, ten approved images. [Record](../../governance/HOMEPAGE-B-PLUS.md), [evidence](evidence/trace215-homepage-b-plus/), [manifest](../imagery/home-imagery-manifest.json).
- **Release:** PR #364, merged to `main` on the owner's instruction of 2026-12-26 once CI is green (DEC-2026-037). Codex review and the trace number are owed after release; Safari, Firefox, screen reader and physical phone not checked. The Cape Coral photo is rebuilt from the owner-supplied 2576 px copy; source, author and licence confirmed. The owner accepted the other images, the two 766 px photos and deviations D-1 to D-8 on 2026-12-26.
- **For Codex:** confirm the trace number; `/` is now rendered per request; the spotlight rows no longer read completed-job counts; six unused home components were removed.
- **Found, not fixed:** Geist is downloaded but not applied on public pages (record §6). `main` `e1a5934` (#363, TRACE-214) is merged into the branch.
# Plan Builder 2.0, Concept C+ (TRACE-214, provisional) — 2026-12-26

- **Base:** `main` `f4ac6e7` (PR #362, white-first public surfaces, TRACE-213). Branch `claude/magical-pasteur-oyk3nf`, PR #363. No migration, no dependency change.
- **Done:** `/plan-builder` rebuilt as welcome, optional guide, suggestions, studio and review on the unchanged TRACE-165 contract. [Record](../../governance/PLAN-BUILDER-C-PLUS.md) (acceptance mapping, deviations D-1 to D-14), [captures](evidence/trace214-plan-builder-c-plus/), [imagery manifest](../imagery/plan-builder-imagery-manifest.json).
- **Evidence:** 31 unit and 22 browser tests for the page; 474 browser tests across the neighbouring public, early-access and request specs; `npm run check` passes with the synthetic values from `playwright.config.ts` (it stops at `build` without them in a container that has no `.env.local`).
- **Owner:** approved the built page, the image placements and the wording in D-4 and D-14 on 2026-12-26 and asked for the merge of PR #363 once CI is green.
- **Open:** Codex exact-commit review and trace number confirmation, owed after release. Not checked: screen reader, real phone, Safari, Firefox, admitted mixed plan through `/request` (A21).

# White-first public surfaces (TRACE-213, provisional) — 2026-12-26

- **Base:** `main` `7c39592` (PR #359, Find a Pro early access links, TRACE-212).
- **Done:** one scoped CSS rule makes light-theme public pages pure white. Record, founder decisions and captures: [record](../../governance/WHITE-FIRST-PUBLIC-SURFACES.md).
- **Owner:** approved pure white site-wide on 2026-12-26 and asked for the merge once CI is green. The home page redesign runs in another session; its section bands turn white with this change. ZIP matching stays deferred.

# Service detail pages, Wave 3 (TRACE-211, provisional) — 2026-12-26

- **Base:** `main` `e015890` (after Wave 2, #354), with `main` `aeca2e6` (through Early Access, #356) merged in; PR #357, merged on the owner's release instruction of 2026-12-26. Display and discovery only; no migration.
- **Done:** `lawn-fertilization`, `shrub-hedge-trimming`, `mulching-bed-care`, `pest-control`, `painting-interior` added to the reviewed registry (thirteen pages); five incoming related links upgraded; long headline accents wrap. [Record](../../governance/SERVICE-DETAIL-PAGES-WAVE-3.md), [evidence register](evidence/trace211-service-detail-wave3/WAVE-3-WORKFLOW-EVIDENCE.md), [asset matrix](evidence/trace211-service-detail-wave3/ASSET-READINESS-MATRIX.csv).
- **Also:** the intermittent `analytics-privacy` failure was traced to a click before the page is interactive under `next dev`; the preferences button now signals readiness and the test waits (record §4a).
- **Images:** 25 placements: 15 reuse existing photos, 10 generated with Higgsfield on the owner's instruction, owner-approved 2026-12-26 ([manifest](../imagery/service-detail-imagery-manifest.json)).
- **Open:** released without the Codex exact-commit review on the owner's instruction; that review and the trace number confirmation are owed after release. Not checked: Safari, Firefox, screen reader. A timing race in `tests/e2e/services-page.spec.ts:352` (pre-existing on `main`) is noted on the PR.

# Early access page, A+ Premium Welcome (TRACE-210, provisional) — 2026-12-26

- **Base:** branch `claude/vigilant-fermi-gvz00e` from `main` `3ce0d66` (#353 merge). Presentation and interaction of `/early-access` only; no migration.
- **Done:** white split page, photo shortcuts for active catalog services, in-form full catalog with search, selected summary, one "What happens next", in-place confirmed-save result. Record, mapping, deviations and evidence: [record](../../governance/EARLY-ACCESS-PAGE-A-PLUS.md).
- **Images:** none added. The `/homeowners` hero and the four `/services` featured photos are reused; the owner approved their use on this route on 2026-12-26 ([manifest](../imagery/early-access-imagery-manifest.json)).
- **For Codex:** confirm the trace number; `ServiceInterestPicker` now calls shared functions in `src/lib/interestSelection.ts` (markup unchanged); `surface-pure-white` overrides two tokens under this route's `<main>` in the light theme; inbound service context is no longer applied over a choice made before the catalog arrived.
- **Open:** PR #356, merged to `main` on the owner's instruction once CI is green (design approved 2026-12-26), which releases it (DEC-2026-037). Still open: Codex review and trace number; D-1 to D-14 in the record; Safari, Firefox, screen reader, physical phone and dark rendering not checked.
# Public wording fixes (TRACE-209, provisional) — 2026-12-26

- **Base:** `main` `e6da4cf` (PR #355, spotlight TRACE-208, merged and deployed 2026-12-26).
- **Done:** support hours, FAQ and service-area wording aligned to CFG-001/002/010/014; sourcing claims removed from the unrendered `NegotiatedRatesSection`. Copy only. Independent (not Codex) review of `514c103`: no blocking finding.
- **Tracker:** [launch readiness findings](../../governance/LAUNCH-READINESS-FINDINGS.md); items 7–14 open. January 4 is a tentative readiness target, not a launch date.
- **Next:** shared white-first public surfaces (separate slice, before-and-after captures for the founder). ZIP matching stays deferred.

# Find a Pro spotlight (TRACE-208, provisional) — 2026-12-26

- **Base:** branch `claude/dazzling-franklin-sfomdx` restarted from `main` `149e550` (PR #352, TRACE-206, merged and deployed 2026-12-26).
- **Done:** "Discover local businesses" on `/providers` under the owner-approved daily alphabetical rotation. Rule, label, limits and evidence: [record §7](../../governance/FIND-A-PRO-C-PLUS.md).
- **For Codex:** confirm the trace number; the modulo rule shifts turns when the candidate list changes; day boundary is America/New_York.
- **Open:** ZIP matching stays a follow-up with no specification started; site-wide white tokens are a separate slice; the January 4 launch experience audit named by the owner was not found in the repository; live acceptance of TRACE-206 (Hermes) not recorded. Not merged.

# Service detail pages, Wave 2 (TRACE-207, provisional) — 2026-12-26

- **Base:** `main` `3ce0d66`; draft PR, not merged. Display and discovery only; no migration.
- **Done:** `deep-cleaning`, `window-cleaning`, `move-in-cleaning`, `gutter-cleaning` added to the reviewed registry (eight pages); related tiles show each service's state from the page's catalog read; footer and homeowner mosaic link to reviewed pages. [Record](../../governance/SERVICE-DETAIL-PAGES-WAVE-2.md), [evidence register](evidence/trace207-service-detail-wave2/WAVE-2-WORKFLOW-EVIDENCE.md).
- **Images:** eight generated with Higgsfield on the owner's go-ahead (2026-12-26), owner-approved 2026-12-26 ([manifest](../imagery/service-detail-imagery-manifest.json)).
- **Open:** Codex exact-commit review and trace number; (copy and photos approved by the owner 2026-12-26); the monthly rate wording (W-5) and fixed footer links (W-6); founder acceptance before merge (merge releases, DEC-2026-037).

# Service detail pages (TRACE-205, provisional) — 2026-12-25

- **Base:** branch `claude/pensive-franklin-vugtan` restarted from `main` `81caaf0` (after #350). Display and discovery only; no migration.
- **Done:** `/services/<id>` for `lawn-mowing`, `house-cleaning`, `pool-service`, `handyman` from one template and an editorial registry; links from `/services` and `/pricing`; canonical metadata and sitemap entries. Record, sources, deviations and evidence: [record](../../governance/SERVICE-DETAIL-PAGES.md).
- **Images:** eleven generated with Higgsfield on the owner's instruction (2026-12-25) to match the mock-ups, plus existing files for Handyman and parts of Pool Service; all approved by the owner on 2026-12-26, who also confirmed the Higgsfield terms allow website use ([manifest](../imagery/service-detail-imagery-manifest.json)).
- **For Codex:** confirm the trace number; the sitemap now fails when the catalog read fails; `/services` featured cards link to the pages instead of the catalog rows; `recurringPrices` added beside `recurringPrice`; the fixture server has a test-only server-catalog control.
- **Open:** merged to `main` on the owner's instruction (PR #351, merge `f447ffc`, 2026-12-25), which released it (DEC-2026-037). Still open: Codex review and trace number; copy and headlines approved by the owner (2026-12-26); D-1 to D-11 in the record; Safari, Firefox, screen reader and the production deployment not checked.

# Six remaining event emails (TRACE-204) — 2026-12-23

- **Base:** branch `claude/remaining-event-emails` from `main` `3c8fbb1` (after #336, #337, #338).
- **Owner decision:** DEC-2026-107 — "Take care of all 1-4 please". Wording of the six emails and four extended settings-card sentences approved ("Approve wording", 2026-12-24).
- **Done:** migration `20270109001000` — kinds `time_proposed`, `service_problem`, `dispute_received`, `provider_appointment_set`, `provider_time_answered`, `provider_replacement_answered`; six queueing triggers; `email_preference_allows` and `homeowner_email_claim` restated. Wording in `homeownerEmails.ts`; grouping in `serviceEmailSettings.ts`; labels on `/admin/homeowner-emails`. SQL 168 new; SQL 164 and 165 changed on purpose (events that now send an email).
- **For Codex:** `provider_time_answered` stores the answered request operation in `operation_id`, not the response row; the service-problem email is sent whoever recorded it, except an operator's no-show; the two provider "answered" emails do not say which answer; `20270109001000` follows another slice's `20270108001000` (sourcing, TRACE-196) and does not depend on it.
- **Not verified:** any real send. **Still off:** every email switch. G3-05 and K-4 / PD-4 (in-app notices) untouched.
# Find a Pro C+ on `/providers` (TRACE-206, provisional) — 2026-12-25

- **Base:** branch `claude/dazzling-franklin-sfomdx` from `main` `81caaf0` (#347 merge). Presentation, discovery and page metadata only; no migration.
- **Done:** `/providers` rebuilt to the owner's C+ composition (slices A and B). Record, sources, deviations and evidence: [record](../../governance/FIND-A-PRO-C-PLUS.md).
- **Owner decisions (2026-12-25):** no ZIP field until a reviewed matching slice; spotlight off the live page; one-card-per-provider grouping rule; images generated with Higgsfield ([manifest](../imagery/find-a-pro-imagery-manifest.json), all four approved by the owner on 2026-12-25).
- **For Codex:** confirm the trace number (205 was taken by the service pages while this was in progress); `?category=` now persists and `?service=` / `from_service` are new (changes TRACE-156 return behaviour); `fetchPublicProviderServicePhotos` is a new batched public read; approved green buttons kept; page content on a page-scoped pure-white surface (founder direction 2026-12-26, MDS §3.4), site tokens unchanged; independent review recorded in the record §6 (production code reviewed through `2747db0`).
- **Open:** D-1 to D-10 in the record; spotlight selection rule and ZIP matching each need their own decision and slice; draft PR for review; no preview deployment (DEC-2026-037); Safari, Firefox, screen reader and dark theme not checked. Not merged.

# Pricing page, Concept C explorer (TRACE-203, provisional) — 2026-12-25

- **Base:** branch `claude/pensive-franklin-vugtan` from `main` `e394c2f` (#348 merge). Presentation and catalog usability only; no migration.
- **Done:** `/pricing` rebuilt as the Concept C pricing explorer from the owner's brief and prototype. Record, sources, deviations and evidence: [record](../../governance/PRICING-PAGE-CONCEPT-C.md).
- **For Codex:** confirm the trace number; `useServiceCatalog` returns an additive `empty` flag; the third state is "Not available yet" (CFG-002), not the brief's "Sourcing"; `NegotiatedRatesSection` is no longer used by any route.
- **Open:** merged to `main` on the owner's instruction (PR #350, 2026-12-25); owner review of the hero image placement and D-1 to D-11 in the record remain; trace number still to be confirmed by Codex; Safari, Firefox and screen reader not checked.

# Vendors page, white-first (TRACE-202) — 2026-12-24

- **Base:** branch `claude/sharp-fermi-ofmwod` from `main` `dd5d4df` (#345 merge). Presentation, copy and page metadata only; no migration.
- **Done:** `/vendors` rebuilt to the owner's white-first mockup as a server component in the Homeowners styles. Record, claim sources, deviations and decisions: [record](../../governance/VENDORS-PAGE-WHITE-FIRST.md).
- **Images:** four generated with Higgsfield by the implementer; the owner approved all four on 2026-12-24 ([manifest](../imagery/vendors-imagery-manifest.json)).
- **For Codex:** `Header` shows "Apply as a provider" on `/vendors`; the TRACE-200 provider walkthrough, its photo and its tests were removed; "no lead fees" is new fee wording.
- **Open:** founder review of the captures; D-1 to D-9 in the record; draft PR #348 open, merged with `main` `5c62ad0`; no preview deployment (DEC-2026-037); Safari, Firefox, screen reader, dark theme and the full browser suite not run. Not merged.

# Homeowners page A+ redesign (TRACE-201) — 2026-12-24

- **Base:** branch `claude/gracious-mayer-qp4y5c` from `main` `dbabb75` (#342 merge). Presentation, copy and page metadata only; no migration.
- **Done:** `/homeowners` rebuilt to the approved A+ composition as a server component. Record, claim sources, deviations and decisions: [record](../../governance/HOMEOWNERS-PAGE-A-PLUS.md).
- **Images:** nine generated with Higgsfield on the owner's instruction (2026-12-24) and approved by the owner the same day; no stock or library photo remains on the page ([manifest](../imagery/homeowners-imagery-manifest.json)).
- **For Codex:** white text over the closing photo; inset focus ring on the clipped mosaic tiles; the completion photo inside the labelled example (TRACE-200 showed a count only).
- **Open:** merged to `main` by the owner (PR #345); D-1 to D-7 in the record (licence terms and AI disclosure remain under D-1); no preview deployment (DEC-2026-037); Safari, Firefox, screen reader and dark theme not checked. Not merged.

# Phase 8 S3 E-5: observation plan revised, not run (TRACE-170) — 2026-12-22 ET

- **Base:** branch `claude/phase8-s3-e5-plan-review` from `main` `4d5c59f` (#340 merge). Governance text only.
- **Finding:** sign-in normally keeps the browser document, but a failed in-app response loads a new one, and a single capture after landing then misses login-page violations. Shown locally for homeowner, vendor and admin.
- **Done:** the [plan](../../governance/PHASE-8-S3-E5-OBSERVATION-PLAN.md) now takes separate login and landing captures and marks what was not observed (§3, §9).
- **Next:** Codex review, then the owner's dated §7 text. The date and commit are blank. CSP stays report-only.
# How It Works walkthroughs (TRACE-200) — 2026-12-23

- **Base:** branch `claude/bold-newton-hwerqk` from `main` after #343. Presentation and copy only; no migration.
- **Done:** `/how-it-works` homeowner walkthrough, short `/homeowners` introduction, `/vendors#how-it-works` provider walkthrough. Record, claim sources and decisions: [record](../../governance/HOW-IT-WORKS-REDESIGN.md).
- **For Codex:** the claims table (§2); replay stops on a URL with a fragment (§4).
- **Open:** Codex review. Merged as `7393a23` (#344) and live; owner approved both `/how-it-works` photos 2026-12-29 (D-1 closed). D-2 to D-6 are the owner's; Safari, Firefox and screen reader not checked.

# Services page photos and closing section (TRACE-199) — 2026-12-23

- **Base:** branch `claude/bold-newton-hwerqk` from `main` `3c8fbb1`. Presentation only; no migration.
- **Done:** a photo on each category panel, a full-width closing section in place of the green strip, larger headings and spacing. Record: [Option C](../../governance/SERVICES-PAGE-OPTION-C.md) §10.
- **For Codex:** the shared footer changed on every page (gradient line removed, page column aligned).
- **Open:** Codex review. Merged as `1dfb36b` (#341) and live; owner approved the seven photos 2026-12-23 and the five TRACE-161 photos 2026-12-23; D-6 is still the owner's; Safari, Firefox and screen reader not checked.

# Services page category directory (TRACE-198) — 2026-12-22

- **Base:** branch `claude/bold-newton-hwerqk` from `main` `4199313`. Presentation only; no migration.
- **Owner instruction:** "Redesign the 'All home services' section"; hero and featured section kept.
- **Done:** category panels, in-place category lists, fragment-driven state (`#category-<id>`, `#service-<id>`), no-script support, Back fixes. Record: [Option C](../../governance/SERVICES-PAGE-OPTION-C.md) §9.
- **For Codex:** the pre-hydration `:target` CSS in `globals.css`; `replaceState` on a row's action; `service_categories.icon` added to the anonymous server read.
- **Open:** D-6 (separate category pages) is the owner's; Safari, Firefox and screen reader not checked.

# Sourcing "Awaiting first offer" (TRACE-196) — 2026-12-21

- **Base:** branch `claude/phase9-first-offer-reader` from `main` `9a75b6b`. Phase 9 readiness; independent of Phase 8 closeout. DEC-2026-105.
- **Done, live (#331, PR #333):** the client accepts the kind; verified on the production domain 2026-12-22 UTC.
- **Built, not released (#332):** migration `20270108001000` replaces only `admin_sourcing_queue()`; SQL 167 new, SQL 134 and 108 changed on purpose. Restore text and rehearsal: [record](../../governance/PHASE-9-SOURCING-FIRST-OFFER.md) §4.
- **Next:** Codex review. Hosted preflight, push, merge and readback each need the owner. Release after #336 (`20270107001000`), or renumber.
- **Restore the reader before any client rollback past #331.**
- **Findings outside the slice:** an offer can hide an unrecorded deposit review (F-1); "Release match" looks unusable for operators (F-2).

# Personal email settings (TRACE-197) — 2026-12-21

- **Base:** branch `claude/email-preferences`, on `main` after PR #334 merged (migration `20270106001000`, from which the claim function is restated, is on `main`).
- **Owner decision:** DEC-2026-106 — "Approve the grouping as drafted". Card wording approved ("Approve card wording", 2026-12-22).
- **Done:** migration `20270107001000` — `private.email_preferences`, `private.email_preference_allows`, `public.my_email_preferences`, `public.set_my_email_preferences`, claim restated with the personal setting checked first; `ServiceEmailSettings` card on `/account` and `/vendor/profile`; grouping and copy in `src/lib/serviceEmailSettings.ts`; SQL 166.
- **For Codex:** unlisted kinds are always sent, so a new kind needs a decision to become optional; the grouping lives in two places (SQL function and `serviceEmailSettings.ts`), tied by the unit test and SQL 166; the switch is not disabled while saving (a disabled control dropped keyboard focus) and ignores input until the save returns; the emails' footers do not mention the setting; `homeowner_email_claim` replaced again.
- **Not verified:** any real send. **Still off:** every email switch.
# Phase 8 S3 E-3: stored URL origins run once, checker passed (TRACE-170) — 2026-12-22 ET

- **Base:** `main` `e50bd9f` (#335 merge; CI 51091830920 success). Branch `claude/phase8-s3-e3-result`. Governance text only.
- **Done:** the one authorized E-3 read ran 15:43:38–15:43:41Z with the owner's pins (`e50bd9f`, SQL `d6f763a0`, checker `a18ea454`): `# check passed`, `exit=0`. Record: [S3](../../governance/PHASE-8-S3-SECURITY-HEADERS.md) §21. The authorization is spent.
- **Finding (four fields, this snapshot only):** the only stored origin is `https://<ref>.supabase.co` (gallery and logo), already in the report-only `img-src`; no direct-video or dispute-photo values; all label counts 0.
- **Rehearsal acceptance:** given by Codex in chat before the December 22 authorization, as relayed by the owner; #335 has no GitHub review entry.
- **Open:** Codex reviews the E-3 result; the text of the Codex dispositions (Q-R-1..4, Q-E3-3, Q-E3-4, O-E3-1..3) goes into §21.5; Q-S3-7 is not decided.
- **Not done:** E-5; any second read; deployment, migration, activation. CSP report-only.

# Phase 8 S3 Q-E3-5: format rehearsal run once, PASS (TRACE-170) — 2026-12-21 ET

- **Base:** `main` `c7ac4eb` (#329 merge; CI 50896332059 success). Branch `claude/phase8-s3-q-e3-5-result`. Governance text only.
- **Done:** the one authorized linked rehearsal ran from pinned commit `92c0e30`, 21:20:57–21:21:02Z: `bytes: identical`, checker passed, `exit=0`. E-3 draft §4 check 7 is satisfied. Record: [S3](../../governance/PHASE-8-S3-SECURITY-HEADERS.md) §20. The authorization is spent.
- **Open:** Codex reviews the result and rules on Q-R-1..4. Q-R-3, if accepted, would limit how long this pass stays valid for E-3.
- **Not done:** E-3, E-5; any second run; deployment, migration, activation. CSP report-only.
# Replacement, support-reply and dispute emails (TRACE-195) — 2026-12-21

- **Base:** branch `claude/replacement-support-dispute-emails`, on `main` after PR #330 merged (migration `20270105001000` is on `main`).
- **Owner decision:** DEC-2026-104 — "Let's continue the plumbing, and please do 1 through 3, please." Wording approved ("Approve wording").
- **Done:** migration `20270106001000` — `replacement_proposed` (trigger on `job_replacement_proposals`), `support_reply` / `provider_support_reply` (trigger on `support_ticket_messages`), `dispute_update` (trigger on `disputes`); columns `proposal_id`, `message_id`, `dispute_id`; claim skips each when no longer true; wording in `homeownerEmailMessage`; four operator page labels; SQL 165.
- **For Codex:** a provider's support reply is behind the provider switch (now four provider emails); support replies are ordered by queue time because messages are append-only and carry transaction time (SQL 165 shifts one fixture time with triggers off, in a rolled-back transaction); the dispute email does not distinguish update from decision; a decision on an appeal that changes no status sends nothing; `homeowner_email_claim` replaced again.
- **Not verified:** any real send. **Still off:** every email switch.

# Appointment and provider emails (TRACE-194) — 2026-12-21

- **Base:** branch `claude/appointment-provider-emails`, started on `claude/provider-offer-email`; PRs #327 and #328 have since merged and `main` is merged in.
- **Owner decision:** DEC-2026-103 — "Yes lets do 1-3". Wording approved ("Approve wording").
- **Done:** migration `20270105001000` — `appointment_set` (homeowner; trigger on `job_operations`), `provider_work_confirmed` and `provider_job_cancelled` (provider; triggers on `service_requests`; behind the provider switch); claim skips each when no longer true; wording in `homeownerEmailMessage`; three operator page labels; SQL 164.
- **For Codex:** the cancellation email is limited to jobs past the offer stage (the in-app notice is wider); the work-confirmed email says "Payout is handled separately" and states no 48-hour rule; no appointment email to the provider; the `withdrawal_target` constraint is replaced by `operation_target`; `homeowner_email_claim` replaced again. The two in-app notice defects (N-REQ-03 copy, G3-04) were not touched: they belong to the K-4 money-reviewed package.
- **Not verified:** any real send. **Still off:** every email switch.

# Phase 8 S3 Q-E3-5: final review handoff (TRACE-170) — 2026-12-20 ET

- **Base:** `main` `92c0e30` (#322 merge, no GitHub review recorded). Branch `claude/phase8-s3-q-e3-5-handoff`, worktree `../mm-phase8-q-e3-5-handoff`. Governance text only.
- **Done:** the rehearsal SQL `8c870ada`, fixture `e2742db5` (SHA-256 `15b49e44…`) and checker `a18ea454` are pinned to `92c0e30` in the [rehearsal draft](../../governance/PHASE-8-S3-Q-E3-5-REHEARSAL-DRAFT.md) §5 and §7. Q-R-1..4 recommendations are in its §9. Record: [S3](../../governance/PHASE-8-S3-SECURITY-HEADERS.md) §19.
- **Evidence:** 145/145 offline on `92c0e30`; the checker on the fixture matches §3 exactly; the CLI 2.116.0 update notice goes to stderr only; main CI 50643801706 on `92c0e30` success.
- **Open:** Codex rules on Q-R-1..4. The owner dates and gives the §7 authorization separately.
- **Not done:** rehearsal, E-3, E-5; any hosted read; merge, deployment, migration, activation. CSP report-only.
# Provider job-offer email (TRACE-193) — 2026-12-21

- **Base:** branch `claude/provider-offer-email`, started on `claude/provider-choice-email`; PR #327 has since merged and `main` is merged in.
- **Owner decision:** DEC-2026-102 — "Provider offer email". Wording approved ("Yes approve wording").
- **Done:** migration `20270104001000` — provider switch `provider_enabled` (off) and `private.provider_email_gate`; `provider_offer` queued by a trigger on `public.job_match_attempts` for the offered provider's account; claim skips it once the offer is closed or the provider switch is off; provider wording and footer in `homeownerEmailMessage`; operator page shows the switch; SQL 163.
- **Correction:** the option first chosen, a provider notices page, already existed (TRACE-153); nothing was built for it.
- **For Codex:** provider emails share the homeowner outbox, dispatcher and operator page; one email per offer but none for a recurring service's visits (owner's change; a visit's offer is in-app only); no expiry reminder though MPS §10 lists one; `homeowner_email_claim` and `admin_homeowner_emails` replaced again.
- **Not verified:** any real send. **Still off:** every email switch.

# Provider-choice email (TRACE-192) — 2026-12-20 ET

- **Base:** branch `claude/provider-choice-email`, started on `claude/no-provider-email`; PRs #324, #325 and #326 have since merged and `main` is merged in.
- **Owner decision:** DEC-2026-101 — "Provider choice email". Wording approved ("Yes approved. Open a PR").
- **Done:** migration `20270103001000` — `provider_choice` queued by a trigger on `private.matching_runs` (`consent_needed`, not a plan visit); claim skips it once the request no longer waits for the choice; wording in `homeownerEmailMessage`; SQL 162.
- **For Codex:** sent in addition to the provider-withdrew email when a withdrawal caused it (unlike `no_provider`); `homeowner_email_claim` replaced again; with the `offer_terms` gate closed a fixed-price one-time request cannot reach this state.
- **Not verified:** any real send; the state reached by offer expiry. **Still off:** both email switches.

# Not-available email (TRACE-191) — 2026-12-20 ET

- **Base:** branch `claude/no-provider-email`, started on `claude/email-test-recipients`; PRs #324 and #325 have since merged and `main` is merged in.
- **Owner decision:** DEC-2026-100 — "No provider found notice". Wording approved ("Approve email wording").
- **Done:** migration `20270102001000` — `no_provider` queued by a trigger on `private.matching_runs` (`exhausted`, not a plan visit); claim skips it when no longer unavailable or when a provider withdrawal is open; wording in `homeownerEmailMessage`; SQL 161.
- **Correction:** the in-app notice for this event already existed (M2); only the email is new. The N-REQ-04 rows in the notification contract still read ABSENT and should be corrected by Codex.
- **For Codex:** the withdrawal rule (both emails queued by one command, only provider-withdrew sent); `homeowner_email_claim` replaced again.
- **Not verified:** any real send; exhaustion by expiry. **Still off:** both email switches.

# Email test-recipient mode (TRACE-190) — 2026-12-20 ET

- **Base:** branch `claude/email-test-recipients`, started on `claude/fewer-plan-emails`; PR #324 has since merged and `main` is merged in.
- **Owner decision:** DEC-2026-099 — "Test-recipient mode".
- **Done:** migration `20270101001000` — `test_recipients` on the settings row; the claim sends only to a listed confirmed address while the list is not empty and closes the rest for good; operator page shows "Test mode" and the count; go-live checklist now switches on in test mode (step 4) and ends it at step 7; SQL 160.
- **For Codex:** held-back emails are closed, not parked (no backlog on exit); `homeowner_email_claim` and `admin_homeowner_emails` replaced; the list is database-only.
- **Not verified:** any real send. **Still off:** both email switches.

# Fewer plan emails (TRACE-189) — 2026-12-20 ET

- **Base:** branch `claude/fewer-plan-emails`, started on `claude/provider-withdrew-email`; PR #323 has since merged and `main` is merged in.
- **Owner decision:** DEC-2026-098 — the "Fewer emails for plans" option, sent back in full.
- **Done:** migration `20261231001000` — the provider-confirmed email is not queued for a one-time service inside a plan while plan checkout is open and the plan-ready notice is unwritten; SQL 159; SQL 157 plan journey updated.
- **For Codex:** the four-part definition of "a plan" in DEC-2026-098; the limits (a plan that never becomes ready; a partner cancelled after confirmation).
- **No effect today:** `plan_checkout` is closed. **Still off:** both email switches.

# Phase 8 S3 Q-E3-5: format rehearsal drafted for review (TRACE-170) — 2026-12-19 ET

- **Base:** `main` `7a69459` (#320 merge); CI 50571532452, Analytics privacy and Error reporting privacy success on it. Branch `claude/phase8-s3-q-e3-5-rehearsal`, worktree `../mm-phase8-q-e3-5`. Pushed for Codex review; the head commit is given in the PR.
- **Done:** `scripts/phase8-s3-q-e3-5-format-rehearsal.sql` (one `SELECT` of 53 constant rows, no table; E-3's columns, text types, row shape and order), `scripts/phase8-s3-q-e3-5-expected.csv` (SHA-256 `15b49e44…`, LF pinned in `.gitattributes`), 23 tests; [rehearsal draft](../../governance/PHASE-8-S3-Q-E3-5-REHEARSAL-DRAFT.md) with commands, permitted output, pass criteria, stop conditions and its own undated authorization text; E-3 draft §1 and §4 check 7 point to it. Record: [S3](../../governance/PHASE-8-S3-SECURITY-HEADERS.md) §18.
- **Evidence:** 145/145 offline (23 new + 122 E-3); 8/8 mutations caught; CLI 2.116.0 `--db-url` output byte-identical to the fixture (throwaway container, removed); the §2 block rehearsed against a stubbed `npx` for exits 0, 2, 3 and 4, nothing injected leaked.
- **For Codex:** Q-R-1..4 (rehearsal draft §9). The E-3 checker and SQL are unchanged.
- **Not done:** hosted rehearsal, E-3, E-5; any hosted read; merge, deployment, migration, activation. CSP report-only.
- **Next:** Codex reviews; then the owner dates and gives the rehearsal authorization separately.
# Provider-withdrew email (TRACE-188) — 2026-12-20 ET

- **Base:** branch `claude/provider-withdrew-email`, from `main` `7a69459` (PRs #317, #319, #320 merged). PR #321 (go-live rehearsal, SQL 157, checklist) merged afterwards and `main` is merged in.
- **Owner decision:** DEC-2026-097 — "Provider withdrew email". Wording approved ("Approve withdrew wording").
- **Done:** migration `20261230001000` — `provider_withdrew` queued by a trigger on `job_operations` (provider cancellation, or operator-recorded no-show; not during `awaiting_terms`); claim skips it once cancelled, settled or replaced by a later withdrawal; wording in `homeownerEmailMessage`; SQL 158 through the real `record_job_operation`.
- **For Codex:** the email does not say a new provider is being found, though the option was described that way (CFG-007; the request can end `exhausted`); new trigger on `job_operations` (failures swallowed); `homeowner_email_claim` replaced again.
- **Not verified:** any real send. `governance/HOMEOWNER-EMAIL-GO-LIVE.md` now lists the sixth email and migration `20261230001000`.
- **Still off:** both email switches.

# Homeowner email go-live rehearsal (TRACE-187) — 2026-12-19 ET

- **Base:** branch `claude/email-go-live-test`, from `main` `7a69459` (PRs #317, #319, #320 merged).
- **Owner instruction:** "Email go-live test". Local rehearsal and a checklist only.
- **Done:** SQL 157 drives all five emails through the real commands (harness as SQL 109); `governance/HOMEOWNER-EMAIL-GO-LIVE.md` holds the switch-on checklist and what is still unproven. No product code or migration changed.
- **Finding:** none against the build; every email queued once and stale ones were refused.
- **Not verified:** a real send; pg_net to the site; the 40-second retry on Vercel; Resend read permission.
- **Still off:** both email switches; `plan_checkout` gate.

# Homeowner event emails (TRACE-186) — 2026-12-19 ET

- **Base:** branch `claude/homeowner-event-emails`, from `main` `a4f4680` (PR #316 merged). PRs #317 and #319 are open and independent; #319 holds migration `20261228001000`.
- **Owner decision:** DEC-2026-096 — "Let's handle 1-3 for the next improvement". Wording approved ("Yes approved").
- **Done:** migration `20261229001000` — `provider_confirmed`, `quote_ready`, `service_cancelled` queued by triggers on `service_requests`; claim skips each when no longer true; wording in `homeownerEmailMessage`; SQL 156.
- **For Codex:** three new triggers on `service_requests` (failures swallowed; `vendor_accept_job` is in the money fingerprint and is not changed); `homeowner_email_claim` replaced; the provider-confirmed email deliberately does not repeat the N-REQ-03 "appointment details" copy.
- **Not verified:** the real commands end to end (the SQL fixture writes status and quote columns directly); any real send. **Not covered:** provider withdrawal with rematch (N-CXL-02), terms and replacement acceptances before scheduling.
- **Still off:** both email switches.

# Homeowner email quick retry (TRACE-184) — 2026-12-19 ET

- **Base:** branch `claude/intelligent-turing-67q7tb`, restarted from `main` `f0bca40` (PRs #311 and #314 merged).
- **Owner decision:** DEC-2026-095 — "Retry failed emails". The build differs from what was offered (40 seconds, one quick retry, no trigger); the decision entry says how.
- **Done:** migration `20261227001000` (`unknown` offered again after 30 seconds; unfinished claims still 15 minutes); the cron route runs the outbox once more 40 seconds after a run that left a failure, via `after`, `maxDuration = 60`; SQL 154.
- **For Codex:** the 30-second rule rests on the idempotency key; `after` holding a request open for 40 seconds. **Not verified:** that Vercel lets it run that long on production; any real send.
- **Still off:** both email switches.

# Plan-ready notice when a separate checkout closes (TRACE-185) — 2026-12-19 ET

- **Base:** branch `claude/plan-ready-expiry` from `main` `f0bca40`. Independent of PRs #316 and #317.
- **Owner instruction:** "Plan-ready edge case"; built under DEC-2026-090, no new decision.
- **Done:** migration `20261228001000` — one row trigger on `money_checkout_attempts` queues the existing plan-ready check when a service's own checkout leaves its open states; SQL 155.
- **For Codex:** a trigger on a money table (137 Z repinned; it writes to no money table); 149's function count 4 → 5.
- **Still not announced:** payable only through time passing, or through the gate opening.

# Request visual baselines refreshed (TRACE-171 evidence; TRACE-106) — 2026-12-19 ET

- **Base:** branch `claude/booking-display-fixes` from `main` `f0bca40`. Test files only; no product code.
- **Found:** the two light `request` `@visual` baselines dated from PR #235 and failed on unchanged `main` (page is taller: invitation banner, service photo, "Open this request"). The two dark ones compared a light page with a dark picture, because the launch is light only (DEC-2026-026).
- **Done:** light baselines regenerated; the dark `@visual` tests skip while `LIGHT_ONLY_LAUNCH` is true and run again when it is false. Dark baseline files are unchanged and are due for review with TRACE-106.
- **Already fixed, no change:** the "Price confirmed before booking" line beside a local status (`f1b0910`; `request.spec.ts` asserts it). The "Known gap" line in the TRACE-171 entry below is out of date.
- **Limits:** regenerated with this container's Chromium (revision 1243; Playwright pins 1234). No CI job runs `@visual`. `mds` and `brand` baselines are `win32` files and were not run.

# Homeowner email delivery status (TRACE-183) — 2026-12-18 ET

- **Base:** branch `claude/homeowner-email-delivery-status`, on top of `3f5a8b6`; PR #311 merged to `main` as `bea7d95`, and PR #314 targets `main`.
- **Owner decision:** DEC-2026-094 — "Simple status check" over extending the TRACE-155 receipt system (which is built and not armed).
- **Done:** migration `20261226001000`; `src/lib/homeownerEmailDelivery.ts` reads `last_event` from Resend after each dispatcher run; admin page section and button; SQL 153.
- **Not verified:** a real Resend lookup; the Production key's permission to read emails. **Not evidence** under the 7.3 plan; TRACE-155 untouched.
- **Still off:** both email switches.

# Homeowner completion email (TRACE-182) — 2026-12-17 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `3b424eb` (main `bd1849b` merged in); PR #311. Not merged.
- **Owner decision:** DEC-2026-093 — "Completion email"; wording approved ("Approve completion email").
- **Done:** migration `20261225001000` — `vendor_completed` queues one `completion_confirm` outbox row per completion; claim skips it when the completion no longer waits; wording in `homeownerEmailMessage`; SQL 152.
- **For Codex:** new trigger on `service_requests` (failure swallowed); `homeowner_email_claim` replaced. **Not verified:** skip after a real homeowner confirmation.
- **Still off:** both email switches; no reminder exists.

# Homeowner email sent on the event (TRACE-181) — 2026-12-17 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `550d3a9`; PR #311 (ready for review). Not merged.
- **Owner decision:** DEC-2026-092 — "actually want it within mins", then "Send on the event" over Vercel Pro.
- **Done:** migration `20261224001000` — outbox insert → `net.http_get` to the TRACE-180 route with the bearer secret from `private.homeowner_email_dispatch` (empty by default); `admin_homeowner_emails()` reports `instant`; admin page wording; SQL 151.
- **Not verified:** a real request leaving the database (tests roll back first); pg_net enabled on hosted. **For Codex:** secret in a private table rather than Vault; failures are not retried by this path.
- **Before activation (owner-authorized, in addition to TRACE-180's):** `update private.homeowner_email_dispatch set url = 'https://<production host>/api/cron/homeowner-emails', secret = '<CRON_SECRET>'`.

# Homeowner emails on a schedule (TRACE-180) — 2026-12-17 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `5d0e917`; PR #311 (ready for review). Not merged.
- **Owner decision:** DEC-2026-091 — "Send automatically". Exception to DEC-2026-010 for this job only.
- **Done:** `vercel.json` cron once a day (14:00 UTC; the owner confirmed the plan is Hobby, which allows no more) → `GET /api/cron/homeowner-emails`, which needs `CRON_SECRET`; admin run kept; scheduler guard in `email-evidence-purge.test.ts` narrowed.
- **Consequence:** an email can wait up to a day unless an admin starts a run. **Before activation:** set `CRON_SECRET` and `HOMEOWNER_EMAILS_ENABLED=true` in Vercel Production and turn on `private.homeowner_email_settings`; each is an owner-authorized change.
- **Still off:** both email switches and the `plan_checkout` gate.

# Homeowner email channel, first email "your plan is ready" (TRACE-179) — 2026-12-17 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `0af8ebe`; draft PR #311. Not merged.
- **Owner decision:** DEC-2026-090 item 2.
- **Done:** migration `20261223001000` (switch, outbox, queue trigger on `private.plan_ready_notices`, claim/record/pending for the service role, admin view); `src/lib/homeownerEmails.ts`; admin route and page (sidebar "Emails to Homeowners"); `HOMEOWNER_EMAILS_ENABLED`.
- **Off by default twice.** Nothing is queued while the database switch is off; nothing is sent unless the server flag is exactly `true`. No real email was sent in testing.
- **Evidence (local stack):** database suite 143 files, 10,740 tests pass; unit 115 files, 2,075 tests pass; typecheck passes; lint 0 errors; Playwright `homeowner-emails`, `owner-emails`, `admin-notifications` without `@visual`: 51 pass; secret scan passes.
- **Not built / owner decisions:** automatic sending needs a schedule (DEC-2026-010 does not allow one yet), so an admin starts each run; no reminder; no correlation tags or webhook evidence for this kind; wording and sender address to confirm; turning the database switch on is a manual, owner-authorized change.
- **Next:** Codex review of TRACE-178 and TRACE-179; owner answers on schedule and wording.

# Booking redesign slice 7: in-app "plan is ready" notice (TRACE-178) — 2026-12-17 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `abd4644`; draft PR #311. Not merged.
- **Owner decision:** DEC-2026-090 — tell the homeowner in the app when a plan is ready, and start homeowner service emails. Reminders, a schedule and activation were not approved.
- **Done:** migration `20261222001000` (ledger, queue, `private.plan_ready_notify`, two queueing row triggers, one deferred trigger on the queue); controlled wording `plan_ready`; contract row N-REQ-07; lock note §1a.
- **Design note:** a deferred trigger directly on `service_requests` or `money_obligations` made later `ALTER TABLE` in the same transaction fail (SQL 143 and 144 showed it), and a gate test in a trigger `WHEN` clause would have needed `service_role` to reach the private schema. Hence the private queue table.
- **Evidence (local stack):** database suite 142 files, 10,688 tests pass; SQL 137 Z repinned for the one new trigger on `money_obligations`. Typecheck passes; lint 0 errors; unit 114 files, 2,061 tests pass. Concurrency: two commits completing one plan give one notice.
- **Not announced:** a plan that becomes payable through a separate checkout expiring or the gate opening, until its next recorded change.
- **Next:** homeowner email for the same event (durable outbox, idempotency key, off by default; no scheduler). Codex money review of this migration.

# Booking redesign slice 6: dashboard provider logo; illustrative photos from a service (TRACE-177) — 2026-12-16 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `ded785f`; draft PR #311. Not merged. The owner chose to let the merge apply migrations `20261220001000` and `20261221001000` through the Supabase GitHub integration.
- **Owner instruction:** show the provider's logo on the dashboard once they accept; when a request starts from a service, show stock photos that suit the service and the location.
- **Done:** logo and name on dashboard rows after acceptance (public listing read; nothing while an offer is pending). `ServicePhoto` beside a service with no chosen provider in availability rows, suggestion cards and the saved-request card. Twelve Unsplash photos recorded in the manifest (nine replace earlier assets, three are new); they also change the provider-profile panel. AC maintenance is kept out of the request. No migration.
- **Owner approval (2026-12-17):** “Approve all twelve”, as presented with the Unsplash License and the two photos showing a worker's face in profile (house cleaning, pest control). Recorded in the manifest and `governance/OWNER-APPROVALS.md`.
- **Not found:** a suitable free photo for pressure washing, window cleaning or a ground-level AC condenser.
- **Screenshot baselines:** the four `request` `@visual` baselines are stale (photo; "Open this request"). CI runs `test:a11y`, which excludes `@visual`, so CI does not catch this; they need regenerating with the pinned browser. Earlier entries below that expect a CI failure are wrong on this point.

# Booking redesign slice 5: chosen provider carried through; stock thumbnails removed (TRACE-176) — 2026-12-16 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `15ed545`; draft PR #311. Not merged; migrations `20261220001000` and `20261221001000` are NOT on hosted.
- **Owner instruction:** the stock service photos did not fit; show the provider's own logo and photos instead.
- **Done:** removed `ServiceThumb` and its manifest placement (TRACE-175 b withdrawn). A chosen provider's public logo, name, location and own photos for that service show in the request rows; logo and name on the saved-request card. Public reads only; no migration.
- **Evidence (production build, synthetic test backend):** Playwright `request`, `plan-payment`, `plan-builder`, `homeowner` without `@visual`: 146 of 147 pass; the one failure is the known intermittent `homeowner` 1440 px contrast read. Typecheck passes; lint 0 errors; unit 114 files, 2,059 tests pass; secret scan passes.
- **Expected in CI:** the two `request` confirmation `@visual` baselines differ on purpose ("Open this request", TRACE-174).
- **Limit:** a provider appears only when the homeowner chose one; otherwise none is assigned until one accepts.
- **Next:** baselines from CI; the accepted provider's logo on the dashboard; the owner pushes the two migrations.

# Booking redesign slice 4: wider suggestions and service photos (TRACE-175) — 2026-12-16 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `b2a39e6`; draft PR #311. Not merged; migrations `20261220001000` and `20261221001000` are NOT on hosted (this session has no hosted credentials; the owner pushes them).
- **Done:** suggestions also on the Review step and the dashboard overview, through one hook and one panel; 48 px service photos (the eleven owner-approved assets) in availability rows, suggestion cards and saved-request cards. No migration.
- **Evidence (production build, synthetic test backend):** Playwright `request`, `plan-builder`, `services-page`, `plan-payment`, `homeowner`, `quote-proposals`, `early-access` without `@visual`: 213 of 214 pass; the one failure is the known intermittent `homeowner` 1440 px contrast read (3 of 3 on repeat). Typecheck passes; lint 0 errors; unit 114 files, 2,059 tests pass; secret scan passes.
- **Expected in CI:** the four `request` `@visual` baselines differ on purpose and need regenerating with CI's pinned browser.
- **Not built:** provider logos in the request (no provider is assigned until one accepts); photos for services without an approved asset (pest control, pressure washing, window cleaning and others).
- **Next:** owner looks at the photo placement and pushes the two migrations; baselines; Codex review.

# Booking redesign: merged `main`, migrations renumbered, PR opened for review — 2026-12-16 ET

- **Merged:** `main` `dbed387` (Phase 8 S2b and S3a) into `claude/intelligent-turing-67q7tb`. Conflicts were this file and `governance/TRACEABILITY.md` only; both sides kept.
- **Renumbered:** `main` took `20261218001000` (already on hosted) and suite `146`. The plan-checkout migration is now `20261220001000_plan_checkout.sql` (suite `147_plan_checkout.sql`); the suggestion declines are `20261221001000_homeowner_suggestion_declines.sql` (suite `148`). Contents unchanged; older entries below name the earlier numbers.
- **Evidence on the merged tree (local stack rebuilt from migrations):** full database suite 141 files, 10,648 tests pass; `plan-checkout-concurrency` P1–P4 pass; `npm run typecheck` passes; `npm run lint` 0 errors; `npm run test:unit` 114 files, 2,059 tests pass; secret scan passes. Playwright was not re-run after the merge.
- **Before merge:** both migrations need the owner's authorization and a push to hosted (dry run first). Merging deploys to production.

# Booking redesign slice 1 polish (TRACE-174) — 2026-12-16 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of the TRACE-173 commit. Not merged; no PR opened; nothing pushed to hosted.
- **Done:** jump to the first service needing attention (summary and phone bar); "How often" changeable in the availability row on the Your Home and Review steps; a was/now statement and an "Accept new price and request service" button after a `price_changed` refusal; "Open this request" on each confirmation card. Presentation only, no migration.
- **Already present, unchanged:** a confirmation card per saved request; the explicit second submission after a price change.
- **Evidence (production build, synthetic test backend):** Playwright `request`, `plan-builder`, `services-page`, `plan-payment` without `@visual`: 153 pass; `npm run typecheck` passes; `npm run lint` 0 errors; `npm run test:unit` 113 files, 2,026 tests pass; secret scan passes.
- **Not run:** the rest of the Playwright suite; `@visual` baselines; real phone, on-screen keyboard, screen reader.
- **Limits:** package, answers and add-ons are still edited on their own steps; only frequency changes in place. Changing frequency clears a package chosen for the old frequency (existing rule), which can ask for answers again.
- **Next:** review remaining gaps with the owner; the owner returns with the tax rule by category, the chargeback rule for a plan charge, finance and Codex money review, and live-payments authorization.

# Booking redesign slice 3: service suggestions (TRACE-173, DEC-2026-087 item 4) — 2026-12-16 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of the TRACE-172 gap-fix commit. Not merged; no PR opened; nothing pushed to hosted.
- **Done:** "Worth considering" on the services step: hand-written pairings, shown only with a real fixed price from the availability preview at the entered ZIP code and only inside the homeowner's invitation; "No thanks" is stored per account and service pair (migration `20261221001000_homeowner_suggestion_declines.sql`) and the suggestion is not offered again.
- **Evidence (local stack rebuilt from migrations, synthetic data):** full database suite 140 files, 10,582 tests pass (includes SQL 148 and the SQL 001 security contract); `npm run typecheck` passes; `npm run lint` 0 errors; `npm run test:unit` 113 files, 2,026 tests pass; Playwright `request` and `plan-builder` 127 pass (no `@visual`); secret scan passes.
- **Not run:** the rest of the Playwright suite; `@visual` baselines. `database.types.ts` not regenerated.
- **Limits:** a decline whose save fails is hidden for that visit only. Suggestions appear on the services step only (not on the review step or the dashboard). The pairing list covers eight services.
- **Open:** owner authorization to push the migration to hosted before any merge; Codex review.
- **Next:** slice-1 polish (shortcut to what needs attention, editing a service in place, accepting a refreshed price, a confirmation card per request).

# Booking redesign slice 2: plan payment built, not activated (TRACE-172 b, DEC-2026-088/089) — 2026-12-16 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `c055e07`. Not merged; no PR opened; nothing pushed to hosted.
- **Done:** migration `20261220001000_plan_checkout.sql` (table `money_plan_checkouts`, gate `plan_checkout` closed, prepare/attach/flag/process commands, per-obligation refund sums), the `plan_request_id` branch of `checkout-request`, the webhook mapping, and the homeowner "Plan payment" panel and dashboard shortcut (hidden until the gate opens).
- **Pins changed on purpose:** SQL 137 #207/#208, 144 T-B8, 145 G3. Why, the lock order and what stayed unchanged: `docs/agent/PLAN-CHECKOUT-LOCK-ORDER.md`. `money_process_payment_event` and the 61-function money fingerprint are untouched.
- **Evidence (local stack rebuilt from migrations, synthetic data):**
  - Full database suite: 139 files, 10,558 tests; all pass after the four pin updates (before them, only those four failed).
  - `plan-checkout-concurrency` P1–P4 pass; `phase5-concurrency`, `phase5-payout-concurrency`, `m1b-dispute-context-concurrency` pass after it in CI order; seven other money concurrency scripts pass.
  - `npm run typecheck` passes; `npm run lint` 0 errors; `npm run test:unit` 112 files, 2,017 tests pass.
  - Playwright `plan-payment` (7) and `quote-proposals` pass. `homeowner.spec.ts` "service and payment screens" at 1440 px fails intermittently on an axe contrast read; it fails at the same rate on `c055e07` without this change (4 of 12 runs).
- **Follow-up, same day:** `scripts/check-edge.sh` and `scripts/test-edge.sh` pass locally with Deno 2.9.9 (CI pins 2.9.6), including a new runtime test of the `plan_request_id` branch against a faked Stripe. The request confirmation now says a plan is paid once, later, when plan checkout is activated (wording unchanged while the gate is closed). A service card with an address-specific status and no local price no longer shows "Price confirmed before booking" (TRACE-171 polish). Playwright `request`, `plan-builder`, `plan-payment`, `services-page` without `@visual`: 144 of 145 pass; the one failure is the known intermittent `services-page` filter contrast read.
- **Not run:** the rest of the Playwright suite. `database.types.ts` was not regenerated (it is already behind `main` by unrelated objects).
- **Open before activation:** Codex money review; finance confirms the per-service allocation of one charge (DEC-2026-089 d); chargeback accounting for a plan charge (fails closed today); reconciliation views pick one service for a plan payment; no command records `tax_status = 'confirmed'`, so quotes cannot be approved yet; each service still needs its operator-published price snapshot; the owner's tax rule by service category (DEC-2026-015 §4) is the decision that unblocks quote approval and is not something to implement without it.
- **Next:** Codex review of TRACE-172; then suggestions (DEC-2026-087) as the next slice.

# Booking redesign slice 2: revised-quote view (TRACE-172 c, DEC-2026-088) — 2026-12-16 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of `df10bb8`. Not merged; no PR opened.
- **Done:** a quote at revision 2 or later is "Review revised quote" in the homeowner dialog and dashboard banner, with "What changed" against the quote it replaces. Read-only over terms the homeowner's account can already read; no migration.
- **Evidence:** typecheck and lint (0 errors) pass; `tests/unit/quote-proposals.test.ts` 16 pass; `tests/e2e/quote-proposals.spec.ts` and `tests/e2e/homeowner.spec.ts` 23 pass on the synthetic fixture.
- **Found, not changed:** no command records `tax_status = 'confirmed'` on quote terms, so no quote can be approved yet. The plan payment (DEC-2026-089 b) waits on accepted quotes, so this must be closed first.
- **Next:** the plan payment (TRACE-172 b).

# Booking redesign slice 2: decisions recorded, offer-window wording (TRACE-172, DEC-2026-088) — 2026-12-15 ET

- **Base:** branch `claude/intelligent-turing-67q7tb` on top of TRACE-171 (`87ddcb9`). Not merged; no PR opened.
- **Owner decisions:** one plan payment after every provider confirms; "Review revised quote" with old and new totals; the offer-window sentence.
- **Done:** the offer-window wording, copy only (`offerStatus.ts`, `requestConfirmation.ts`). `npm run typecheck` passes; the two unit files, 81 tests, pass.
- **Not started:** the plan payment and the revised-quote view. Both need a migration and a Codex-defined slice; the plan payment also needs the four owner answers listed in DEC-2026-088 and finance review.

# Booking redesign slice 1: local price on the first request step (TRACE-171, DEC-2026-087) — 2026-12-15 ET

- **Base:** `main` `91c6905`. Branch `claude/intelligent-turing-67q7tb`. Not merged; no PR opened.
- **Authority:** the owner's instruction of 2026-12-15 ET (OWNER-APPROVALS "Booking redesign slice 1 and suggestion rules"). No Codex slice definition preceded it; the owner instructed implementation directly. Codex review is still owed.
- **Scope:**
  - `/request` step 1 asks for the ZIP code. Once it is covered, each selected service shows its price, model and status from the existing availability preview, in the existing wording; the summary and phone bar total the checked fixed prices.
  - `/services`: "Request service" for a homeowner whose active invitation covers that service; everyone else keeps "Join early access".
  - Unchanged: draft, coverage check, address step, final recheck, submission, the `/request` admission gate, `PUBLIC_BOOKING_OPEN` (false). No migration, no new server read.
- **Evidence (this container, production build with the synthetic test backend):**
  - `npm run scan:secrets`, `npm run typecheck`: pass. `npm run lint`: 0 errors (warnings only in `prototypes/`).
  - `npm run test:unit`: 111 files, 1997 tests pass.
  - Playwright, `request`, `services-page`, `early-access`, `plan-builder`, `homeowner` specs without `@visual`: 181 pass. They include the new TRACE-171 tests and the services step of the axe and reflow matrix (320–1440 px, both themes) with a checked ZIP code.
  - Run with the container's Chromium, not the pinned revision. The four `request` `@visual` baselines fail here on unchanged `main` as well, so they say nothing about this change; CI decides.
  - Two axe contrast failures appeared once each and passed on rerun (`services-page` filter, `homeowner` dark 1440 px); neither screen's code path changed in the second case. Treated as timing, not verified further.
  - The rest of the Playwright suite and the database suite were not run.
- **Not done:** real phone, on-screen keyboard, screen reader, homeowner sessions. From the prototype's slice-1 list: the attention shortcut in the sticky bar, the inline edit sheet, refreshed-price acceptance and per-request confirmation cards are not in this change.
- **Known gap:** a card with a local status still shows "Price confirmed before booking" beside "Not available yet in your area" (existing wording).
- **Open for the owner:** decisions 3, 4 and 5 (multi-service payment timing, revised-quote display, offer-window wording) before slice 2. Suggestions (pairing list, real-offer prices, remembered "No thanks") are decided but not built.
- **Next:** Codex review of the diff; the owner decides whether to open a PR. Merging to `main` deploys to production.

# Phase 8 S3b: CSP checks across lanes for review; S3a merge recorded; E-1 drafted (TRACE-170) — 2026-12-17 ET

- **Base:** `main` `dbed387` (#310, S3a merged 2026-12-16T18:44:52Z; tree = `dd9d42b`). Merge-commit CI success: CI 49875624107 (six jobs), Analytics 49875624367, Error reporting 49875624355 ([S3 record](../../governance/PHASE-8-S3-SECURITY-HEADERS.md) §11). Branch `claude/phase8-s3b-csp-lanes`, worktree `../mm-phase8-s3b`.
- **S3b (§12):** shared `tests/fixtures/csp-watcher.ts` in the analytics and error-reporting lanes, the provider profile spec and the S3a spec (Realtime real sockets, Auth returns); workflow path filters updated. No `src/` change; the policy is unchanged.
- **Evidence (local, synthetic):** S3a/S3b spec 32/32; provider profile 64/64; analytics 29/29 (needs full Chromium locally); error-reporting 4/4; mutations M-3c and M-4 caught.
- **Findings:** F-1 direct `<video>` is `media-src` (Q-S3-7); F-2 Vercel Web Analytics missing from the inventory; F-3 routed sockets bypass CSP, and http(s) sources match ws(s) in Chromium (Q-S3-8); O-1 PKCE `?code=` recovery return shows "expired" (reviewed template uses `token_hash`; hosted template not verified).
- **E-1 run 2026-12-17 ET** (owner authorization of four GETs only; S3 record §14): all four responses carry the S3a headers; CSP equals the source policy; HSTS `max-age=63072000` from Vercel; OC-1 recorded unknown.
- **CI filters:** `next.config.ts` added to the analytics, error-reporting and gallery-management path filters.
- **Next:** Codex reviews S3b, Q-S3-1..8 and the E-1 result; the owner answers OC-1/OC-2; E-3 and E-5 need their own authorization.

# Phase 8 S3: security headers inventory and S3a report-only CSP for review; S2b merge recorded (TRACE-170) — 2026-12-15 ET

- **Base:** `main` `bf8ec44` (#309 merge). Branch `claude/phase8-s3-security-headers`, worktree `../mm-phase8-s3`. The main checkout's two uncommitted edits (`POSTHOG-ANALYTICS.md`, `TRACEABILITY.md`) were not touched.
- **Authority:** owner instruction, 2026-12-15 ET: repository preparation only.
- **S2b merge recorded** ([S2b record](../../governance/PHASE-8-S2B-CHARACTERIZATION.md) §7.7): #309 merged 04:17:11Z on 12-16 as `bf8ec44` (tree = `1605082`); its production readbacks were pre-merge (§7.5c, §7.5d); merge applied nothing new; merge-commit CI run 49716992458 success, attempt 1, six jobs (04:45:58Z). No post-merge hosted read; READY not verified.
- **S3 inventory** ([S3 record](../../governance/PHASE-8-S3-SECURITY-HEADERS.md) §1–§4): the repository sets no security header; no route loads Stripe (checkout and portal are top-level redirects); browser origins are self, Supabase (https, wss, Storage images), PostHog after consent (`us.i` and `us-assets.i`), Sentry dormant, YouTube/Vimeo frames, and stored image URLs of unknown hosts.
- **S3a (this branch):** `next.config.ts` `headers()` on `/:path*`: report-only CSP built from the build's `NEXT_PUBLIC_*` values; enforced `nosniff`, `strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, narrow `Permissions-Policy`; no `X-Powered-By`. No enforcing CSP, HSTS, nonces or report endpoint.
- **Evidence (local, synthetic, S3 record §6.1):** build `EXIT=0` with CI's synthetic env; route spec 25/25; two manifest mutations caught (M-2: 86 `connect-src` reports on the violation assertion); unit 33/33 new, full 112 files / 2,028; lint 0 errors; tsc, secret scan, `diff --check` pass. Gaps: Realtime `ws` not exercised (stub has none), provider profile page, PostHog/Sentry lanes.
- **Next:** Codex reviews S3a and Q-S3-1..6; the owner answers OC-1 (framing) and OC-2 (subdomains). Before enforcing: E-1..E-9 (S3 record §7); E-1, E-3 and E-5 are hosted reads needing their own authorization.
- **Carried, unchanged:** S0 disposition and P8-D1..D8; S1-1..S1-9 (R3-2, provenance, secret names, R5 Vercel, P8-D2, AG-1/R2b); OV-5; K-10, K-12. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 8 S2b: notification table hardening implemented for review (TRACE-170) — 2026-12-15 ET

- **Base:** `main` `91c6905` (#308 merge). Branch `claude/phase8-s2b-notification-hardening`, worktree `../mm-phase8-s2b-impl`. The main checkout's uncommitted edits were not touched.
- **Authority:** owner instruction, 2026-12-15 ET: local implementation on a disposable stack and a review PR only. It settles Q-S2b-1..5 ([S2b record](../../governance/PHASE-8-S2B-CHARACTERIZATION.md) §7).
- **Done:**
  - suite `146` pins first: 64/64 on the unchanged replay;
  - migration `20261218001000`: `authenticated` loses table INSERT and UPDATE, keeps UPDATE (`read_at`); the admin INSERT policy is dropped; no dedupe key;
  - expectation edits in 119 ×2 and 135 ×1, plus deviation D-1: 130 ×1 and 138 ×2;
  - evidence in §7.4.
- **Dry run done (owner authorization, 2026-12-15 ET, §7.5a):** run once at 01:31:11Z UTC on 12-16, exit 0. It would push exactly `20261218001000`.
- **Push done (owner authorization, 2026-12-15 ET, §7.5b):** a fresh dry run again listed exactly `20261218001000`; `db push --linked` ran once at 03:32:33Z UTC on 12-16, exit 0, and applied exactly that migration.
- **Readback done (owner authorization, 2026-12-15 ET, §7.5c):** one SELECT at 03:39:28Z UTC on 12-16, exit 0. `20261218001000` is recorded once with 6 statements; 254 recorded equals 254 files; none later. The release prerequisites are complete.
- **Hosted policy/grant comparison done (owner authorization, 2026-12-15 ET, §7.5d; Q-S2b-6):** one catalog SELECT at 03:41:16Z UTC on 12-16, exit 0. 18 of 18 match suite 146's pins and suite 138's `relacl`.
- **Next:** Codex review, then the owner's merge, which applies nothing new.
- **Unchanged:** no hosted behavioural probe, data read or merge. No `src/` or producer change. R5 Vercel pending. R3-2, AG-1, K-10 and K-12 open.

# Phase 8 G3-09: legacy `vendor-application-notify` undeployed from production (TRACE-170) — 2026-12-15 ET

- **Base:** `main` `a24b178`. Recorded on branch `claude/phase8-s2a-closeout-s2b-characterize` (PR #308). The run used a temporary clean worktree, since removed. The main checkout's two uncommitted edits were not touched.
- **Authority:** the owner's G3-09 authorization of 2026-12-15 ET, which included the OV-3 and OV-4 statements ([S2a packet](../../governance/PHASE-8-S2A-REVIEW-PACKET.md) §10.4a).
- **Done, once each:** the preflight (CI success on `main` `a24b178`, filter blob `2800443…`, linked ref verified, one session); `supabase@2.116.0 functions delete vendor-application-notify`, 16:05:41–16:05:49Z, exit 0; filter readback, 16:05:53Z, exit 0. The function is absent and the other 10 are identical to G3-R1. No discrepancy and no retry.
- **Next (repository only, each separate):** Codex reviews PR #308, covering §10 and Q-S2b-1..5. Then:
  - ~~mark A-4 retired in the inventory~~ done (inventory A-4: Present, retired);
  - ~~retire the S1 probes (Q-S2a-4)~~ done: the R2 webhook and cron booleans now test `/functions/v1/`, blob `a7a9a4f…` (S1 record §9), checked offline;
  - ~~add the delete time to `EDGE-FUNCTION-RECOVERY.md`~~ done;
  - the owner decides OV-5 (past logs), and keeping Deploy to production versus push-before-merge.
- **Unchanged:** no invocation, log read, other delete or deploy, secret change, migration, dry run, push or activation. R5 Vercel is pending. R3-2, AG-1, K-10 and K-12 are open.

# Phase 8 S2a merged and recorded; S2b characterized offline (TRACE-170) — 2026-12-15 ET

- **Base:** `main` `a24b178` (#307 merge). Branch `claude/phase8-s2a-closeout-s2b-characterize`, worktree `../mm-phase8-s2b`. The main checkout's two uncommitted edits were not touched.
- **S2a ([packet](../../governance/PHASE-8-S2A-REVIEW-PACKET.md) §10):** source removal complete at `a24b178`; `main` CI run 49540222067 success, attempt 1, six jobs (completed 12:55:41 UTC). No Codex review of #307 recorded. Hosted state unverified (last read: ACTIVE v101, R4, 2026-12-12).
- **OV-1:** no owner answer recorded. GitHub shows that the Supabase integration is connected, and that a "Supabase Preview" check against the production project runs on each `main` push (on `a24b178`: 12:30:06–12:30:15 UTC). Per Supabase docs, with "Deploy to production" on, a merge applies new migrations and deploys declared functions, with no documented deletion. §10.2 lists the dashboard fields for the owner to read.
- **Drafted:** G3-R1, one read-only Edge function listing through the reviewed filter (§10.3; since given and run, below); G3-09 (not given) undeploy and readback, only if G3-R1 shows the function present (§10.4).
- **S2b ([characterization](../../governance/PHASE-8-S2B-CHARACTERIZATION.md)), offline only:**
  - `authenticated` holds INSERT (Phase 2 grant);
  - the app writes only `read_at`;
  - all 32 producers are `SECURITY DEFINER`;
  - the direct admin INSERT has no repository use and no audited equivalent;
  - proposed migration `20261218001000` and suite `146`, pin first; tests 119 and 135 change expectations.
- **G3-R1 run (owner authorization, 2026-12-15 ET, §10.3a):** once, 13:10:55Z, exit 0, after the R0 checks: `main` CI success, filter blob, linked ref, one session. 11 functions identical to R4; **`vendor-application-notify` still deployed (ACTIVE v101)**; nothing changed since the #307 merge, so OV-1 is still open.
- **OV-1 (owner, 2026-12-15 ET, §10.2a):** "Deploy to production is on, production branch main". A merge to `main` applies unapplied migrations and deploys changed declared functions (Supabase docs). This is consistent with the Phase 7 post-merge applies and S1-3 (run history not read). A G3-09 delete sticks. New owner and Codex decision: keep the setting and enforce push-before-merge for migration PRs, or turn it off.
- **Next:** Codex reviews §10 and Q-S2b-1..5. The owner gives OV-3 and OV-4, then decides G3-09 (§10.4, a dated authorization).
- **Unchanged:** no other hosted read; no undeploy, invocation, log read, migration, dry run, push, deployment or activation. No local stack started or reset. R5 Vercel pending. R3-2, AG-1, K-10, K-12 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 8 S2a implementation: legacy `vendor-application-notify` removed from source (TRACE-170) — 2026-12-14 ET

- **Base:** `main` `afd96d4` (#306). Branch `claude/phase8-s2a-impl`, worktree `../mm-phase8-s2a-impl`. The main checkout's two uncommitted edits were not touched.
- **Done:** the [S2a packet](../../governance/PHASE-8-S2A-REVIEW-PACKET.md) §5 diff, applied as proposed (12 paths, +41/−192; deleted blob ids match §5):
  - function source (`deno.json`, `deno.lock`, `index.ts`) and its `supabase/config.toml` block removed;
  - `check-edge.sh`, `test-edge.sh`, `handler_test.ts` and `test-edge-gateway.mjs` no longer name it; README count 10 → 9;
  - `governance/EDGE-FUNCTION-RETIREMENTS.json` added and read by the contract test and the gateway script; `EDGE-FUNCTION-INVENTORY.json` byte-identical;
  - `EDGE-FUNCTION-RECOVERY.md` notes the source removal and that the hosted undeploy is G3-09.
- **Kept:** the S1 probes in `scripts/phase8-s1-security-readback.sql` (AC-1: the only non-governance references left). S2b untouched; no `src/`, migration or `_shared/` change.
- **Evidence (local, Deno 2.9.6, this branch's `npm ci`):** contract test 36/36; `check-edge.sh` exit 0 over 10; `test-edge.sh` 10 runs, 63 passed, 0 failed; `scan:secrets` exit 0; eslint on the two `.mjs` files exit 0; `npm run test:unit` 111/111 files, 1,995/1,995 tests. CI on the PR is authoritative.
- **Next:** Codex reviews the PR (Q-S2a-1..5). **Merge held** for that review and for OV-1 (Supabase GitHub integration settings, read by the owner). G3-09 undeploy and its readback need a separate dated instruction; until then A-4 reads "removed from source; still deployed".
- **Unchanged:** no hosted read, write, undeploy, migration, merge, deployment or activation. R5 Vercel pending. R3-2 open; AG-1, K-10, K-12 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 8 S2a review packet: legacy `vendor-application-notify` source removal (TRACE-170) — 2026-12-14 ET

- **Base:** `main` `c0f0657` (#305). Branch `claude/phase8-s2a-review-packet`, worktree `../mm-phase8-s2a`. The main checkout's two uncommitted edits were not touched.
- **Done (records only):** [S2a review packet](../../governance/PHASE-8-S2A-REVIEW-PACKET.md):
  - remaining S0/S1 findings mapped to their next decision or slice;
  - repository facts: no caller; the tests, checks and config entries that name it; no repository automation that deploys or deletes Edge functions;
  - R4's shared update time is 43.6 s after #212 merged, and #212 changed no `supabase/` path; the mechanism is not established;
  - a proposed source-removal diff with acceptance checks and owner checks OV-1..OV-5.
- **Correction to the handoff's S2a:** leaving `EDGE-FUNCTION-INVENTORY.json` as the live contract fails 4 contract tests. The proposed diff adds `governance/EDGE-FUNCTION-RETIREMENTS.json` instead and keeps the dated JSON byte-identical.
- **Evidence (scratch worktree only, then removed):** contract test 36/36; `check-edge.sh` exit 0; `test-edge.sh` 10 runs, 63 passed (main 11 runs, 65); secret scan and eslint pass; unit suite 1,925/1,925 tests, with 5 Sentry files not loading from the borrowed `node_modules` (environment).
- **Next:** Codex reviews Q-S2a-1..5 (and the handoff's open questions). The owner answers OV-1 (Supabase GitHub integration settings) before any S2a merge; G3-09 undeploy stays a separate dated instruction. R5 Vercel pending the scratch link and a new dated block 5.
- **Unchanged:** no hosted read, write, undeploy, migration, merge, deployment or activation. S2b untouched. R3-2 open; AG-1, K-10, K-12 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 8 S1: R5 Vercel not run; S0/S1 handoff and S2 proposal for Codex (TRACE-170) — 2026-12-14 ET

- **Base:** `main` `777cbbc` (#304). Branch `claude/phase8-s1-r5-vercel-handoff`, worktree `../mm-phase8-s1-vercel`. Filter worktree `../mm-phase8-s1b` at `b8fb5d1`. The main checkout's two uncommitted edits were not touched.
- **R5 Vercel (owner authorization for 2026-12-14 ET, §7 block 5): not run.** R0 passed up to the link:
  - `origin/main` `777cbbc`, no migration after `2fdf8a8`;
  - §9 blobs match at `b8fb5d1`, 144/144 tests, `env-names` unchanged since;
  - override variables unset; no other session on it.

  The scratch link had not been prepared (the owner's answer), so no Vercel command ran. `main` CI run 49406140673 on `777cbbc`: success, attempt 1, six jobs (22:42:12Z). The authorization holds until the end of 2026-12-14 ET; after that, block 5 needs a new date.
- **Done (records only):** [S1 record](../../governance/PHASE-8-S1-READ-ONLY-READBACK.md) §8 "R5 Vercel"; [S0/S1 handoff](../../governance/PHASE-8-S0-S1-CODEX-HANDOFF.md) with the remaining S1 findings S1-1..S1-9, proposed inventory states for S0, and a proposed S2 split:
  - S2a: legacy `vendor-application-notify` source removal;
  - S2b: column-scoped recipient update, audited admin insert, dedupe key.
- **New offline observation:** the legacy function's source logs an applicant's business name and email when its mail transport is unset. Three of its four transport names are missing from Edge secrets as exact names.
- **Next:** Codex reviews the handoff (questions Q-S0-1..Q-S2-5). The owner prepares the scratch link and gives a dated block 5, runs R2b and decides AG-1, and decides P8-D2.
- **Unchanged:** no hosted read, write, reset, merge, deployment or activation. R3-2 open; AG-1, K-10, K-12 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Booking redesign prototype for design review (no trace yet) — 2026-12-13 ET

- **Base:** `main` `3bd17ba`. Branch `claude/intelligent-turing-67q7tb`. No change under `src/`, `supabase/` or tests.
- **Done:** a standalone, local, synthetic prototype of the homeowner booking journey, with before/after evidence and a handoff, in [`prototypes/booking-redesign/`](../../prototypes/booking-redesign/README.md). Claude Design was unavailable here, so it is plain HTML/JS. It includes an audit of three friction points against the current `/request`, a plan-ledger layout chosen over step pages, and six walkthroughs including the failure cases.
- **Evidence:** `capture/after.mjs` 78/78 passed at first commit (85/85 after the second pass), axe clean on 8 screens, 0 console errors; `capture/before.mjs` ran against a local build with stubbed Supabase. No real device, screen reader or user session.
- **Second review pass (same day):** fixed phone-width overflow (details step; all pages at 320 px), undersized tap targets, dashboard grouping, two status labels, a required field on the review step, and a missing completion-confirmation step. Checks now 85/85 plus a route sweep at 320 and 390 px. Details in the README.
- **Third pass (owner direction: guide and suggest):** optional, priced, dismissible suggestions at step 1, review, confirmation, scheduled and completed; deadlines shown up front; completion copy follows DEC-2026-009 (48 h to report), DEC-2026-006 (72 h review) and the payout rule. The owner recalled the rule as "48 hours to confirm"; the difference is recorded in the README, not resolved. Checks 91/91.
- **Next:** Josh's design review. Then Codex assigns a traceability entry and the first slice (local price and availability on step 1). Eight open product and capability decisions are listed in the README.
- **Unchanged:** booking, payment, scheduler and email closed; no hosted read or write, deploy or PR.

# Phase 8 S1: R4 and R7 run (TRACE-170) — 2026-12-12 ET

- **Base:** `main` `7842e26` (#291 merge); `main` CI 49024318735 success, attempt 1, six jobs, before either read. Scripts from `b8fb5d1` (worktree `../mm-phase8-s1b`, §9 blobs match). Branch `claude/phase8-s1-r4-r7-evidence`, worktree `../mm-phase8-s1-evidence`. The main checkout's two uncommitted edits were not touched.
- **Done** ([S1 record §8](../../governance/PHASE-8-S1-READ-ONLY-READBACK.md)), once each through the filter, exit 0:
  - R4: the same 11 slugs as the inventory and `supabase/functions/`; all ACTIVE; `verify_jwt=true` except `stripe-webhook`. Every version is +90 or +91 over 2026-09-03, and all 11 share the update time 2026-11-27T16:01:46.589Z, not explained. `vendor-application-notify` is still deployed (S2);
  - R7: 8 daily physical backups, all COMPLETED; PITR off; latest 11.73 h before the read. One interval is 24 h + 4.021 s (12-07 → 12-08), hidden by the filter's rounding: P8-D2 for the owner. Four evidence rows kept separate; RPO 24 h not demonstrated (no drill).
- **Owner update (records only):** plan Pro, owner-verified through the Supabase connection; PITR off per R7; PITR add-on billing status unverified. P8-D2 stays open pending verified recovery coverage and the non-production restore drill.
- **Next:** Codex review of the §8 record; the dashboard PITR add-on billing status; any other S1 read needs its own authorization.
- **Unchanged:** no other hosted read, no reset, write, restore, deploy, invocation, merge, paid setup or activation. AG-1 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 8 S1: PR #291 revised after Codex review of `f5bbd5a` (TRACE-170) — 2026-12-12 ET

- **Base:** `main` `2fdf8a8`, unchanged; PR #291 open at `f5bbd5a` with PR CI 49006326923 success (attempt 1) when the revision started. Same branch and worktree (`../mm-phase8-s1b`). The main checkout's two uncommitted edits were not touched.
- **Done** ([S1 record](../../governance/PHASE-8-S1-READ-ONLY-READBACK.md)):
  - R5 target binding: before any Vercel command runs, `env-names` needs `--team-id`/`--project-id` matching the scratch directory's `.vercel/project.json`, whose project name must be `mercurius-marketplace-next`. It refuses override variables, extra files and ancestor project roots;
  - the status line must name `mercurius-projects/mercurius-marketplace-next` for populated and empty listings, and a wrong target is refused without values, fragments or names;
  - the `gh` listings name `--repo Jcoley-Mercurius/mercurius-marketplace-next`;
  - Q4, Q7, Q8 and N1 are recorded as ruled, with a separate local-reset authorization block; R8 stays out.
- **Evidence (offline):** 144 filter tests (32 new). The filter at `f5bbd5a` accepts another project's populated and empty listings and ignores override variables. SQL scripts and harness unchanged.
- **Next:** Codex review of the revision, then the owner's two §7 authorizations.
- **Unchanged:** no hosted read, reset, write, merge, deployment, paid setup or activation. M1-B source review complete with no blocker, as relayed; Josh's and the bookkeeper's finance sign-offs outstanding. AG-1 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 8 S1 follow-up after Codex review of `688aefb` (TRACE-170) — 2026-12-12 ET

- **Base:** `main` `2fdf8a8` (#290 merged 17:02:35 UTC; PR CI 48994053432 and `main` CI 49001258832 success, attempt 1; no open PRs). Branch `claude/phase8-s1-followup`, worktree `../mm-phase8-s1b`. The main checkout's two uncommitted edits were not touched.
- **Done** ([S1 record](../../governance/PHASE-8-S1-READ-ONLY-READBACK.md)):
  - the filter builds pinned commands (Supabase CLI 2.116.0, Vercel CLI 69.1.0) and checks their versions;
  - it validates the Vercel listing shape taken from the CLI's bundled source, and explicit backup time formats and units;
  - it reports upstream failures as metadata only;
  - the fingerprint adds schema grant options and type owner;
  - R2 and R2b agree with zero admins;
  - script, migration-baseline and serving-deployment references are kept separate;
  - Q1, Q6 and N2 are recorded as ruled; R8 stays out.
- **Evidence (local only, no reset):** 112 filter tests (offline); the merged filter reproduces all seven review cases; synthetic checks 36/36, and the merged fingerprint misses all five new grant-option and owner cases; admin snapshot agreement at 0, 1 and 2 admins and after a swap, all rolled back.
- **Next:** Codex review of the follow-up, then the owner's §7 authorization of selected reads.
- **Unchanged:** no hosted read, reset, write, merge, deployment, paid setup or activation. M1-B source review complete with no blocker, as relayed; Josh's and the bookkeeper's finance sign-offs outstanding. K-10, K-12, AG-1 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 8 S1 preparation revised after Codex review of `b22f128` (TRACE-170) — 2026-12-12 ET

- **Base:** `main` `b7da289`, unchanged. PR #290 revised in place on branch `claude/phase8-s1-read-only-prep`, worktree `../mm-phase8-s1`.
- **Done:** the five requested changes ([S1 record](../../governance/PHASE-8-S1-READ-ONLY-READBACK.md)):
  - fail-closed filter, commands run through it;
  - fingerprint covers triggers, ownership and grant options, with extension dependencies matched by class and OID;
  - `<script-commit>` and `<baseline-commit>` kept separate;
  - admin details owner-only, with snapshot labels;
  - R7 evidence model with precise UTC times.

  Factual inventory corrections applied; sequence and owner choices not approved. Q1–Q9 recorded as relayed: only Q2, Q3, Q5 and Q9 have bearing text; the rest are open.
- **Evidence (local only, no reset):**
  - 44 filter tests pass (26 fail on the old filter);
  - mutation check 21/21;
  - fingerprint deterministic, psql and CLI equal;
  - synthetic admin swap changes the label at an unchanged count, rolled back.
- **Next:** Codex re-review, then the owner's §7 authorization with both commits named.
- **Unchanged:** no hosted read, reset, write, merge, service setup or activation. K-10, K-12, AG-1 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 8 S1 read-only readback prepared for Codex review (TRACE-170) — 2026-12-12 ET

- **Base:** `main` `b7da289` (#289). CI 48981229898 on it was in progress when read; last completed `main` CI 48924381366 on `71da298` succeeded. Neither rerun. Branch `claude/phase8-s1-read-only-prep`, worktree `../mm-phase8-s1`. The main checkout's two uncommitted edits were not touched.
- **Done:** [S1 record](../../governance/PHASE-8-S1-READ-ONLY-READBACK.md) covering reads R0–R8 with permitted output, expected values and stop conditions; AG-1 decision card; inventory corrections C-1..C-8 (not applied); Codex questions Q1–Q9; the owner's authorization wording (§7). SELECT-only scripts `phase8-s1-security-readback.sql` and `phase8-s1-schema-fingerprint.sql`; owner-only `phase8-s1-admin-identify.owner-only.sql`; output filter `phase8-s1-filter.mjs`.
- **Evidence (local only):** scripts run on the older `phase5-isolated` stack in read-only or rolled-back transactions; synthetic admins rolled back; fingerprint deterministic and identical through psql and `supabase db query`.
- **Next:** Codex reviews S0 and this preparation. Then the owner's §7 authorization, read by read. The owner runs R2b privately and gives AG-1 by ordinal.
- **Unchanged:** no hosted read, account or permission change, configuration, migration or activation. S0 and the slice sequence not approved. Phase 7 carried gates pre-booking. K-10, K-12, AG-1 open. Sentry dormant; O3b postponed. Booking, payment, scheduler and email closed.

# Phase 7 CI repair merged; `admin-notifications.spec.ts` row closed (TRACE-162) — 2026-12-12 ET

- **Base:** `main` `71da298` (#288 merged by the owner 2026-12-12 03:19:01 UTC; no open PRs). Branch `claude/register-close-bell-race` (records only), worktree `../mm-bell-race`.
- **Evidence:** exact-head `pull_request` run 48918545118 on `038b39b` succeeded; the next `main` run 48924381366 on `71da298` succeeded (attempt 1, all six jobs, browser shard 1 included). None rerun.
- **Done:** register CI row closed with the corrected cause (mixed vendor/homeowner identity from the test's cookie switch); header, next task and log updated; Phase 8 inventory D-3 notes the repair. No Codex review of #288 is recorded.
- **Next:** Phase 8 slice S0, Codex review of the Phase 8 inventory and the owner's authorization of its first slice.
- **Unchanged:** original Phase 7 gate not passed; carried gates pre-booking; K-10, K-12, AG-1 open. M1-B finance sign-offs outstanding. O3b postponed. Sentry dormant. No hosted action, merge or activation.

# Phase 7 closed with named exceptions; Phase 8 inventory (TRACE-162, TRACE-170) — 2026-12-11 ET

- **Base:** `main` `1c44709` (CI 48821739708 success). Branch `claude/phase7-closeout-phase8-inventory`, worktree `../mm-p7-closeout`: #285 head `2df2469` (which now contains #284) with #286 `5ad170a` merged, then the closeout records. Records only.
- **Owner:** "I approve the Phase 7 boundary amendment in PR #286 §5: close the delivered Phase 7 milestone with the named exceptions and transition to Phase 8. All carried pre-booking gates remain mandatory. No finance sign-off or production activation is implied." Recorded in OWNER-APPROVALS and DEC-2026-086.
- **Done:**
  - #284 merged into #285, keeping both records (every added line checked);
  - Codex's #286 dispositions recorded (M1-B §13, O2 §9.12);
  - roadmap Phase 7/8 status lines;
  - [closeout](../../governance/PHASE-7-FINAL-CLOSEOUT-HANDOFF.md) §7: accepted code `1c44709`, unresolved decisions, every carryover linked to the register;
  - register updated;
  - [Phase 8 inventory](../../governance/PHASE-8-SECURITY-RECOVERY-INVENTORY.md) (TRACE-170).
- **Open:**
  - Codex review of #285's `8d077a4..2df2469` merge diff and of the Phase 8 inventory (S0);
  - K-10, K-12, AG-1;
  - M1-B finance F-1..F-9 (Josh, the bookkeeper);
  - every carried Phase 7 gate, pre-booking.
- **Merge order (owner's release decision, DEC-2026-037):** #284 → #285 → #286 → this PR. Or this PR alone, which contains all three.
- **Unchanged:** original Phase 7 gate not passed. No hosted action, merge, deployment or activation. O3b postponed. Sentry dormant.

# Phase 7 O2 step F, first authorized production SLA scan (TRACE-162) — 2026-12-11 ET

- **Base:** as step G below (`main` `1c44709`; `dpl_3sCSRAELno9772KJFjVrsgE3Sp91` READY). Same branch and PR #285.
- **Owner:** "Go ahead with F, run the first SLA scan"; after the finding below, "Option 1, record Dec 3 then I'll press Scan now".
- **Finding:** an unrecorded production scan from 2026-12-03 23:17:25 UTC: the recipient account (admin); `complete`; all rules `0/0/0/0/0`; it wrote only its run. No authorization or record at the time; Josh later confirmed "I pressed the scan" (a recheck showed no new run). Recorded in [O2](../../governance/PHASE-7-OPERATOR-ALERTS-O2.md) §9.11 (commit `f1e8d6c`). Runbook §1 and register item 8 corrected with dated notes.
- **Scan:** Josh pressed Scan now once: "Scan complete, 0 newly recorded, 0 already recorded". DB: new run 23:56:17 UTC, `complete`, every rule `0/0/0/0/0`; observations 0; alerts `TEST=1` only; O2 readback identical in all 16 rows.
- **Limitation:** the T-5/T-8 → alert link is not exercised in production (nothing overdue).
- **Next:** Codex review of PR #285; K-10 (one scan vs ongoing manual scans); runbook adoption (X-7); item 11 release verification. O2 rollout steps A–G are all done.
- **Unchanged:** Phase 7 not accepted. M1-B full Codex money review and both finance sign-offs outstanding. O3b postponed. Sentry dormant. No second scan, purge, acknowledgement, push, redeploy, merge, CI rerun, email or activation.

# Phase 7 O2 step G, first production webhook check (TRACE-162) — 2026-12-11 ET

- **Base:** `main` `1c44709` (#283 merged 16:09:30 UTC; CI 48821739708 success, not rerun). Branch `claude/phase7-o2-step-g-webhook-check` (records only), worktree `../mm-o2-step-g`. The main checkout's uncommitted edits and open PR #284 were not touched. #284 also edits this file and the register, so whichever merges second keeps both entries.
- **Owner:** authorized one manual webhook-failure check through `/admin/alerts` as the configured recipient, plus read-only before/after verification. Excluded: webhook processing or retry, payment changes, acknowledgements, messages, SLA scan.
- **Observed ([O2](../../governance/PHASE-7-OPERATOR-ALERTS-O2.md) §9.10):**
  - Vercel: `www` → `dpl_3sCSRAELno9772KJFjVrsgE3Sp91`, READY, production, `1c44709` (ready 16:11:13 UTC); alert files unchanged since step 4;
  - before (23:28 UTC): readback identical to §9.9 (R3 `1/1/1/2`, R4 `1/2`, R5 `1/0/1`); counts-only read: 0 webhook events of any status, predicted `listed 0`;
  - Josh, one click: "Webhook check complete, 0 failing events found, count still 0". So `listed 0, created 0, already_alerted 0, over_limit 0`; the equation holds (the page shows "complete" only when it does);
  - after (23:29:55 UTC): readback identical in all 16 rows; counts unchanged. No alert created or acknowledged.
- **Limitation:** an empty check leaves no database trace; the run is evidenced by Josh's report. Real-failure alerting is not exercised in production (W-2 reassessed before payment activation).
- **Next:** F, the first production SLA scan (V5), on Josh's separate authorization.
- **Unchanged:** Phase 7 not accepted. M1-B full Codex money review and both finance sign-offs outstanding. O3b postponed. Sentry dormant. No push, redeploy, merge, CI rerun, scan, webhook processing, payment change, email or activation.

# Phase 7 CI repair merged; `mds.spec.ts` row closed (TRACE-162) — 2026-12-11 ET

- **Base:** `main` `1c44709` (#283 merged by the owner 16:09:30 UTC; no open PRs). Branch `claude/phase7-ci-mds-closeout` (records only), worktree `../mm-mds-closeout`.
- **Evidence:** exact-head `pull_request` run 48816806472 on `11f90ed` succeeded; the next `main` run 48821739708 on `1c44709` succeeded (attempt 1, all six jobs, browser shard 2 included). None rerun.
- **Done:** register CI row closed on its acceptance evidence; header, next task and log updated. No Codex review of #283 is recorded.
- **Next:** G (first webhook check) and F (first SLA scan, V5), each on Josh's separate authorization.
- **Unchanged:** Phase 7 not accepted. M1-B Codex money review and both finance sign-offs outstanding. O3b postponed. Sentry dormant. No hosted action, merge, email, scheduler, payment or booking change.

# Phase 7 CI repair: `mds.spec.ts:96` axe scan of a fading sheet (TRACE-162) — 2026-12-11 ET

- **Base:** `main` `a11cd73` (#282 merged 2026-12-10 22:38:26 UTC; no open PRs). Branch `claude/phase7-ci-mds-sheet-settle`, worktree `../mm-mds-settle`.
- **Failure:** `main` CI 48664412984, `browser (2)` only: `tests/e2e/mds.spec.ts:96`. axe `color-contrast` hit the example sheet's "Form examples" link and its Close button (foreground `#c3c3c5`, 1.57–1.58:1). Not rerun. Log and artifact kept in `.phase5-local/ci-48664412984/` (git-ignored).
- **Root cause (test timing, not product):**
  - the test scanned right after `toBeVisible()`;
  - the CI trace shows the sheet still carrying `data-starting-style` (opacity 0) then, and the fade running during the scan;
  - local probe: opacity 0 at that moment in 3 of 4 runs (axe skips it, so it passed silently); 0 violations once settled.
- **Repair:** a `settled()` helper in the spec waits for the surface's opacity to be 1 and for finite animations to end. It runs before the sheet and dialog scans and the mobile-menu scan. No sleep, rule, assertion or product change.
- **Evidence (local):** pinned `npm ci`; CI's synthetic build (hosted host in 0 files); `mds.spec.ts` 19/19 outside `@visual`; repaired tests 20/20 (`--repeat-each=10`); lint clean. Earlier runs on the overloaded host (load 15) timed out across steps and are not counted. The host rebooted mid-session; the auto-mode check refused stopping `phase5-isolated`, so it was left running.
- **Reconciled:** stale "HQ-6 / test alert pending" statements (register item 7 and item 11, O2 status, the O2 handoff entry), with dated notes.
- **Next:** Codex reviews the PR; exact-head CI in the PR. G (first webhook check) and F (first SLA scan) wait for Josh's separate authorization.
- **Unchanged:** Phase 7 not accepted. M1-B Codex money review and both finance sign-offs outstanding. O3b postponed. Sentry dormant. No hosted action, merge, email, scheduler, payment or booking change.

# Phase 7 O2 step 4 production check, register item 7 (TRACE-162) — 2026-12-09 ET

- **Base:** `main` `44ed5c6` (#281 merged 23:32:28 UTC, records only). Branch `claude/phase7-o2-step4-production-check` (records only), worktree `../mm-o2-step4`. The main checkout's uncommitted edits were not touched.
- **Owner:** authorized read-only inspection of the serving deployment, `/admin/alerts` signed in as the recipient, and the step 4 readbacks. Writing buttons, E/F, and recipient or settings changes were excluded.
- **Observed ([O2](../../governance/PHASE-7-OPERATOR-ALERTS-O2.md) §9.7):**
  - Vercel: `www` → `dpl_5fBs5sV2akyGZrpoRL8BNBuyN8AM`, READY, production, `44ed5c6` (ready 23:33:01 UTC);
  - production readback: R3 `0/0/1/1`, R4 `1/1`, R5 `0/0/0`, T-5/T-8 observations 0; R2/Z pins as in §5; latest migration `20261217001000`. So there are 0 open alerts, and nothing has been written since recipient setup.
- **CI:** `44ed5c6` CI 48431438945 success (in progress when first read); `bf618fa` CI, Analytics privacy and Error reporting privacy success. None rerun.
- **Stopped at PC-2:** Josh, signed in, saw "Alerts are addressed to the project owner". The account he used holds admin but is not the configured recipient. Probable cause: AG-1's two admin accounts, with §9.6 resolving the recipient by the owner-notification address; not verified. Nothing changed.
- **Recipient moved (option B, Josh: "B, set my usual account as the recipient"):** 2026-12-10 00:33 UTC, to the one admin that was not the recipient (2 admins; address never printed). `configured = true`; readback R3 `0/0/1/2`, R4 `1/2`, all else unchanged (O2 §9.8).
- **Recheck (Josh: "It shows 0 open alerts now, no badge"):** PC-1..PC-3 met; readback 00:38:37 UTC unchanged, so opening wrote nothing (PC-8). Josh then confirmed the panel and filter: **step 4 complete** (PC-7 not observed in production).
- **E (HQ-6 test alert), on Josh's instruction:** key `cc2a1353-ce69-4f38-ab93-38637d40ab7c`; `created: true`; Josh saw and acknowledged it (count back to 0); readback R5 `1/0/0` → `1/0/1`, one acknowledgement by the recipient (O2 §9.9).
- **Next:** each separately authorized: G (first webhook check); F (first SLA scan, V5).
- **Unchanged:** Phase 7 not accepted. M1-B full Codex money review and both finance sign-offs outstanding. O3b postponed. Sentry dormant. No push, redeploy, merge, scan, webhook check or activation. The only alert and acknowledgement are step E's test alert and Josh's acknowledgement of it (O2 §9.9). *(Reconciled 2026-12-11 ET: this line first said "no alert or acknowledgement", written before E ran.)*

# Phase 7 M1-B release verified read-only; finance reviewers designated (TRACE-162) — 2026-12-09 ET

- **Base:** `main` `7e39b4a` (#279 merged by the owner 20:19:43 UTC; `main` CI 48396382656 success, not rerun). Branch `claude/phase7-m1b-release-verification` (records only), worktree `../mm-m1b-verify`. The main checkout's uncommitted edits and open PR #280 (vendor portal) were not touched.
- **Owner:** designated the M1-B finance reviewers, verbatim: "Josh Coley and the bookkeeper are the designated M1-B finance reviewers." "This is designation only, not sign-off." Josh also authorized the readback script on production and a read-only Vercel inspection, nothing else (OWNER-APPROVALS).
- **Done ([M1-B](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md) §12.8):**
  - script confirmed as the reviewed SELECT-only one (blob unchanged since `60beae0`; it reads no rows or secrets);
  - production readback: **20/20 rows matched**. `20261217001000` was recorded (253), so it was **not pushed**. `admin_decide_dispute` is at `1c34dbd5…` with the guard once and grants unchanged; isolation configuration is `read committed` with no override; the money and matcher pins are unchanged;
  - Vercel: `www` is served by `dpl_3M54rLwfH6YaM1ttGPF22X6p1CWd`, READY, production, `7e39b4a`, which contains `488222b` and the guard.
- **Not verified:** effective PostgREST request isolation (V-3d; V-3b not authorized); how `20261217001000` reached production.
- **CI:** `488222b` (48222183765) and `1a75812` (48365120888, `owner-emails.spec.ts:468`) stay failures; not rerun.
- **Open:** Codex's full M1-B money review (the guard-only review does not clear it); B-1/B-5; the V-3b ruling; then Josh's and the bookkeeper's separate verbatim F-1..F-9 statements, each naming the final reviewed commit; the test-repair PR; Q-1..Q-5.
- **Next:** register item 7, O2 step 4 (Production READY and the signed-in `/admin/alerts` check), on the owner's authorization.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No push, probe, redeploy, rollback, merge, alert, scan, webhook check, email, scheduler, payment or booking activation.

# Vendor sidebar counts and notice day grouping (TRACE-168 slice 2) — 2026-12-09 ET

- **Base:** stacked on slice 1 (PR #276 head `73314f5`). Branch `claude/vendor-sidebar-counts-1796824731`; merge #276 first.
- **Done:** badges beside Jobs & Requests, Notifications and Messages (offers the vendor can still answer, unread notices, conversations with a new message), read once in the vendor layout from the reads those pages already make; notices grouped by Eastern day. Rules: `src/lib/vendorNavCounts.ts`.
- **Unchanged:** no migration, RPC, policy or hosted action. Navigation link names are unchanged (the count is the link's description).
- **Open:** Codex review. Every vendor page now makes up to four small reads for the counts.
# Phase 7 M1-B isolation guard merged; release readback prepared (TRACE-162) — 2026-12-08/09 ET

- **Base:** `main` `488222b` (#275 merged by the owner 03:36:34 UTC; tree equals head `3396677`; exact-head CI 48201859497 success), re-verified 2026-12-09 ET. Branch `claude/phase7-m1b-release-evidence` (records and one read-only script), worktree `../mm-m1b-release`. The main checkout's uncommitted edits and open PRs #276–#278 (vendor portal) were not touched; they also edit this file and TRACEABILITY, so whichever merges second keeps both entries.
- **`main` CI 48222183765: failure, not green, not rerun** (attempt 1). Only `browser (1)` failed: `account-linking.spec.ts:172`, where line 32 reads a disposed `route.fetch` response. Codex read the log and suspects a teardown race: the test ends after checking the outgoing release request, without waiting for the readback or the UI that follows. Not reproduced. No suppression and no assertion change. Any repair goes in a separate test PR.
- **Reviews, kept separate:** Codex's guard-only source review (conversation, relayed) found no blocking issue. The full M1-B money review is **not done**, and neither is the finance sign-off (no reviewer designated).
- **Done:**
  - [M1-B](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md) §12.7: the merge and the order deviation (no pre-merge push or readback); the Supabase Preview check on the merge commit (mechanism not established); GitHub's Production deployment record (READY not observed); the CI failure as a suspected teardown race;
  - `scripts/m1b-isolation-guard-readback.sql`, re-run locally in a READ ONLY transaction (H2–H4 equal; H1 differs because the local stack does not record migrations);
  - isolation kept apart: H3a server default, H3b database/role overrides, H3c function configuration. Effective PostgREST request isolation is **not** read by the script. V-3b, a refused probe RPC through PostgREST, is proposed for Codex's ruling and not authorized;
  - V-1..V-5 with expected values and stop conditions.
- **Not run:** any hosted read, dry run or push; any Vercel read; V-3b. No authorization covers #275.
- **Open:** V-1..V-5 (owner authorization); Codex ruling on V-3b; full Codex money review; B-1/B-5; finance reviewer designation and sign-off; the test-repair PR; Q-1..Q-5.
- **Next:** on the owner's authorization, read migration state first: `npx supabase db query --linked -f scripts/m1b-isolation-guard-readback.sql`. If `20261217001000` is recorded, do not push or propose a push. If it is absent, report it and wait for the owner's DEC-2026-037 instruction; the dry run must list only that migration. Then the V-5 Vercel inspects.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No activation, payment, booking, scheduler or email change.

# Vendor Overview "Last 30 days", in review (TRACE-169) — 2026-12-09 ET

- **Base:** `main` `191cd86` (#276 merged in; a job opened from a period list uses the TRACE-168 panel and keeps the period in the address). Branch `claude/vendor-last-30-days-1796825513`. Separate from TRACE-168 (#276, #277).
- **Scope:** the approved Last 30 days section on the vendor Overview and the records behind each card. No migration, no new server read.
- **Done:**
  - Overview: date range and three equal cards (Offers received, Jobs completed, Payouts received) below Work right now; acceptance rate and response time in expandable details for the same 30 days; Track record labelled all time;
  - drill-downs: Jobs & Requests `?queue=offers|closed&period=30d`, Earnings `?period=30d`, each with a way back to Overview and to the full list;
  - event dates: offer made, completion submitted (cancelled excluded), statement week end.
- **Evidence (local):** new spec 10/10 at 1440 and 390 px; 72/72 with the vendor-portal, vendor-earnings, quote-proposals and vendor-notifications suites; unit 1,788/1,788; lint, typecheck, build and secret scan clean. Exact-head CI is in the PR.
- **Open (decisions for Josh and Codex):**
  - Jobs completed counts by completion submitted, not homeowner confirmation: confirm or change;
  - gap 1: an offer that is no longer offered or assigned to the vendor has no readable job details (RLS); showing service and area needs a new vendor-scoped read;
  - gap 2: `vendor_own_earnings` has no bank settlement date, so payouts are placed by statement week; a true "received on" date needs that read extended.
- **Unchanged:** no hosted action, merge or activation.

# Vendor job links, detail panel and Active grouping (TRACE-168 slice 1) — 2026-12-09 ET

- **Base:** `main` `7669d02`. Branch `claude/blissful-mayer-srl2i7` (mockups commit `fd1d2fe` plus this slice).
- **Done:** a vendor notice or conversation opens the exact job (`/vendor/jobs?job=<id>&from=…`); the job detail is a side panel (desktop) or full screen (phone) with the next step and the existing actions; Active jobs are grouped "Your next step" / "Waiting on someone else". Rules: `src/lib/vendorJobNextStep.ts`. Notes: [makeover README](../prototypes/vendor-portal/makeover/README.md#slice-1-implemented).
- **Unchanged:** no migration, RPC, policy or hosted action; reads and job actions are the existing vendor-scoped ones.
- **Open:** Codex review; next slice (sidebar counts, notification day grouping) as a separate PR; "Last 30 days" reporting is a separate slice with its own trace entry (two drill-down gaps need a new read).

# Vendor portal makeover mockups, design review (TRACE-168) — 2026-12-09 ET

- **Base:** `main` `7669d02` (PR #271 merged). Branch `claude/blissful-mayer-srl2i7` restarted from `main` (cloud session; no PR opened).
- **Done (documentation only):** tab map, mockups for Jobs & Requests, Messages and Notifications at 1440/390 px, three paths, reusable-layout proposal: [makeover](../prototypes/vendor-portal/makeover/README.md).
- **Open:** owner design review; approval of the Work group and of the four assumed behaviours (job deep links, sidebar counts, job panel, grouping). The approved "Last 30 days" design is still not available to the build session.
- **Unchanged:** no application code, migration, hosted action or policy change.
# Phase 7 M1-B isolation guard, in review (TRACE-162) — 2026-12-08 ET

- **Base:** `main` `7669d02` (#274 merged; `main` CI 48198864924 in progress when checked). Branch `claude/phase7-m1b-isolation-guard`, worktree `../mm-m1b-isolation`. The main checkout's uncommitted edits were not touched.
- **Scope:** Codex's direction, relayed by Josh: `admin_decide_dispute` refuses any isolation other than READ COMMITTED. Record: [M1-B](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md) §12.
- **Done:**
  - forward fix `20261217001000`: the check sits after authorization and the request key, before any read, lock or replay lookup; otherwise byte-identical to M1-B;
  - SQL 145 (48 checks); SQL 143/144 pins moved;
  - C-B7 in `scripts/m1b-dispute-context-concurrency.mjs`.
- **Evidence (local):**
  - SQL 145 48/48, 143 173/173, 144 73/73, 109 104/104, 136 72/72;
  - the concurrency script (C-B1..C-B7) and `support-concurrency` pass;
  - three guard mutations caught;
  - on the unguarded text, REPEATABLE READ and SERIALIZABLE decisions recorded a context missing a committed hold;
  - 008/024/103/108/135 fail identically with and without the guard (committed local fixtures).
  - Exact-head CI is in the PR.
- **Open:**
  - Codex review;
  - hosted push before merge, on Josh's instruction, with a read of hosted `default_transaction_isolation`;
  - Codex money review and finance sign-off on the guarded head;
  - B-1/B-5; Q-1..Q-5.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted action, merge or activation.

# Phase 7 M1-B review packet (TRACE-162) — 2026-12-08 ET

- **Base:** `main` `dd61ddb` (#273; `main` CI 48160844064 success, not rerun). Branch `claude/phase7-m1b-review-packet` (records only), worktree `../mm-m1b-review`.
- **Done:** [M1-B](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md) §11:
  - the merged code is identified (`8c28708` = #272 head `18573a7`; code blobs unchanged through `dd61ddb`);
  - the CI logs are recorded;
  - the Codex packet: B-1, B-5, the deviations, the `REPEATABLE READ` residual, the lock and participant evidence, and the pins;
  - the finance checklist F-1..F-9.
- **Open:** Codex money review; B-1/B-5 rulings; Josh designates the finance reviewer; finance sign-off; Q-1..Q-5.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted action or activation.

# Phase 7 M1-B merged and on hosted (TRACE-162) — 2026-12-08 ET

- **Base:** `main` `8c28708` (#272 merged by the owner 11:46:59 UTC; `main` CI 48053088344 success). Branch `claude/phase7-m1b-hosted-evidence` (records only; rebased onto `c59a61a`, #271), worktree `../mm-m1b-impl`.
- **Hosted:** Josh: "Please run migration" (#272 at `18573a7`). Readback before and dry run (only `20261216001000`) done; push held for exact-head CI 47980700234 (success). The PR was merged before the push, and the migration was then found applied (mechanism not established; "Supabase Preview" ran on the merge commit). Claude did not push. Readback after matched every pin ([M1-B](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md) §10.1).
- **Open:** Codex money review and finance sign-off on `8c28708`, after the fact (record §9); B-1/B-5 rulings; Q-1..Q-5.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No payment or other activation.

# Vendor Overview "Upcoming work" panel prototype, in review (TRACE-167) — 2026-12-08 ET

- **Base:** `9f785e4` on `claude/blissful-mayer-srl2i7` (PR #271). Separate slice from TRACE-166; independent of Phase 7.
- **Done:** panel beside the work queues with confirmed, proposed-time and not-scheduled states from the vendor's own job rows and the existing `job_schedule` readback. Notes: [prototype README](../prototypes/vendor-portal/README.md).
- **Evidence:** typecheck, lint, secret scan, 1,776 unit tests; 53/53 in the three target browser specs (local Chromium, not the pinned build).
- **Blocked:** the approved "Last 30 days" design file could not be opened, so those cards are not built. Metric findings are in the README; a 30-day version needs a new server read.
- **Unchanged:** no migration, no hosted action, no policy change.

# Vendor portal visual prototype, revision 2, in review (TRACE-166) — 2026-12-08 ET

- **Base:** `4d887cb`. Branch `claude/blissful-mayer-srl2i7` (cloud session; no PR opened). Independent of Phase 7.
- **Scope:** Overview (`/vendor`) and Profile (`/vendor/profile`) visual prototype with the owner's four review corrections (offers the vendor can answer, compliance warnings preserved, listing and sharing readback, tighter Needs attention and Documents card). Notes and differences: [prototype README](../prototypes/vendor-portal/README.md).
- **Evidence:** typecheck, lint, secret scan, 1,769 unit tests pass; 49/49 in the three target browser specs; 440/442 across all vendor-page specs (one failure reproduces on the base commit, one admin flake). Local Chromium 1243, not the pinned build; `@visual` not run.
- **Open:** owner visual review; Codex diff review; CI on the pinned browser; W-9, agreement signing and Performance stay sample data.
- **Unchanged:** no migration, no hosted action, no policy change. Phase 7 not accepted.

# Phase 7 M1-B dispute decision money context, implemented for money review (TRACE-162) — 2026-12-07 ET

- **Base:** `main` `1dbd70f` (#269, M1-A, merged) verified as Codex observed; rebased onto `c89485d` (#270, homepage only). Branch `claude/phase7-m1b-implementation`, worktree `../mm-m1b-impl`. The main checkout's uncommitted O2 files were not touched.
- **Scope (owner, verbatim in OWNER-APPROVALS):** K-8 for M1-B as one separate PR for Codex money review; finance review not waived (DEC-2026-084). Record: [M1-B](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1B.md).
- **Done:** migration `20261216001000` (private append-only `dispute_decision_money_context`; private copied-blocker helper; `admin_decide_dispute` restated from M1-A with context lines only); SQL 144 (73 checks); SQL 143 pin; `scripts/m1b-dispute-context-concurrency.mjs` in CI after M1-A's; records.
- **Evidence (local):** SQL 144 73/73; SQL 143 173/173; full suite 137 files, failures only in the known local-fixture files (010, 012, 030, 127, 128); concurrency C-B1..C-B6 all pass; 9 mutations each caught. `public.money_payable`, money fingerprint and matcher pin unchanged.
- **Deviation to note:** execute-review refund authorization and release meet the recorder at L4 (obligation), not L1 as plan §4.2 says; still no cycle (record §2, §7).
- **Local stack note:** the stack ran without a reset (not authorized); the script's committed fixtures stay there like M1-A's. A failed statement releases its locks at the error, so "payout preparation first" under an open dispute has no wait to force.
- **Retention:** Josh approved M1 Q-7 option A (DEC-2026-085): seven years from `read_at`, CFG-011 financial class, separate from DEC-2026-082; in the migration's table comment.
- **Open:** Codex money review; finance sign-off (record §9); then hosted push on instruction and merge. B-1/B-5 rulings; Q-1..Q-5.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted query or push, rerun, merge, deployment, payment activation or other activation.

# Phase 7 M1-A audit communication capture, implemented for review (TRACE-162) — 2026-12-07 ET

- **Base:** `main` `4d887cb` (#268 merged by the owner 23:17:29 UTC; `main` CI 47942899803 success; no open PRs). Branch `claude/phase7-m1a-implementation`, worktree `../mm-m1a-impl`. The main checkout's uncommitted O2 files were not touched.
- **Scope (owner, verbatim in OWNER-APPROVALS):** Q-6 option A (DEC-2026-082) and K-8 for M1-A only (DEC-2026-083). Record: [M1-A](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1A.md).
- **Done:** migration `20261215001000` (RC-1..RC-3 private append-only tables, seven private helpers, notifications trigger, deferred commit check, eight commands restated with capture lines only); SQL 143 (173 checks, incl. old-against-new participant output); SQL 138/140/141 pins; SQL 136 header pointer; `scripts/m1a-audit-capture-concurrency.mjs` plus its CI step; register, TRACE-162, M1 record.
- **Evidence (local):** SQL 143 173/173; full suite PASS (136 files, before fixtures were committed); concurrency script all cases; 13 mutations each caught. Deviations listed in the record §6 (text audit-row key, P-04 provider `FOR SHARE`, W-8 via admin, SQL 138 pin, P-01 start-guard step, plan-visit helper check).
- **Local stack note:** the concurrency script commits synthetic fixtures (as O2's does) and runs last in CI, before the reset. The local `phase5-isolated` stack now holds them, so SQL 010, 012, 127 and 128 (which need an empty database) fail there until a local reset (not run). Earlier local runs' rows were adjusted: category moved to `synthetic-m1a-cat-local`, `9xxxx` ZIPs and their providers deactivated.
- **PR / CI / hosted:** #269; exact-head CI 47960586254 success (clean replay PASS). Josh: "Please run migration": readback, dry run (only `20261215001000`), push 01:44 UTC, readback matched the SQL 143 pins (record §7.1).
- **Open:** Codex review; merge. M1-B, Q-1..Q-5, final-code reviews in register item 1.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No other hosted action; no rerun, merge, deployment, purge, email, scheduler, booking or payment activation.

# Phase 7 M1-A prepared for implementation, plan revision 3 (TRACE-162) — 2026-12-07 ET

- **Base:** `main` `463e7e6` (#267 merged by the owner 18:39:32 UTC; `main` CI 47893235085 success; no open PRs). Branch `claude/phase7-m1a-implementation-prep`, worktree `../mm-m1a-prep`. The main checkout's uncommitted edits (on `claude/phase7-o2-recipient-evidence`) are not part of it.
- **Done (documentation only):** [M1 repair plan](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md) revision 3, answering Codex's review of revision 2 (relayed by Josh):
  - P-04 expected count = loop + `customer_cancel` notices + matcher offer or M2 notice (§3.5.1), from the command's flow and the matcher's records, not capture rows;
  - withdrawal, replay and rollback tests (T-A13);
  - permitted-writer lists W-1..W-10 and no-reader checks N-1..N-7 (§3.6);
  - both reviews' rulings with their text (§6.0);
  - Q-6 and K-8 for M1-A only (§7).

  Register, TRACE-162 updated.
- **Findings (local stack, read-only):** reachability shows four producers for P-04 (F-11); after a withdrawal the matcher can't reach `replacement_window_closed` (F-12); offers can go to a provider with no user (F-13).
- **Open:** Codex review of revision 3; Josh's Q-6 and K-8 (M1-A); M1-B (money and finance review, B-1, B-5, timing); Q-1..Q-5; final-code reviews in register item 1.
- **Next:** on K-8 approval and an instruction, implement M1-A per plan §3.13. Hosted push needs separate authorization.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted action, rerun, merge, deployment, email, scheduler, booking or payment activation.

# Phase 7 M1 audit-gap repair plan, in review (TRACE-162) — 2026-12-07 ET

- **Revision 2 (same day, PR #267 in place):** answers Codex's conversation review of `1f5a8e4` as relayed by Josh (plan §6.0; only relayed rulings recorded: A-2, A-7, B-2, B-3 method, B-4; others marked "no ruling text relayed"). Capture integrity (session table, constraint trigger, pointer checks, per-path counts, exact helpers, transaction-behavior table); dispute-context lock order L1–L4 and snapshots S1–S3 with traced writers; old-against-new participant comparison; Q-6 retention to the owner; finance review required for M1-B. **Next:** Codex re-review with exact-head CI.
- **Base:** `main` `273d372` (#266, M2, merged by the owner 16:00:05 UTC; `main` CI 47860936769 success; no open PRs). Branch `claude/phase7-m1-audit-repair-plan`, worktree `../mm-m1-plan`. The main checkout's uncommitted edits (on `claude/phase7-o2-recipient-evidence`) are not part of it.
- **Done (documentation only):** [M1 repair plan](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1-REPAIR-PLAN.md): D-1 and D-2 reconciled against current code (local `phase5-isolated` stack at 250 migrations; hashes equal the SQL 140/141 pins); M1-A (D-1) and M1-B (D-2) designs with functions, tables, fingerprint impact, permissions, tests and rollout. Register: header, M2 row (#266 merge and CI, fresh), M1 row, items 1, 5, 6, K-8, next task, log. TRACE-162 and the M1 record got pointers.
- **Findings:** recipients can rewrite and delete their own `notifications` rows, so the link lives in private tables (F-2); the homeowner-dispute payout condition is in `public.money_payable`, outside the money fingerprint (F-4); `vendor_correct_recipient` is a new correction path for R-1 (F-7). Previous `main` run 47853188141 (`7ee1ceb`) had `browser (2)` failed; not rerun.
- **Open:** Codex rulings R-1..R-4, A-1..A-7, B-1..B-4; Josh's Q-1..Q-5 and K-8; final-code reviews in register item 1 (#261, #260, #225, #266, #263).
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted action, rerun, merge, deployment, email, scheduler, booking or payment activation.

# Phase 7 M2 matching measurement, implemented for review (TRACE-162) — 2026-12-07 ET

- **Base:** `main` `b4f0c00` (#265, the M2 plan, merged 14:19:15 UTC; `main` CI 47840477902 in progress when last read (not rerun)). Branch `claude/phase7-m2-matching-runs`, worktree `../mercurius-m2`. The main checkout's uncommitted edits (on `claude/phase7-o2-recipient-evidence`) are not part of it.
- **Scope (owner: "Codex ruled S-1; implement M2 as one bounded PR"):** DEC-2026-078..081 as the plan describes. Record: [M2](../../governance/PHASE-7-MATCHING-MEASUREMENT-M2.md).
- **Done:**
  - migration `20261214001000`: `private.matching_runs`, `private.record_matching_run` (transition rule; N-REQ-04 homeowner notice), `matching_version()` `matching-v1`, `ranking_version()` `balanced-v2`;
  - `offer_next_for_request_internal` restated (one candidate read, distinct-provider counts, exhaustion kind; selection unchanged); money fingerprint unchanged;
  - homeowner presentation for the two titles; SQL 142 (87/87, 7 mutations caught); SQL 119/128 updated; matching script 12/12 ×5 (two pre-existing script repairs); unit and browser tests.
- **Hosted (2026-12-07 ET, Josh: "Please run migration"):** `20261214001000` pushed after readback and dry run; readback matches the pins (record §5.1).
- **Open:** Codex review, including plan §12 Q2–Q6 as implemented; exact-head CI (browser spec not run locally); merge; read-only production check.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted action, rerun, merge, deployment, email, scheduler, booking or payment activation.

# Dedicated Plan Builder page, in review (TRACE-165) — 2026-12-07 ET

- **Base:** `main` `1c87500`. Branch `claude/cool-dijkstra-j8mfe0` (cloud session; no PR opened).
- **Authority:** owner, 2026-12-07 ET: build the dedicated Plan Builder for public visitors, ready for when booking goes live ("Everything opens at once, go ahead and build it"). Record: [Plan Builder page](../../governance/PLAN-BUILDER-PAGE.md).
- **Built:** `/plan-builder` (`src/app/plan-builder/page.tsx`, `src/components/planning/PlanBuilder.tsx`, `src/lib/planBuilder.ts`), plus its route template for error reporting. No migration. The homepage builder, `/request` and `/early-access` are unchanged.
- **Not opened:** public booking. `PUBLIC_BOOKING_OPEN` is `false`, so only an admitted account gets "Continue to request"; everyone else gets "Join early access" (record §4 lists what the opening release must also do).
- **Verification (synthetic data, this container, Node 22.23.5 where the repo asks for 24):**
  - `npm run scan:secrets`, `npm run lint`, `npm run typecheck`: clean.
  - `npm run test:unit`: 105 files / 1,745 tests passed.
  - `npm run build` with the CI synthetic Supabase values: succeeded.
  - `tests/e2e/plan-builder.spec.ts`: 11 / 11 passed, run with the container's Chromium 1243 instead of the pinned browser.
  - Neighbours (`request`, `early-access`, `light-only`): 182 passed, 5 failed. Four are `request.spec.ts` `@visual` baselines (different Chromium build); one is the early-access keyboard test, which passed when rerun alone. None was rerun on the pinned browser.
- **Revision 1 (owner, same day):** header link "Plan Builder"; homepage section replaced by `PlanBuilderCallout` (old `PlanBuilderSection.tsx` and `EligibleProvidersRow.tsx` removed); cream ground; `/plan-builder` in the analytics page list and sitemap; contact link retargeted (record §8). Rerun after it: lint and typecheck clean; unit 105 files / 1,746 tests; build succeeded; `plan-builder.spec.ts` 13 / 13; `light-only`, `early-access`, `services-page` and `brand` 87 passed, 2 failed (`brand` `@visual`: the repo has no Linux baseline for it).
- **Revision 2 (owner, same day):** owner rejected the cream look; built option 3: navy band (`#14223a`) with the `/services` hero photo toned in (decorative, existing licence record), heading and ZIP on the band, the plan and the first-screen choices on a white sheet overlapping it. Copy, behavior and `PUBLIC_BOOKING_OPEN = false` unchanged. Plan-builder e2e 13/13 (container Chromium), lint, typecheck, unit 1,746 pass. Record: `governance/PLAN-BUILDER-PAGE.md` §9.
- **Revision 3 (owner, 2026-12-08 ET):** homepage callout rebuilt as a navy section with an "Example plan" sheet that states no amount (asserted in e2e); hero gains **Build my home plan** as the second action and **Browse Services** becomes a text link. Join early access stays primary. Record: `governance/PLAN-BUILDER-PAGE.md` §10.
- **Removed behavior to review:** the homepage no longer shows eligible-provider cards or a provider choice to admitted accounts (record §8).
- **Next:** Codex reviews the diff and record; the owner reviews the rendered page. No hosted action, merge or deploy is authorized.
# Phase 7 M2 matching-measurement plan, in review (TRACE-162) — 2026-12-06 ET

- **Base:** `main` `40d1544` (#263 merged by the owner 2026-12-07 02:24:02 UTC; Codex verified). Branch `claude/phase7-m2-plan`, worktree `../mercurius-m2-plan`. The main checkout's uncommitted edits (on `claude/phase7-o2-recipient-evidence`) are not part of it.
- **Done (documentation only):** [M2 plan](../../governance/PHASE-7-MATCHING-MEASUREMENT-M2-PLAN.md): characterization of the live matcher and callers; counting semantics; matching version; event shape S-1/S-2; replay, concurrency, notice, tests, fingerprints, rollout. Register: item 2 merge record, M2 row, item 5, K-3/K-5/K-6/K-7, next task, log.
- **Findings:** three matcher functions are in the money fingerprint (`create_job_offer_internal`, `find_eligible_packages_core`, `one_time_offer_basis`), so M2 restates only `offer_next_for_request_internal`; `match_offered` already carries `ranking_version: 'balanced-v2'`; `job_events` is homeowner-readable, so counts stay private.
- **Owner decisions (2026-12-06 ET):** "I approve K-3 (a), K-5, K-6 and K-7" → DEC-2026-078..081; recorded in the decision log, owner approvals, register, plan §13, OQ-1 OD-3/OD-4, AC-1 D-1, C2a §2.2. Not an implementation instruction.
- **Open:** `main` CI 47735342369 on `40d1544` completed success 02:48:53 UTC (not rerun; recorded in register item 2); K-2 hosted state and production verification not read; Codex ruling on plan §5 and §12; an owner instruction to implement M2.
- **Unchanged:** Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted action, rerun, merge, deployment, email, scheduler, booking or payment activation.

# Phase 7 closeout item 2: K-2 vendor pricing notices, in review (TRACE-162) — 2026-12-06 ET

- **Base:** `main` `1c87500` (#262 merged). Branch `claude/phase7-k2-reason-notice`, worktree `../mercurius-k2-reason-notice`. The main checkout's uncommitted edits (on `claude/phase7-o2-recipient-evidence`) are not part of it.
- **Scope (owner instruction to implement DEC-2026-077):** new vendor rows from `admin_publish_package_draft` and `admin_suspend_package` store `<package name>: the reason is under Price changes by Mercurius in Pricing & Packages.` instead of the operator's reason. Existing rows unchanged. Record: [K-2](../../governance/PHASE-7-VENDOR-PRICING-NOTICES-K2.md).
- **Condition met first:** both reasons stay in `private.vendor_package_price_corrections`; the vendor reads them through `vendor_my_package_price_corrections` (own provider only) in "Price changes by Mercurius" on `/vendor/packages`, the notice's link (record §1).
- **Done:** migration `20261213001000` (two functions restated from a clean replay; body only); SQL 141 new; SQL 080, 091, 099 updated; vendor presentation, panel and operator copy kept true; unit and browser tests. Mutation (restored `main` definitions) fails 141/080/091/099.
- **Open:** Codex review; exact-head CI; hosted push before merge needs the owner's authorization (DEC-2026-037); merge. N-REC-01 (PD-4) still open, so G3-05 is not completely resolved.
- **Unchanged:** other card lines undecided. Phase 7 not accepted. O3b postponed. Sentry dormant. No hosted action, rerun, merge, deployment, email or activation.

# Phase 7 closeout checklist and decision card (TRACE-162) — 2026-12-06 ET

- **Base:** `main` `dd515b9` (#261 merged by the owner 20:22:13 UTC; no open PRs). Branch `claude/phase7-closeout-decisions`, worktree `../mm-closeout`. The main checkout's uncommitted edits are not part of it.
- **Done (documentation only):** [follow-up register](../../governance/PHASE-7-FOLLOW-UP-REGISTER.md):
  - #261 and its CI recorded in the C2 row;
  - the 13-item closeout checklist;
  - approved postponements and proposed deferrals, kept separate;
  - owner decision card K-1..K-13.
- **Outstanding:** Codex's final-code review of #261 (`837967e`); #260's re-review outcome is not recorded either.
- **Next:**
  - no implementation task is independently authorized;
  - K-2 (vendor pricing reasons under DEC-2026-076 row 7) was approved by Josh on 2026-12-06 ET and recorded as DEC-2026-077; implementing it (checklist item 2) needs an owner instruction;
  - Codex's review of #261 can run alongside.
- **Unchanged:** Phase 7 not accepted. O3b is postponed. Sentry is dormant. No hosted action, rerun, merge or deployment.

# Phase 7 C2b §10.4: withdrawal-reason reachability repair, in review (TRACE-162) — 2026-12-06 ET

- **Base:** `main` `9f6a114` (#259 and #260 merged; `main` CI 47601291704 success). Branch `claude/phase7-c2b-withdrawal-reason-reachability`, worktree `../mercurius-c2b`. The main checkout's uncommitted edits (on `claude/phase7-o2-recipient-evidence`) are not part of it.
- **Scope (Codex direction):** the homeowner's detail dialog shows "Recorded updates" from the existing `job_fulfillment` reader while the request is pending with no assigned provider (not a recurring plan). Read-only; no migration, permission, matching, money or producer change. Record: [C2b §11](../../governance/PHASE-7-HOMEOWNER-NOTICES-C2B.md).
- **Records reconciled:** C2b status header, §10.7, C2 register row and TRACE-162 now state #260 merged (dated; earlier wording kept). Hosted facts stay attributed to §10.6–10.7.
- **Open, separate:** vendor pricing reasons ruling; N-REC-01 / PD-4; remaining communication decisions; Phase 7 acceptance. O3b postponed; Sentry dormant.
- **Next:** Codex reviews the PR. No hosted action, merge, deploy or activation is authorized.

# Phase 7 C2b: homeowner notice privacy, in review (TRACE-162) — 2026-12-05 ET

- **#259 merged** by the owner 2026-12-05 23:09 UTC at `6e13cea` (`main` `9ea5340`), while the corrections below were in progress. Hosted state of `20261211001000` not checked here.
- **Review round (2026-12-05 ET):** Codex reviewed `6e13cea`. Corrections on follow-up branch `claude/phase7-c2b-review-fixes` (worktree `../mercurius-c2b`), with forward-fix migration `20261212001000` for the provider body; `20261211001000` unchanged (record §10): historical-safe provider-terms/acceptance/replacement copy; `record_job_operation` provider row points to a reason only for a reschedule request; helpers + unit and browser tests for the five reason displays, with unit, SQL and browser mutation checks. `record_job_operation` md5 `eb77ad30…` after `20261212001000`; SQL 140 has 38 assertions. CI time-budget register row closed (#258, run 47557743659).
- **Hosted (record §10.6–10.7):** `20261211001000` was already applied (mechanism not established). `20261212001000` pushed 2026-12-06 01:30 UTC on the owner's instruction; readback clean (`record_job_operation` `eb77ad30…`, grants and money fingerprint unchanged). #260 open for Codex re-review and owner merge.
- **New finding (§10.4):** after a provider withdrawal the homeowner cannot reach the withdrawal reason until a replacement is scheduled. Options listed; none chosen.
- **Main checkout stack:** the `phase5-isolated` stack's `scripts/phase5-db.sh` now fails its CLI version check (installed 2.111.0, script pins 2.116.0); `supabase stop` was slow under load but did stop the stack; only its DB container was restarted (`docker start`) for the SQL runs.

- **Base:** PR #259, branch `claude/phase7-c2b-homeowner-notice-text`, worktree `../mercurius-c2b`. `main` `5003e43` (#258 browser shards) merged in by the owner at `ba59319`. The main checkout's uncommitted edits are not part of it.
- **Authority:** DEC-2026-076 (rows 6, 7, 9; "Show on detail pages"). No hosted query, migration push, email, activation, merge or deploy.
- **Done:** see the [C2b record](../../governance/PHASE-7-HOMEOWNER-NOTICES-C2B.md). Exact-head CI run 47559874041 on `ba59319` succeeded: clean replay 133 files / 9,997 assertions; shards 374 / 365 / 343 passed (§7.2). Six neighbouring browser specs passed only in CI; they were never verified locally.
- **Register:** the duplicated C2 row is merged into one row; C2b is in review, not complete. O3b remains postponed; Sentry remains dormant.
- **Open, separate:** N-REC-01 stored reason (`create_recurring_visit_core`, money-fingerprinted, PD-4); vendor pricing reasons (`admin_publish_package_draft`, `admin_suspend_package`, scope ruling needed).
- **Next:** Codex reviews §6 questions 1–5 and the diff. Then, with owner authorization: readback, dry run, push of `20261211001000`, owner merge.

# TRACE-163 forward fix: verified open-link cutoff — 2026-12-03 UTC

- **Base:** `main` `cfccdd3` (#245 merged by the owner at 00:16 UTC, before this commit was pushed to its branch). Branch `claude/trace-163-open-link-cutoff`, worktree `../mercurius-recipient-correction`. The orphaned commit `d195b73` on the merged #245 branch is superseded by this branch.
- **Authority:** owner, 2026-12-03 ET: "yes, add the cutoff migration to #245". No hosted push, merge or deploy.
- **Done (record §5.2):** migration `20261210001000`. `open_link` and both queues' `link_lapsed` count a TRACE-107 key only if it was stored at or after 2026-12-03 17:14:32 UTC (the verified hosted template time). SQL 077 +3 and 139 +2 assertions.
- **Hosted:** `20261210001000` pushed 2026-12-04 01:04 UTC on the owner's instruction ("yes, push the migration to hosted"); readback clean (record §5.3): 246 applied, 1 of 12 keys counts as sent, helpers not client-executable, no queue reason changed.
- **Main:** the migration and SQL tests reached `main` via #252 (`d195b73`, merged by the owner 2026-12-04 12:43 UTC); #251 now carries only the records.
- **Open:** Codex review; merge of #251 (records only). Post-deploy check of "Edit recipient" on a synthetic application, then TRACE-163 → COMPLETE.
# TRACE-107 closeout: hosted acceptance of the invitation open link — 2026-12-03 UTC

- **Base:** `main` `a392380`. Branch `claude/trace-107-closeout`, worktree `../mercurius-trace107-closeout`. Separate from #245 (TRACE-163), as the owner asked.
- **Authority:** owner, 2026-12-03 ET: "yes, close TRACE-107 separately"; "yes, send the test invitation to my mailbox". Read-only hosted readbacks only.
- **Done (PHASE-5-INVITATION-OPEN-LINK.md, "Hosted rollout and acceptance"):** migration, `vendor-invite` v102 (identical to `main`), site routes and template read back. Owner-mailbox test 3: open 21:43:04 UTC → confirmed 21:43:06 → accepted 21:44:00; key cleared; no activation, marketing or role change. TRACE-107 → COMPLETE.
- **Finding:** keyed emails dispatched before the 2026-12-03 template re-paste carried the 24-hour Auth link (test 2: key stored, 0 opens). No live keyed attempt is affected now. `link_lapsed` and #245's "Email link" label assumed every keyed dispatch used the open link; the fix is migration `20261210001000` in #251.
- **Open:** the owner can press Continue once on the used link to observe the 410 (verified from the deployed function and state, not by a click). Synthetic records stay until the owner says otherwise.
- **Next:** Codex reviews this record; the owner merges.

# Reviewed recipient correction (TRACE-163, DEC-2026-075) — 2026-12-03 ET

- **Base:** `main` `1e72e6c`, in worktree `/home/josh/projects/mercurius-recipient-correction`, branch `claude/admin-recipient-correction`. Committed and opened as a PR for Codex review on the owner's instruction; no hosted action, merge or deploy. Record: [recipient correction](../../governance/PHASE-5-RECIPIENT-CORRECTION.md).
- **Built:**
  - migration `20261209001000` (correction record, recipient resolver, `vendor_correct_recipient`, five readers re-pointed);
  - "Edit recipient" in the Provider invitation panel;
  - per-attempt "Email link" validity and new expiry help;
  - SQL 139, unit test and browser tests.
- **Evidence:** in the record §4.
- **Main checkout:** its uncommitted AN-R1 edits (`POSTHOG-ANALYTICS.md`, `TRACEABILITY.md`) were left untouched.
- **Owner confirmed** TRACE-107's template paste (2026-12-03).
- **Hosted:** `20261209001000` pushed 2026-12-03 15:48 UTC on the owner's instruction, with readback and dry run before and after (record §5.1).
- **Open:** Codex review (SQL changes now need a forward fix); merge (owner-authorized).
# Phase 7 O3b prerequisites: O3-11/O3-12 readback (TRACE-162) — 2026-12-03 UTC

- **Base:** `main` `1e72e6c` (#240, #241 merged; no open PRs). Branch `claude/phase7-o3b-prereq-evidence`, worktree `../mercurius-o3b-prereq`. `main` CI run 47094655634 was still in progress when read (11:29 UTC). The main checkout's uncommitted edits are not part of it.
- **Authority:** Josh's read-only O3-11/O3-12 authorization; no account, drain, bucket, IAM role, credential, configuration, code, migration, merge or telemetry change.
- **Done (decision card §5.8, §7.3):** Vercel team **Hobby** (runtime logs 1 hour), Observability Plus off and not purchasable on Hobby, no drains; Supabase org **Pro**. Team-wide 30-day usage recorded (period, units, 19-project coverage); historical log volume **not measurable**. Prices rechecked (Vercel docs, AWS Price List API, Supabase); scenarios split into exporter, receiver, storage and optional query.
- **Owner statement:** Josh, 2026-12-03: no funds for Vercel Pro now; O3b may be revisited later. Not a DEC entry; O3b unapproved; MR-7 and the CFG-011 gap open.
- **Open:** O3-14 (Vercel plan vs the Hobby terms' "personal or non-commercial use"); O3-5..O3-7, O3-8b, O3-10b unapproved; Sentry stays dormant with its retention decision (trial to 2026-12-17), frame recognition and A-8 pending.
- **Next:** Codex reviews §5.8/§7.3; Josh decides O3-14 and its timing.

# Phase 7 O3a stage S: geo-rule verification (TRACE-162) — 2026-12-03 UTC / 2026-12-02 ET night

- **Base:** #241 head `9886195`; `main` `8da21c9`. Same branch and worktree as below.
- **Authority:** Josh's authorization of one verification after Codex accepted the `$user.geo.**` rule at `9886195`.
- **Done (O3a record §10.12):** read-only Sentry sign-in; readback (rule, A-2, Seer as before; workflow 6446065 still enabled); DSN in Production only; redeploy `dpl_6eew4fy6GNxur8sUFHthML898a7a`; synthetic error once, event `b18f1a6e52ce45d6841a09b958cca10d`; envelope within the allowlist; stored `user.geo` values all removed (null keys, `_meta` remarks). DSN removed, redeploy `dpl_AfZEpCseKMiYZ6KbrHvWZDHngYVk`, dormant (read back). CLI logged out.
- **Retention:** trial-period error events are kept 90 days by Sentry's documentation; no setting enforces 30; `planDetails.retentionDays` meaning not established.
- **Codex review of `bfa7425` (§10.13):** verification accepted for the single event; null `user.geo` keys acceptable; issue deletion is cleanup only; rule added to A-2.
- **Merge order:** #240 first, then #241 (stacked); neither merged by this work.
- **Open:** retention decision before any reactivation; frame recognition; A-8; Josh to revoke the 02:12 and 02:34 UTC CLI sign-ins; workflow 6446065.

# Phase 7 O3a stage S: Sentry activation stopped at A-7, rolled back (TRACE-162) — 2026-12-02 ET / 2026-12-03 UTC

- **Base:** #240 head `c4cc404` (stage U record, open); `main` `8da21c9`. Branch `claude/phase7-o3a-stage-s`, worktree `../mercurius-o3a-stage-s`; merge after #240. The main checkout's uncommitted edits are not part of it.
- **Authority:** Josh's stage S authorization (A-1..A-7) under DEC-2026-074; personal data stored → remove the DSN, redeploy, stop.
- **Done (O3a record §10.11):** Sentry org `mercurius-solutions` + project `mercurius-marketplace` (CLI sign-in via Sentry's handoff); A-2 project settings; A-3 workflow 6446086 (new issue → email Josh); Seer off (Josh); DSN in Production only; redeploy `dpl_J6pC6esdVkMG1PUavVGsTP75LHq9`; one synthetic browser error, envelope = §3.1–§3.2; Josh confirmed the alert email.
- **Stopped:** stored event had `user.geo` country (IP-derived). Josh ruled personal data → DSN removed, redeploy `dpl_43x9foNFiKRP82xTTT4gtEjvZjdv`, dormant (read back). CLI logged out locally; Josh confirmed he revoked its authorization in Sentry.
- **Fix set (02:12 UTC, Josh's instruction):** project Advanced Data Scrubbing rule removing `$user.geo.**`, read back; CLI signed in by device code (project read/write, org read) and logged out again.
- **Open:** Codex review of the geo rule + verifying event + new authorization; Josh to revoke the second CLI sign-in; A-8; frame recognition on Vercel unverified; default Seer workflow 6446065 still enabled; `main` CI 46976073932 timeout (separate).
- **Next:** Codex reviews §10.11; Josh decides the fix and reactivation.

# Phase 7 O3a stage U: uptime monitors (TRACE-162) — 2026-12-02 ET

- **Base:** `main` `8da21c9` (#239 merged). Branch `claude/phase7-o3a-stage-u`, worktree `../mercurius-o3a-stage-u`. The main checkout's uncommitted edits are not part of it.
- **Authority:** Josh's stage U authorization under DEC-2026-074 (UptimeRobot Free; GET `/`, `/login`, `/api/health`; 5 min; 200; Josh's email only; one test notification; 99.5% objective).
- **Done (O3a record §10.10):** the existing account (Free; 5 monitors Josh created earlier that day) inventoried first; two approved monitors edited to `www`, GET, 200 only; `/api/health` added (804890545); `/pricing`, `/contact`, `/register` deleted at Josh's choice. Configuration read back separately: 3 monitors, GET, 300 s, `["200"]`, Josh's email only. Checks after the change UP (23:29, 23:34 UTC). A-10 recorded.
- **Confirmed by Josh:** both test emails (DOWN, UP) arrived from UptimeRobot. Main API key deleted by Josh; the API refused it at 00:36 UTC; local key file deleted. Stage U complete.
- **Open:** `main` CI 46976073932 on `8da21c9`: `application` cancelled at its 30-minute limit after "1063 passed"; not rerun.
- **Not done:** stage S (no Sentry account, DSN, redeploy or telemetry); email evidence, schedulers, booking, payments; merge.
- **Next:** Codex reviews this record; Josh decides its release and stage S.

# Phase 7 O3a stage R readback (TRACE-162) — 2026-12-02 ET

- **Base:** `main` `3278430`; same branch and PR (#239) as the closeout entry below.
- **Recorded (O3a record §10.9):** Codex's rulings (§8 gate closed; `e0b2f16` privacy evidence accepted for `3278430`); stage R readback, observed separately from inferred: deployment `dpl_6YVnjxBhNMAMgczrptCYYJWXcYVh` `READY` on `3278430`, `/api/health` 200 `{"status":"ok"}` `no-store`, build-script list served and matching the homepage's 18 scripts, no Sentry request on `/`; Supabase 502 diagnostics (read-only).
- **Not done:** account, DSN, monitor, redeploy, telemetry, rerun, setting change, production write; merge.
- **Next:** Josh authorizes stage U (A-9, A-10) and stage S (A-1..A-8, with how A-5 is released). O3b separate.

# Phase 7 O3a closeout preparation (TRACE-162) — 2026-12-02 ET

- **Base:** `main` `3278430` (#238 merged; no open PRs). Branch `claude/phase7-o3a-closeout`, worktree `../mercurius-o3a-closeout`. The main checkout's uncommitted edits (`POSTHOG-ANALYTICS.md`, `TRACEABILITY.md`) are not part of it.
- **Changed (documentation only):** O3a record status, §8 gate state, §8.1 status, §9, new §10.8; TRACE-162 entry.
- **Evidence (§10.8):** Codex's targeted conversation review of the O3a-R2 build-output allowlist recorded; Error reporting privacy runs on `7019959`/`e0b2f16` shown to cover `main`'s O3a source (empty path-filter diff, identical trees); main CI 46927193847 on `3278430` success; "Supabase Preview" `list functions status 502` classified as an inferred provider-side failure (identical `supabase/` input to the passing `d7446f1`; not rerun).
- **Not done:** any hosted read, account, DSN, monitor or telemetry; rerun; merge.
- **Next:** Codex confirms §8 gate condition (1). Josh authorizes the stage R readback, then stages U and S (§10.8 table). O3b's decisions (O3 card §7.2) can proceed in parallel.

# Phase 7 CI repair: notification destination race; O3a merge reconciliation (TRACE-162) — 2026-12-01 ET

- **Base:** `main` `d7446f1` (#236 merged; #235, #237 merged; no open PRs). Branch `claude/phase7-ci-notification-destination-race`, worktree `.phase5-local/ci-repair`. The main checkout's uncommitted AN-R1 edits are not part of it.
- **Why:** `main` CI run 46790351759 (and #236's head run 46790311739) failed `homeowner-notifications.spec.ts:294`: expected `/dashboard?job=<request>`, received `/dashboard`.
- **Root cause:** the trace shows the page reached `/dashboard?job=…0010`; the dashboard then opened that job and removed `?job=` with `history.replaceState`, as designed, before the late `toHaveURL` polled. A race in the test, not an application defect.
- **Changed:** the spec arms `waitForURL` (exact path and query) before the click/Enter in both `?job=` tests; the exact destination is still required. O3a record status, §8 gate, §9, §10.6 de-duplicated; new §10.7; TRACE-162 row de-duplicated; C1 record §8.
- **Evidence:** C1 record §8.
- **Not done:** O3a implementation review (Codex); merge; any hosted action, DSN, monitor or telemetry.
- **Next:** Codex reviews this PR and the merged O3a repair (record §10.7 lists the source).

# Phase 7 O3a repair O3a-R2: browser frames from the build's script list (TRACE-162) — 2026-12-01 ET

- **Base:** `main` `0ff9d1e` (#235 merged from `aa84586` while R2 was being verified). Branch `claude/phase7-o3a-r2-build-scripts`, worktree `mercurius-o3a-impl`. R2 was first pushed by mistake to the merged #235 branch (`fcbd457`, `7019959`) and cherry-picked here with an identical tree.
- **Why:** Codex's source review of `aa84586`: F-1 addressed; F-2 open for the browser, because `document.scripts` and resource timing entries do not show a script loaded or is application code.
- **Changed:** new prerendered route `/api/error-reporting/build-scripts` (SHA-256 of every `.js` path under `.next/static/`), `buildScripts.ts`, `buildScriptManifest.ts`; `browser.ts` fetches and checks it, failing closed; `policy.ts` drops `loadedScripts`/`scriptKey`. Real-Chromium lane on a production build with pending, failed, inert and served-but-unbuilt token scripts; new unit file; CI job timeout 30 min. Record §10.6, status, §§3.1, 6.2, 8, 9, 10.2; ADR-006; TRACEABILITY.
- **Evidence:** record §10.6: lane 3 passed; prerender manifest shows the route static and complete; mutation without the digest check fails 7 tests.
- **Not done:** DSN, account, monitor, production telemetry, hosted check, merge or deploy.
- **Merged (reconciled later, record §10.7):** #237 (head `7019959`) as `main` `e0b2f16` and #236 (head `ac38a3a`) as `main` `d7446f1`, same source, before Codex's review.
- **Next:** Codex reviews the merged repair (R1 and R2); activation stays blocked until that review and exact-head CI pass.

# Phase 7 O3a repair O3a-R1: DSN ids and stack strings (TRACE-162) — 2026-12-01 ET

- **Base:** `main` `8c6d654` (#234 merged from `a02c97c`). Branch `claude/phase7-o3a-repair`, worktree `mercurius-o3a-impl`. The main checkout's uncommitted edits are not part of it.
- **Why:** Codex's retrospective conversation review of `a02c97c`: F-1 DSN ids capped at 12 digits; F-2 frame file and function names filtered by characters only. Record: [O3a](../../governance/PHASE-7-OBSERVABILITY-O3A.md) §10.
- **Changed:** `policy.ts` (DSN ids of any length; `browserFrameLocation`, `serverFrameLocation`; no function names), `browser.ts` (loaded-script list), `server.ts` (deployment root, existing-file check); policy, server, browser, activation and real-Chromium tests; record status line and §§3.1, 5, 6.2, 7, 8, 9, 10; ADR-006.
- **Evidence:** record §10.3: lint, typecheck, secret scan, 1615 unit tests, build and the real-Chromium lane pass locally. Mutation checks: restoring the old character filters fails 13 tests; restoring the 12-digit limit fails 3.
- **Not done:** any DSN, account, monitor, alert rule, production telemetry, hosted check, merge or deploy. The stage R readback of `8c6d654` is not performed.
- **Next:** Codex reviews the repair PR. Sentry activation (record §8.2) stays blocked until that review and CI pass on the exact head. Coverage gaps (caught O1 errors, `after()`, React error boundaries, process crashes) stay open. MR-5 and Phase 7 not accepted.

# Phase 7 O3a implementation: errors, uptime and health (TRACE-162) — 2026-12-01 ET

- **Base:** `main` `2a01bc1` (#233 merged; tree equal to #233 head `38744ef`, where this was built). PR #234 retargeted to `main` 2026-12-01 ET; no merge commit was needed. Branch `claude/phase7-o3a-errors-uptime`, worktree `mercurius-o3a-impl`. The main checkout's uncommitted AN-R1 edits are not part of it.
- **Authority:** [DEC-2026-074](../../governance/DECISION-LOG.md) with Codex's implementation conditions. Record: [O3a](../../governance/PHASE-7-OBSERVABILITY-O3A.md); [ADR-006](../../governance/ADR-006-ERROR-MONITORING-AND-UPTIME.md).
- **Built:** `/api/health` (liveness only); `src/lib/observability/errorReporting/` (policy, route templates, SDK options, browser and server clients); `src/instrumentation.ts`; the client hook; `@sentry/browser` and `@sentry/core` 11.21.0; `.env.example`; the "Error reporting privacy" workflow and `playwright.error-reporting.config.ts`.
- **Evidence:** lint, typecheck, secret scan, audit (0), unit 97 files and 1601 tests pass locally. `next build` and the real-Chromium lane were not run locally because of host memory pressure; CI runs both.
- **Not done:** any Sentry or UptimeRobot account, DSN, monitor, alert rule or production telemetry; hosted change; merge; deploy. O3b undecided. C2a production verification, O2 checks and Phase 7 acceptance pending.
- **Next:** Codex reviews the PR (record §7 lists the review points, including the four coverage gaps in §7.3). Activation follows record §8 in three separately authorized stages: R code release (merge), S Sentry production telemetry, U external monitors.

# Phase 7 O3a approval recorded on #233 (TRACE-162) — 2026-12-01 ET

- **Base:** #233 head `6e36453` (revision 4, on `main` `fe63602`). Same branch and worktree as below. The main checkout's uncommitted AN-R1 edits are not part of it.
- **Owner approval (2026-12-01 ET), [DEC-2026-074](../../governance/DECISION-LOG.md):** the O3a card §1 as written at `6e36453`, subject to Codex's implementation conditions (verbatim in OWNER-APPROVALS). Not O3b; not production activation.
- **Recorded:** card status, approval record, §7 notes, §9; OWNER-APPROVALS; DECISION-LOG; TRACE-162. The UptimeRobot email statement now quotes the availability-monitoring page's FAQ: the Free plan includes 5-minute checks "with email alerts" (read 2026-12-01).
- **Implementation:** separate PR stacked on this branch (`claude/phase7-o3a-errors-uptime`).
- **Not done:** any account, DSN, monitor, alert rule or production telemetry; hosted change; merge; deploy. C2a production verification, O2 checks and Phase 7 acceptance stay pending.
- **Next:** Codex reviews this head; Josh decides #233's release. If #233 merges first, the implementation PR is retargeted to `main`.

# Phase 7 O3 decision card revision 4 and C2a status reconciliation (TRACE-162) — 2026-12-01 ET

- **Base:** `main` `fe63602` (#232 merged), already merged into #233's branch as `dcc7f47`. Same branch and worktree as below. The main checkout's uncommitted edits are not part of it.
- **Owner instructions (2026-12-01 ET):** split O3; correct O3-5; a short O3a approval card; O3b costs explicit; reconcile C2a. Not an approval of any O3 choice.
- **Card revision 4** ([O3](../../governance/PHASE-7-OBSERVABILITY-O3-DECISION-CARD.md)):
  - **O3a** (errors, uptime, `/api/health`) and **O3b** (allowlisted log export and retention) are separate packages with separate decisions (§0, §7);
  - **O3a approval card** (§1): Sentry Developer and UptimeRobot Free; the Sentry field allowlist and exclusions, proved by a test; Josh by vendor email; `/`, `/login`, `/api/health` every 5 minutes; $0 a month. Production activation is not on the card;
  - **O3-5 corrected:** revision 3's "both minimum and maximum" with an accepted unbounded removal delay is withdrawn. Policy A (90-day target, asynchronous unbounded deletion) and Policy B (at most 90 + N days, by a scheduled sweep) are separate choices (§5.5);
  - **O3b costs:** receiver hosting priced (AWS Lambda or a separate Vercel project, official pages read 2026-12-01), plus storage and each policy's deletion costs. All totals are arithmetic on stated assumptions until O3-11/O3-12 measure usage; CloudWatch Logs and any query service are not priced;
  - new IDs: O3-5 (replaces O3-5a/5b), O3-8a/8b, O3-10a/10b, O3-13.
- **C2a status, observed through GitHub only (about 11:55 UTC):**
  - #232 merged from the owner's account at 11:48:02 UTC as `fe63602`; head `8cf721a`, whose code, migration, tests and scripts equal the reviewed `0e0ff24` (`git diff --stat` touches only HANDOFF, TRACEABILITY and the O2 record);
  - GitHub shows Vercel Production deployment `8194647150` for `fe63602`, status `success` at 11:48:48 UTC. Vercel's own READY state and production behavior were not checked;
  - post-merge Analytics privacy 46639930867 passed; CI 46639930855 was in progress;
  - not recorded anywhere: §8.2's pre-merge readback, and Codex's review of `8cf721a`;
  - recorded in the C2a record §8.3. Production verification stays pending under its own authorization. No migration push.
- **Not done:** O3 implementation; any account, monitor, drain or configuration; hosted query or usage read; merge of #233; O2 test alert, SLA scan, webhook check.
- **Open:** O3-1..O3-13 (O3a and O3b); C2a production verification; E-5 purge; T-10; F1; AG-1; W-2; X-7. O2 checks pending. Phase 7 not accepted.
- **Next:** Codex reviews #233 revision 4. Josh decides the O3a card; O3b's decisions can follow separately.

# Phase 7 O3 decision card PR and C2a implementation review record (TRACE-162) — 2026-11-30 ET

- **Superseded in part (2026-12-01):** the #232 gates below describe the state before the merge. See the entry above for #232's merged state, and card revision 4 for O3-5.
- **Base:** `main` `ef97ed7` (#230 merged). Documentation-only branch `claude/phase7-o3-decision-card`, in its own worktree. The main checkout's uncommitted AN-R1 edits (TRACE-157) are not part of it. Card: [O3](../../governance/PHASE-7-OBSERVABILITY-O3-DECISION-CARD.md).
- **#232 review (conversation review, relayed by the owner):** Codex reviewed `0e0ff24`.
  - No blocking implementation finding; D-1..D-6 accepted.
  - Exact-head CI 46555916171 and Analytics privacy 46555916286 passed (both `pull_request` runs on `0e0ff24`, confirmed read-only).
  - Source review only: Codex ran no local tests or hosted queries.
  - Recorded here, not on #232's branch, so #232's head stays at the reviewed `0e0ff24`.
- **#232 gates:**
  - The migration is already pushed (C2a record §8.1). Do not push it again.
  - §8.2's pre-merge readback waits for Josh's authorization. A mismatched head, hash, ACL, fingerprint or migration state means stop.
  - Merge and production verification are separately authorized.
  - **Conflict:** #232 conflicted with `main` (HANDOFF, TRACEABILITY) after #230 merged, which is S-5 at the reviewed head.
  - **Resolution, on the owner's instruction:** `main` `ef97ed7` was merged into #232 as `8cf721a` (no force push). Migration, application code, tests and scripts are identical to `0e0ff24`; only HANDOFF, TRACEABILITY and the O2 record (equal to `main`) differ.
  - Codex reviews the resolution at the new head. The §8.2 readback and the merge stay pending their separate authorizations.
  - **Update 2026-12-01:** #232 was merged from the owner's account as `main` `fe63602` (11:48:02 UTC). The C2a record on `main` still lists §8.2 as "prepared … not run"; whether it ran before the merge is not recorded in the repository. Production verification stays separately authorized.
- **O3 card, revisions 2 and 3** (Codex's directions; not owner approvals):
  - prices, quotas and commercial-use terms from official vendor pages only;
  - export separated from destination costs; "under a dollar a month" withdrawn;
  - S3 destination with a 90-day lifecycle rule (§3.4); illustrative totals on stated volumes;
  - the CFG-011 platform-log scope is owner decision O3-6;
  - separate S/D/R/B/P approvals.
  - Corrections to revision 1: Better Stack's free tier is "for personal projects"; Sentry Logs keeps 30 days, so it cannot be the log store.
  - Revision 3:
    - Vercel's team-wide IP hiding ("IP addresses are hidden in your Drains"), to be verified before it is relied on;
    - query strings, referrers, fingerprints and raw messages are not covered by it. Mercurius carries one-time credentials in query strings (`/set-password`, `/api/early-access/unsubscribe`);
    - O3-5a/O3-5b separate event time, object creation, expiration eligibility and physical deletion. S3 Lifecycle alone does not bound deletion, so the tolerance is Josh's decision;
    - the recommendation is data minimization through an allowlisting receiver, not a raw drain. Every choice stays unapproved.
- **Merge-artifact repair** (separate commit `3d60fd7`): the duplicate TRACE-162 row and the orphaned HANDOFF heading left by #230's merge.
  - **No unique governance evidence was removed.** The one dropped sentence ("Owner-run recipient configuration is prepared, not run.") was superseded by the recipient-configured sentence, which is kept.
  - A scripted check shows every other fragment of both rows is in the result.
  - The HANDOFF change only moves a heading.
- **Evidence:** whitespace, link and secret checks (PR body). No tests (documentation only).
- **Not done:** hosted query or write; usage read; any account, drain, monitor or service configuration; merge; deploy; O2 test alert; SLA scan; webhook check.
- **Open:** O3-1..O3-12 (O3-5 now O3-5a and O3-5b); C2a merge path (above); E-5 purge; T-10; F1; AG-1; W-2; X-7. Phase 7 not accepted.
- **Next:** Codex reviews #233 revision 3 and #232's conflict resolution. Josh decides O3. #232 and #233 both edit the TRACE-162 row and the top of this file; whichever merges second resolves the conflict, keeping both entries.

# Phase 7 C2a implementation: support acknowledgement and reply notice (TRACE-162) — 2026-11-30 ET

- **Authority:** owner approval of C2a Part A, A-1..A-7, as written at `9217600`, with Codex's conditions 1–4 ([DEC-2026-073](../../governance/DECISION-LOG.md)). Part B's ten groups stay open.
- **Merged first:** #231 (plan, documentation only) at verified head `9217600` with exact-head CI 46512570586 success; `main` `3e71bbd`.
- **Base:** `main` `3e71bbd`. Branch `claude/phase7-c2a-impl` in the worktree `/home/josh/projects/mercurius-c2a-plan` (stack script `.phase5-local/stack.sh`, `phase5-isolated` ports 5552x). The main checkout's uncommitted AN-R1 edits (TRACE-157) are untouched and not part of it. Record: [C2a](../../governance/PHASE-7-SUPPORT-NOTICES-C2A.md).
- **Built:** migration `20261208001000` (`private.support_notice_recipient`; acknowledgement in `open_support_ticket`; reply notice only to an eligible participant and `participant_notification_created` in `post_support_message`); A-7 admin reply-result and help wording; vendor controlled copy for the acknowledgement.
- **Evidence:** clean replay (244); SQL 138 94/94; full SQL 131 files / 9,881 PASS; support concurrency pass (S1, S8); mutations 7/7 caught; unit 1,554; typecheck; lint (changed files); secret scan; build `EXIT=0` (synthetic env); changed browser specs 43/43. Money and schema fingerprints unchanged apart from the two restated functions and the helper (record §7.1). Local `phase5-isolated` was stopped for the build; restart it before SQL work.
- **For Codex:** record §6 D-1..D-6 (SF-8c and SQL 130 D also change; vendor copy wording; spec placement; admin + homeowner self-reply; two extra mutants).
- **Hosted (owner: "please push any migrations"):** readback matched base; dry run listed only `20261208001000`; pushed 01:05:37 UTC; readback after equals the local replay (functions, helper owner-only, money and "not changed" fingerprints); dry run up to date. Record §8.1. Done before Codex review and before exact-head CI finished.
- **Not done:** merge; deploy; production checks; O2 test alert, scans, webhook checks; email, reminders, scheduler, booking, payments.
- **Prepared, not run (2026-11-30 ET):** pre-merge hosted verification, record §8.2: `scripts/support-notices-readback.sql` (read-only), the money fingerprint and a dry run, with expected values and stop conditions S-1..S-6. No push is expected; the migration is already applied.
- **Separate:** #230's O2 evidence is untouched. O2's owner page check, HQ-6 test alert, first SLA scan and first webhook check stay pending. The O3 decision card is on its own branch (`claude/phase7-o3-decision-card`), not in this PR.
- **Next:** Codex's final review of this PR at its exact head with green CI. Then, each under its own owner authorization: §8.2 verification, merge, Production READY.
- **Status 2026-12-01 (supersedes "Not done: merge; deploy" and "Next" above):** merged as `main` `fe63602`; GitHub reports a successful Vercel Production deployment; §8.2 and production verification not recorded as run. Details in the entry at the top and the C2a record §8.3.

# Phase 7 C2a plan: support acknowledgement and reply notice (TRACE-162) — 2026-11-30 ET

- **Base:** `main` `3c69802` (#229 merged). Documentation-only branch `claude/phase7-c2a-plan`, in a separate worktree. The main checkout's uncommitted AN-R1 edits (TRACE-157) are not part of it. Plan: [C2a](../../governance/PHASE-7-SUPPORT-NOTICES-C2A-PLAN.md).
- **Codex directions (conversation review, relayed by the owner; not owner approvals):**
  - plan §1: items 1–8;
  - plan §1.1: Q-1 (SF-8b changes in C2a; not F1 or gate acceptance) and Q-3 (truthful admin reply-result wording joins C2a).
  - plan §1.2: Codex's plan review at `129b51a` accepts Q-1..Q-4 and is clear subject to four implementation conditions (real-function eligibility tests incl. legacy, admin-only and mixed-role; eligibility fixed at notice creation; replay, rollback, T-8, grants, access and fingerprints preserved; neutral "Reply saved." when the field is absent) and final-head CI.
- **Planned, not built:**
  - an acknowledgement notice for requests opened through Support;
  - a reply notice only to a participant who can open the ticket (F-1);
  - a helper `private.support_notice_recipient`;
  - the admin reply-result wording;
  - a ticket-source map of 10 rows;
  - tests SQL 138, with deliberate SQL 128/129 changes.
- **Decisions:**
  - Part A (A-1..A-7) **awaits the owner's approval**.
  - Part B (FD-C groups 1–10, payment and payout separate) is unapproved.
  - The instruction to open this PR is not a policy approval.
- **Evidence:** whitespace, link and secret checks (PR body). No tests run (documentation only).
- **Not done:** application code, migration, hosted action, merge, deploy, email, scan, webhook check, booking, payment.
- **O2 (unchanged):** the signed-in recipient's page check, the HQ-6 test alert, the first SLA scan and the first webhook check are pending, each separately authorized. Production serves `3c69802`, `dpl_CE6q4Coa9n3f92dvQiDSYKA3a3a1`, READY (Vercel metadata read 2026-11-30 ET).
- **Conflict note:** #230 also edits the TRACE-162 row and the top of this file. Whichever merges second keeps both entries.
- **Next:** the owner decides A-1..A-7 and authorizes the plan's release; then the implementation PR, with the hosted push before merge under its own authorization. No implementation or merge before then.

# Phase 7 O2 re-review, merge, hosted readback and recipient (TRACE-162) — 2026-11-30 ET

- **Base:** `main` `d16b953` (#228 merged 16:50:08 UTC; tree = PR head `a0c8070`). Evidence through §9.5 merged as #229 (`main` `3c69802`); §9.6 on `claude/phase7-o2-recipient-evidence`. Record: [O2](../../governance/PHASE-7-OPERATOR-ALERTS-O2.md) §9.
- **Re-review:** Codex re-reviewed `a0c8070` in conversation (not a GitHub review):
  - §8.1 and §8.2 are cleared;
  - the refusal-after-unknown wording and the S-7 bullet are accepted.
- **CI:**
  - exact head `a0c8070`: CI 46451311628 success; Analytics privacy 46451311502 success;
  - `main` `d16b953`: Analytics privacy success; CI 46466441159 `backend` and `lifecycle` success, `application` running at 17:08 UTC.
- **Order deviation:** the merge came before steps A–C. The Vercel commit status turned "Deployment has completed" at 16:51:45 UTC (READY not verified).
- **Hosted, observed:** on the owner's "Please push migration", the step A gate ran (readback 17:21:42 UTC, then the dry run).
  - `20261207001000` was already recorded.
  - Every value equals §5's post-push table: definitions `12|b8a609c2…`, rows `0/0/0/0`, R4 `0/0`, R5 `0/0/0`, Z unchanged, money md5 `e56fa2de…`.
  - The dry run reported up to date.
  - `db push` was not run.
- **Not established:** who or what applied the migration, and when (16:50–17:21 UTC).
  - The repository configures no apply-on-merge mechanism.
  - The "Supabase Preview" check on `d16b953` is consistent with one but records no output.
  - On 2026-11-19, a merged migration did not reach production.
  - Merging is not recorded as applying migrations.
- **Recipient configured (owner: "can you handle recipient setup?"):** 20:23:51 UTC, `configured = true`.
  - The owner-notification address was read from `src/lib/ownerNotifications.ts` into the shell (never printed), not typed into a hidden prompt.
  - Readback: R3 `0/0/1/1`, R4 `1/1`, R5 `0/0/0`; all else identical to §9.4.
  - Record §9.6.
- **Pending, each separately authorized:** Production READY and page verification; HQ-6 test alert; first production SLA scan; first webhook check.
- **Open:** E-5 purge; C2; O3; T-10; F1; AG-1; W-2; runbook adoption (X-7). Phase 7 not accepted.
- **Next:** the owner confirms the migration's provenance if known. Step 4 verification: signed in as the recipient, `/admin/alerts` shows "0 open alerts"/"No open alerts" and no badge; another admin sees "Alerts are addressed to the project owner".

# Phase 7 O2 review corrections (TRACE-162) — 2026-11-30 ET

- **Base:** #227 merged as `main` `7890f51` (tree identical to `61d9757`, already in this branch). #228 head was `4b15df2`; Codex reviewed both. The corrections are on `claude/phase7-o2-alerts-impl`. Record: [O2](../../governance/PHASE-7-OPERATOR-ALERTS-O2.md) §8.
- **Fixed:**
  - the acknowledgement open count is read from the server (a replayed retry, another tab, delayed reads), with order and account guards, and feedback and focus kept;
  - wording: nothing is said about an earlier unknown attempt, and "reloaded" appears only after the list read succeeds;
  - the five runbook corrections, and runbook README §4 (alert response).
- **Evidence:** operator-alerts unit 22; client mutations 12/12; build `EXIT=0` (synthetic env); alerts spec 20/20 and 40/40 repeated; neighbors 78/78; lint, typecheck, secrets, link check. SQL unchanged and not rerun locally.
- **Analytics privacy run 46440543810:** a pre-existing timing race: the click lands before `AnalyticsConsent`'s listener effect runs. Evidence: the trace order, 1/10 failures locally on this branch, and 2/30 on `main` `7890f51` without O2. Not caused by O2. Not rerun; the test is unchanged. A fix belongs to the analytics slice (record §8.4).
- **Retarget:** `main` merged in (no file change); the PR now targets `main`.
- **Open:** E-5 purge; C2; O3; T-10; F1; AG-1; W-2; runbook adoption (X-7). Phase 7 not accepted.
- **Not done:** hosted query, dry run or push; recipient configuration; test alert; merge; deploy; scans; checks; purges; CI reruns.
- **Local:** `phase5-isolated` stopped for the build. Restart it before any SQL work.
- **Next:** Codex re-reviews the final head. Then the owner authorizes the record §5 steps separately.

# Phase 7 O2 review preparation (TRACE-162) — 2026-11-30 ET

- **Base:** `main` `c52c92b` (#226 merged). #227 head `c4484fc` → `61d9757` (DEC-2026-072 recorded with the design; §8.1 decided; stale "open" statements removed; TRACE-162's duplicate rows from #225/#226 consolidated). #228 was `5520381` (conflicting with its base); `61d9757` merged in (`6b4a844`), then `31880fa` and the evidence commit. Still stacked on #227.
- **M4/M5/M13** (record §4.3.1):
  - M4 is equivalent: under the episode lock the `on conflict` is unreachable, and its preconditions are now pinned (SQL 137, script isolation refusals).
  - M5 has the same rows and answers; it is now distinguished by the waiting point (`Lock:advisory`).
  - M13 is equivalent for tenure (every `user_roles` column is a key column); it is now distinguished by a no-key role-row UPDATE (I-2).
  - Rerun: 29/30 caught, M4 the only survivor. One-offs confirm M5 outcomes and M13 tenure cases unchanged.
- **SQL 131:** the exclusion is narrowed to `private.operations_alerts` (the first version left four O2 tables without a content check). Mapping of the guarantee: record §4.3.2.
- **Evidence:** clean replay 243; full SQL 130 files / 9,785 PASS; SQL 137 209/209; concurrency 27/27 after both SLA scripts (all pass); mutations 29/30 (M4 equivalent); readback script values recorded in record §5; lint (script) and secrets pass. No application code changed, so unit, build and browser were not rerun locally; CI runs them.
- **Rollout:** record §5, steps A–G, each separately authorized; `scripts/operator-alerts-readback.sql` gives the expected readbacks.
- **Open:** E-5 purge (it must take the episode lock); runbook lines O2 makes false (record §6; V2 follow-up before the first scan or check); C2; O3; T-10; F1; AG-1. Phase 7 not accepted.
- **Not done:** hosted query, dry run or push; recipient configuration; test alert; merge; deploy; scans; checks; purges; scheduler; email; booking; payments; CI reruns.
- **Next:** Codex reviews #227 and #228. After #227 merges: retarget #228 to `main`, merge `main` if it moved, inspect the diff, read final-head CI.

# Phase 7 O2 operator alerts implementation (TRACE-162) — 2026-11-29 ET

- **Base:** stacked on #227's head `28f85d1` (design rev 2, still open); `main` `441edcc` re-fetched. Branch `claude/phase7-o2-alerts-impl`, PR base `claude/phase7-o2-alerts-design`; retarget to `main` after #227 merges. Record: [O2](../../governance/PHASE-7-OPERATOR-ALERTS-O2.md).
- **Owner decisions recorded:** AR-1 E-1..E-7 and W-1..W-5 as [DEC-2026-072](../../governance/DECISION-LOG.md), verbatim in OWNER-APPROVALS. Codex's five rev-2 conditions mapped in record §1.2.
- **Built:**
  - migration `20261207001000`;
  - SQL 137;
  - `scripts/operator-alerts-concurrency.mjs` and its CI step;
  - `/admin/alerts`, the recipient-only sidebar count, and the SLA-page wording fix.
  - SQL 131 changed on purpose (D-1: the design's "unchanged" claim was wrong).
- **Evidence:** clean replay 243; full SQL 130 files / 9,778 PASS; SQL 137 202/202; concurrency 19/19 and both SLA scripts unchanged and passing; fingerprint `61 | eb3f9702…`; mutations 27/30 SQL (M4/M5/M13 equivalent) and 8/8 client; unit 1,539; lint, typecheck, secrets; build `EXIT=0` with synthetic env; alerts spec 28/28 repeated; 399 admin-page browser tests 397, then 2 flakes passing on rerun. Full browser suite left to CI.
- **Open:** E-5 purge not built; W-2 reassess before payments; T-10; F1; AG-1; runbook §4.
- **Not done:** hosted query, dry run or push; recipient configuration; test alert; merge; deploy; scans; checks; purges; scheduler; email; booking; payments.
- **Local:** `phase5-isolated` left running on the clean replay (the mutation harness restored the original migration); `phase7-3d1` untouched.
- **Next:** Codex reviews the PR; #227 merges, then retarget; owner authorizes the rollout steps in record §5 separately.

# Phase 7 O2 operator-alerts design (TRACE-162) — 2026-11-29 ET

- **Base:** `main` `441edcc` (#225 merged), fetched before work. Open PR #226 (V2 runbooks) untouched. Branch `claude/phase7-o2-alerts-design`. Design: [O2](../../governance/PHASE-7-OPERATOR-ALERTS-O2-DESIGN.md).
- **Owner decisions recorded:** FD-A, FD-B, FD-G as [DEC-2026-071](../../governance/DECISION-LOG.md) (verbatim in OWNER-APPROVALS). Manual scans kept; no email or external channel.
- **Designed (documentation only):**
  - private append-only alert and acknowledgement ledger;
  - T-5/T-8 alerts from an insert trigger on SLA observations;
  - admin-run webhook check for repeated failures and dead letters (SF-11);
  - project-owner recipient set by a DB-owner step with the email at run time;
  - keyed acknowledgement, no read state;
  - `/admin/alerts`.
- **Money isolation:** the design touches no money-fingerprinted function, table, trigger or grant. O2-M (an at-detection trigger on `money_webhook_events`, inside `money_process_payment_event`) is isolated and not proposed.
- **Revision 2 (same day, PR #227 in place):** Codex's review of `564d3ea` applied. R-1..R-8 accepted subject to conditions (§8.2). Corrections C-1..C-6 (§8.3): recipient-only webhook-check counts; recipient and role row locks on acknowledgement; one expiry predicate on every path plus deletion and re-alert terms; keyed test alert; at-check webhook snapshot; deterministic refusal of a reused acknowledgement key.
- **Owner decisions (answered later the same day):** AR-1 (terms E-1..E-7) and W-1..W-5 were answered on 2026-11-29 ET, each as recommended, and recorded as [DEC-2026-072](../../governance/DECISION-LOG.md) (verbatim in OWNER-APPROVALS). They are no longer open; the design's §8.1 marks each chosen option. Open: Codex re-review of revision 2.
- **Not done:** code, test, migration, hosted action, merge, deploy, email, scheduler, booking or payment.
- **Conflict note:** #226 also appends to the TRACE-162 row and the top of this file. Whichever merges second keeps both entries.
- **Next:** Codex re-reviews revision 2. Implementation is PR #228, stacked on this PR.
# Phase 7 V2 operator runbooks (TRACE-162) — 2026-11-29 ET

- **Base:** `main` `85715cf`, fetched before work; open PR #225 (M1) only, untouched. Branch `claude/phase7-v2-operator-runbooks`. Record: [V2](../../governance/PHASE-7-OPERATOR-RUNBOOKS-V2.md).
- **Built (documentation only):** [`governance/runbooks/`](../../governance/runbooks/README.md):
  - README: roles, shared S-1..S-7, alert response **pending**;
  - QUEUES (Q-01..Q-14);
  - OWNER-EMAIL-RECOVERY;
  - EMAIL-EVIDENCE (recovery and shutdown);
  - SCANS-AND-PURGES.

  Eight items per procedure, from implemented source and approved authorities only.
- **Marked, not decided:**
  - EO-1..EO-8, including the EO-2 weekly purge and backup operator;
  - the first production SLA scan and purge, and whether later scans need authorization (O-4);
  - cadence; OD-3/4b/6/7; AG-1; FD-A/B/G.
  - #225's findings are cited as pending review.
- **Evidence:** a scratch link, identifier and quote check: 0 failures, and it caught planted errors. `git diff --check` and secret scan are in the PR body. No application tests (no code).
- **Not done:** application or test change, migration, hosted query or action, merge, deploy, email, probe, scan, purge, scheduler, booking or payment.
- **Conflict note:** #225 also appends to the TRACE-162 row and the top of this file. Whichever merges second keeps both entries.
- **Next:** Codex reviews R-1/R-2 (O-1..O-5). The owner adopts or amends each runbook (X-7). The alert section follows FD-A and O2.

# Phase 7 M1 audit-record completeness (TRACE-162) — 2026-11-29 ET

- **Base:** started on `main` `3988989`. #224 (C1) was untouched and merged as `85715cf` during the session; work was moved onto `85715cf`. Branch `claude/phase7-m1-audit-completeness`, main checkout. Record: [M1](../../governance/PHASE-7-AUDIT-COMPLETENESS-M1.md).
- **Built (tests and documentation only):** TV-4 inventory of 23 admin override and manual-correction paths, with MPS §9 fields marked present, implied, partial, absent or N/A against source. SQL 136 pins 25 audit-table shapes plus `notifications`, and runs the commands of 11 paths as a synthetic admin or finance operator with measured notification counts. SQL 135 is C1's, so M1 takes 136.
- **Evidence:** SQL 136 72/72 direct; full suite 129 files / 9,576 PASS on `85715cf` (after `prepare-phase5-local.mjs`); 7/7 mutations caught (harness in ignored `.phase5-local/m1`); secret scan. Exact-head CI in the PR body.
- **Reported, not repaired:**
  - D-1: no audit record names the message it caused, and `notifications` has no event key.
  - D-2: a dispute decision changes payout eligibility without naming a financial record.
  - Q-1..Q-5: reason-code sets; which overrides must notify; MPS §6.2 "pre-override result"; finance before values; override scope.
  - E-1..E-3: 10 paths from source and existing tests only; hosted state not examined; money effect of admin status targets.
- **Not done:** application, database or audit-record change, migration, hosted query, merge, deploy, email, scheduler, booking or payment. C1 defects, O1 review, log retention and unapproved scope decisions stay open.
- **Local:** host rebooted mid-session (scratchpad cleared, nothing lost); `phase5-isolated` left running for review reruns; `phase7-3d1` untouched.
- **Next:** Codex reviews the record (R-1..R-4) and SQL 136; the owner answers Q-1..Q-5.
# Phase 7 C1 notification acceptance evidence (TRACE-162) — 2026-11-29 ET

- **Base:** `main` `3988989` (#223 O1 merge; CI 46278212388 passed), re-fetched before work and before push. Branch `claude/phase7-c1-notification-evidence`, main checkout. Record: [C1](../../governance/PHASE-7-NOTIFICATION-EVIDENCE-C1.md).
- **Built (tests only):** SQL 135 covers TV-1, the 15 G2-02 events, through their client commands. It asserts every written row and recipient, keyed replays and refused repeats with no row, and RLS readback: 161 assertions, 5/5 mutations caught. `homeowner-notifications.spec.ts` covers TV-2 with 19 tests at 320/1440 px.
- **Evidence:** full SQL suite 128 files / 9,504 PASS, after `prepare-phase5-local.mjs` copied SQL 135 (the isolated stack runs a copy of `supabase/tests`). New spec 19/19 and repeated 38/38; neighbor notification specs 45/45. Unit 1,525; lint, typecheck, secrets; build `EXIT=0` with synthetic env, hosted host in 0 build files. Exact-head CI in the PR body.
- **Reported, not repaired:** D-1..D-7 (timestamp contrast 3.16:1; unread visual only; unavailable notice not announced; focus lost after mark all; bell counts newest 20; mixed bell signal; unpaid-cancellation waiver wording) and O-1..O-5 (NM-1 drift: N-FUL-10 via `admin_decide_dispute`; decline re-match offer row).
- **Not done:** application or producer change, migration, hosted action, merge, deploy, email, automation, booking or payment. O1 review, TV-10 log readback and log retention stay open. Phase 7 not accepted; no deferral approved.
- **Local:** `phase5-isolated` stack left running for review reruns; `phase7-3d1` untouched.
- **Next:** Codex reviews SQL 135, the spec and D-1..D-7 / O-1..O-5; the owner decides on repairs and the merge.

# Phase 7 O1 structured-log coverage (TRACE-162) — 2026-11-29 ET

- **Base:** `main` `33ba3d5` (#221, #222 merged; no open PRs), re-fetched before work. Branch `claude/phase7-o1-structured-logs`, main checkout. Record: [O1](../../governance/PHASE-7-STRUCTURED-LOGS-O1.md).
- **Built:** the 11 API routes and two helpers of MR-4 now log only through `mercurius.oplog.v2`. One server correlation ID per request, passed to `submitEarlyAccess` and `deliverDraftEmail`. Logger additions only: 19 events, 11 routes, 2 source kinds, 3 error codes. ESLint `no-console` for `src/app/api`; transitive guard `tests/unit/api-logging-guard.test.ts`; behavior tests `tests/unit/api-structured-logs.test.ts`.
- **Evidence:** typecheck, changed-file lint, secrets pass; unit 91 files / 1,525 (`--exclude '.phase5-local/**'`); 5/5 mutations caught; responses identical to `main` in 17 scenarios; build `EXIT=0` with synthetic env, hosted host in 0 build files. Exact-head CI in the PR body.
- **Docs corrections (owner-requested):** proposal TV-7/X-5/§9.4 keep every checklist §3 step, including the H-8 rotation evidence; G3-06a/G3-06b split, PD-9 on G3-06a only; Codex's "7.5G-1's implementation choices I-1–I-6 are acceptable." recorded verbatim (proposal §2.3, 7.5G-1 record §8.5, TRACE-159/162).
- **Not done:** migration, hosted query or action, merge, deploy, TV-10 log readback, email activation, scheduler, booking or payment change. No deferral approved; Phase 7 not complete.
- **Local:** `phase5-isolated` stack was already stopped and was not needed; `phase7-3d1` left running.
- **Next:** Codex reviews I-1..I-11 and record §6 (page-level server logging outside MR-4); the owner decides on the release.

# Phase 7 scope-freeze and closeout proposal (TRACE-162, PR #222 revision 2) — 2026-11-28 ET

- **Base:** `main` `41d34ec` (unchanged). Branch `claude/phase7-closeout-register`, documentation only. Replaces the first revision's register with [the proposal](../../governance/PHASE-7-SCOPE-FREEZE-PROPOSAL.md); every earlier gap is mapped in its Appendix A. #221 not incorporated.
- **Reconciled:** review evidence split into design rulings, implementation review and "no review found" (not "not reviewed"). 11 code rows have no implementation review found (8 with design rulings), 5 lack a re-review. 7.5G-1: R-1..R-5/C-1..C-3 recorded; I-1..I-6 no recorded ruling. Codex's hosted readback of `20261202001000` (2026-11-24) recorded; its push time stays unrecorded. PR comments #162–#222 hold no Codex ruling.
- **Proposed (unapproved):** alert outcome AO-1..AO-5 with channel options 1–4 (no provider mandated); DEC-2026-069 manual scans kept, scheduler as PD-1; superseded checks kept as not performed, replaced by current-release verification (PD-7); 14 packages in five workstreams (matcher M2 and money-function work isolated); card X-1..X-8, PD-1..PD-11, FD-A..FD-J. Proposed first package: O1 structured logs.
- **Not done:** no code, test, migration, hosted query, merge, deploy, email, scheduler, booking or payment change. Not Phase 7 acceptance; nothing approved.
- **Next:** Codex reviews; owner answers the §9 card.

# Phase 7.5G-2 sourcing queue implementation (TRACE-159) — 2026-11-28 ET

- **Base:** built on #219's head `84359ea`; #219 merged as `7a52676` (same tree) before the push, so the commit was rebased onto it and the PR targets `main` (record §7). Branch `claude/phase7-5g2-sourcing-queue`, main checkout, `phase5-isolated` stack. Record: [7.5G-2](../../governance/PHASE-7-SOURCING-QUEUE-7-5G-2.md).
- **Built:** migration `20261206001000`: `admin_sourcing_queue()` (admin-only, `STABLE`, read-only; kinds, related event with basis and tie rule, `plan_visit`, `offer_terms_block`) and the `sourcing` summary row after `applications`. `/admin/sourcing` (Refresh only, no row links, no sidebar entry), account-bound controller. SQL 134; SQL 127, 129, 133 and two unit tests changed on purpose.
- **Evidence:** SQL 134 104/104; 22/22 SQL mutants; full suite 127 files / 9,343 PASS on a clean replay of 242; fingerprints unchanged except the two functions (summary `5d98e849…`, reader `195b245c…`), money `61 | eb3f9702…`; browser sourcing 9/9, admin-operations + portals 40/40; unit 1,485; build with synthetic env; old client on the new summary: main's overview tests pass (one pre-existing deep-link failure on main's own build, record §4.6).
- **Local:** session killed twice (host memory/load); scratchpad cleared once (mutation harness lost after its results were recorded). `phase7-3d1` left running; `phase5-isolated` stopped for builds.
- **Not done by Claude:** hosted push or write, merge, deploy. Claude's session ran hosted read-only checks only (step 7 HQ-2; step 5 Vercel read). 7.5G-1's READY/HQ-1/HQ-2 stay separate.
- **CI on `d3e6126`:** CI `46151205881` (PR) success; push run `46151144882` attempt 1 cancelled by concurrency, attempt 2 (owner re-run) success; Analytics privacy and Supabase Preview pass (record §4.7).
- **Merged early:** the owner merged #220 at 18:01:53Z (`41d34ec`) before Codex review and before any recorded migration push. Post-merge hosted readback: `20261206001000` already applied (242), dry run up to date, md5s/ACLs/execute/money all match (record §6.1). `main` CI `46173623785` and Analytics privacy `46173623747` on `41d34ec`: success, attempt 1.
- **Evidence PR (2026-11-28):** docs-only branch `claude/phase7-5g2-post-merge-record` on `main` `41d34ec`. Adds record §5.1 review index, §6 stop conditions, §6.2 status table. Rollback target `dpl_B8qQYV3pTxJSR32NaNdG5e7jejZz` (`7a52676`). HQ-2 pass (Claude's session; 11 rows, one read-only snapshot, owner-admin caller, parity true, finance restricted; **sourcing had zero items**). Step 5 READY for `41d34ec` observed by Claude's session, **not independently verified**. HQ-1 and step 8: **pending owner results**. Access-governance finding AG-1: hosted has 2 admin users vs DEC-2026-025; no account identified or changed. 7.5G-1 overlap cross-referenced in its record §8.7; nothing there marked complete.
- **Still not run:** browser mutant; old-client check limited to the fixture (§4.6).
- **Next:** owner supplies HQ-1 and `/admin/sourcing` results and decides AG-1; Codex reviews the merged code (I-1..I-10, §5.1) and step 5; Codex/owner decide how 7.5G-1's §8.6 steps close.

# Phase 7.5G-2 plan: OD-4a approved, SG-9 accepted (TRACE-159) — 2026-11-27 ET

- **Base:** #219 head `ed209ae` with `main` `d47b0f4` (#216 merged) merged in. Documentation only. Record: [7.5G-2 plan](../../governance/PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md) §11.4.
- **Owner:** OD-4a approved 2026-11-27 ET: admin-only name "Sourcing", description "Requests awaiting a provider or fallback consent. No sourcing deadline is set. Counts reflect stored matching state." Recorded as [DEC-2026-070](../../governance/DECISION-LOG.md) and in OWNER-APPROVALS. It does not decide OD-4b, eligible-provider definitions or deadlines.
- **Codex (relayed by the owner):** revision 2 at `ed209ae` technically clear; SG-9 accepted (no row links, no sidebar entry; the overview links to `/admin/sourcing`).
- **Not done:** merge of #219 (not authorized), hosted query, push. TRACE-159 is updated by the implementation PR.
- **Next:** implementation on a branch stacked on this head; retarget it to `main` after #219 merges.

# Phase 7.5G-2 sourcing queue plan, revision 2 (TRACE-159) — 2026-11-27 ET

- **Base:** `main` `6614691` (#218 merged at its head `c9e1b25`, revision 1; the Codex corrections were not in it). Branch `claude/phase7-5g2-sourcing-plan-r2`, documentation only. Record: [7.5G-2 plan](../../governance/PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md) §11.2.
- **Codex rulings (conversation review, not a GitHub review):** SG-1, SG-3, SG-4, SG-5 and SG-8 accepted. SG-2 revised: `related_event_at` and `related_event` (`provider_operation`, `offer_closed`, `request_created`) with a stated tie rule, and no claim that a time is a lower bound or the exhaustion time. SG-6 revised: `plan_visit` returned, no reassignment authority. SG-7 revised: row after `applications`, before finance, linking to a read-only `/admin/sourcing` list on the same reader. Opening or refreshing it performs no business writes.
- **Correction:** P-5 also covers withdrawals inside the 24-hour search deadline (E5), not only plan visits.
- **Decisions:** OD-4a recommended "Sourcing" / "Requests awaiting a provider or fallback consent. No sourcing deadline is set. Counts reflect stored matching state." **Not approved.** SG-9 (no row link, no sidebar entry) open for Codex.
- **Not done:** no code, test, migration, hosted query, push, merge or deploy. TRACEABILITY and #216's entries left as they are.
- **Next:** Codex reviews revision 2; the owner decides OD-4a; then implementation in a separate PR.

# Phase 7.5G-2 sourcing queue plan (TRACE-159) — 2026-11-27 ET

*Revision 1. Corrected by the entry above.*

- **Base:** `main` `1e97f95` (#217 merged; 7.5G-1 on `main`, release checks not done). Branch `claude/phase7-5g2-sourcing-plan`, documentation only. Record: [7.5G-2 plan](../../governance/PHASE-7-SOURCING-QUEUE-PLAN-7-5G-2.md).
- **Planned, not built:** `admin_sourcing_queue()` plus a `sourcing` summary row (`20261206001000`, SQL 134 provisional). Entry: `pending` with `exhausted`, `awaiting_consent` or legacy `sourcing`. Excluded: cancelled, `awaiting_match` (incl. `rematch_failed`), offers past expiry (as stored, not settled on read). `since` is a derived lower bound with a named basis (`provider_left`, `last_offer_closed`, `request_received`), never `updated_at`. Overlap with `blocked_inactive` offers at other terms: listed in both with an `offer_terms_block` cross-reference.
- **Decisions:** OD-4a wording is an owner proposal, **not approved**. Codex SG-1..SG-8. OD-4b and OD-6 unchanged.
- **Not done:** no code, test, migration, hosted query (including the optional legacy count), merge or deploy. TRACEABILITY left to #216.
- **Next:** Codex reviews the plan; the owner decides OD-4a.

# Phase 7.5G-1 on main via #217: ledger reconciliation (TRACE-159) — 2026-11-27 ET

- **Base:** `main` `1e97f95` (#217 merged 01:23:19 UTC on 11-28). #217 merged `claude/phase7-5g-scope-plan` (head `a028998`, which holds #215) into `main`, so 7.5G-1 is on `main`. `main`'s tree equals `a028998`; the migration blob `ca146a1` is unchanged. Record [§8.4](../../governance/PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md).
- **#216:** `main` merged in (`8374c84`, no implementation change). It is now documentation only: this record, TRACE-159 and this handoff. The migration is not duplicated or reapplied.
- **CI:** #217 exact head `a028998`: CI 46082028446 and Analytics privacy 46082028294 success. `main` `1e97f95`: CI 46092855229 (`backend`, `lifecycle`, `application`) and Analytics privacy 46092855233 success. Nothing rerun.
- **Not observed:** Production READY for `1e97f95` (GitHub records deployment `8122571509`, status success), HQ-1, HQ-2, and the hosted state of `20261205001000` (recorded, not re-verified). No hosted query was run.
- **Review outstanding (separate from CI):** Codex I-1..I-6 and V-1..V-4 (record §8.5).
- **Next:** owner authorizes the read-only release checks in record §8.6 (optional catalog recheck, READY, HQ-1, HQ-2 runner check, HQ-2). 7.5G-2 sourcing plan is a separate documentation PR.

# Phase 7.5G-1 recovery onto main (TRACE-159) — 2026-11-27 ET

*Superseded by the entry above: #217 later merged 7.5G-1 into `main`.*

- **Base:** `main` `294eb22` (#214 merged 21:52:04 UTC). #215 (head `9fbdc04`) was never retargeted and merged into `claude/phase7-5g-scope-plan` as `a028998` (22:59:37 UTC), so at that point 7.5G-1 had not reached `main` or deployed. Branch `claude/phase7-5g1-recovery-main`; record [§8](../../governance/PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md).
- **Recovered:** commit `26d1594` = `main..a028998`, the 13 files of 7.5G-1, with an empty diff against `a028998`. The migration blob `ca146a1` is unchanged since `77b6160`, so it is the file the recorded push applied. A second commit reconciles the record, TRACE-159 and this handoff only.
- **Hosted:** the push and readback of `20261205001000` are **recorded** (record §5, entry below); this recovery ran no hosted query, so they are not re-verified.
- **Evidence:** #215's CI on `9fbdc04` is historical (stacked base). The replacement PR's exact-head CI is in its body.
- **Not done:** merge, deploy, READY check, HQ-1/HQ-2, any hosted query or push, 7.5G-2.
- **Next:** Codex reviews the replacement PR. The owner decides on optional read-only re-verification (record §8.3) and the release.

# Phase 7.5G-1 applications awaiting review (TRACE-159) — 2026-11-27 ET

- **Base:** stacked on #214's head `5810e60` (7.5G plan revision 2 = `main` `2039d25` plus documentation). Branch `claude/phase7-5g1-applications-review-queue`, main checkout, `phase5-isolated` stack. Record: [7.5G-1](../../governance/PHASE-7-APPLICATIONS-REVIEW-QUEUE-7-5G-1.md). Retarget to `main` after #214 merges.
- **Codex review (in conversation, not a GitHub review):** R-1..R-5 accepted; C-1 parity from real database output through the real `applicationQueueState`; C-2 parity only for fully loaded data from one database state; C-3 order `created_at, id`, with fixtures for intake revisions and for linked onboarding without a review start. Recorded in plan §9.
- **Built:** migration `20261205001000`: `admin_application_review_queue()` (admin-only, `STABLE`, `{checked_at, items: [{application_id, since}]}`, `since` = application received) and `admin_operations_summary` with `applications` after `offer_terms`. `SUMMARY_QUEUES.applications`; SQL 133; parity script and fixture; unit parity test; browser rows. SQL 127 (S1–S4, S8/S9) and SQL 129 R15 (summary md5) changed on purpose.
- **Evidence:** record §3–§4 (clean replay 241 migrations; fingerprints unchanged except the two functions; money `61 | eb3f9702…`; full SQL 126 files / 9,233 PASS; 14/14 mutants; unit 1,416; browser 52/54, then 2/2 on rerun).
- **Local:** the host rebooted during the old-client build, which cleared the scratchpad. Another slice's `phase7-3d1` stack came back up and was left running.
- **Not done (at implementation; the hosted steps were later run, see Hosted below):** hosted dry run, push and readback (record §5 gives the exact steps), merge, deploy.
- **Next (at implementation; superseded by the recovery entry above):** Codex reviews (I-1..I-6). The owner authorizes the push before merge, then merges #214 and then this PR.
- **Hosted (2026-11-27 ET, owner instructions):** dry run 20:48 UTC listed only `20261205001000`. Pushed 20:51:26–20:51:29 UTC after a guard dry run. Readback matched: latest `20261205001000` (241), reader md5 `3070dcdd…` (execute for `authenticated` only), summary md5 `779d61f5…`, money `61 | eb3f9702…` (record §5). Not merged or deployed; the release of #214, then #215, is the owner's.

# Phase 7.5G scope plan (TRACE-159) — 2026-11-27 ET

- **Base:** `main` `2039d25` (#212 merged 16:01:03 UTC), fetched before work. Branch `claude/phase7-5g-scope-plan`, documentation only. Record: [7.5G plan](../../governance/PHASE-7-OPERATIONS-QUEUES-PLAN-7-5G.md).
- **Independent of #213 (7.5F-2):** open, head `57a1e7a`. When read, its `analytics-privacy` check had failed (run 46030022960) and `backend` was still running; it was not rerun or investigated. Its review, CI and release are not complete. TRACEABILITY's TRACE-159 row and DEC-2026-069 are left alone because #213 edits them.
- **Planned, not built:** OQ-1 step 6 is split. **7.5G-1** (recommended): `admin_application_review_queue()`, which restates the merged `applicationQueueState` awaiting-review rule on the server, plus an `applications` row in `admin_operations_summary` (one function-only migration, `20261205001000` provisional; SQL 133; SQL 127 S1 and the browser fixture change on purpose). **7.5G-2:** a sourcing queue after OD-4a and Codex S-1..S-5.
- **Separated:** approved requirements versus open decisions for sourcing (OD-4a/4b, OD-6), eligible-provider counts (OD-3, AC-1 D-4, no matching version defined) and operator reporting (D-6, OD-5 beyond in-app, P-4); plan §4.
- **Not done:** no code, test, migration, CI, hosted query, merge, deploy, scan, purge, email, scheduler, booking or payment change.
- **Next:** Codex reviews the plan (R-1..R-5). 7.5G-1 needs no owner policy decision, only the hosted push authorization and the release when it is built.
- **Revision 2 (2026-11-27 ET):** Codex accepted R-1..R-5, relayed in conversation (not a GitHub review). R-3 wording is "application received", and intake revisions do not reset it. Clarifications C-1 (parity from real SQL output through the real `applicationQueueState`), C-2 (parity only for fully loaded data from one database state) and C-3 (order `created_at, id`; fixtures with several intake revisions and with linked onboarding but no review start). Plan §9. Not merged; merging needs owner release authorization.
# Phase 7.5F-2 SLA observation operator page (TRACE-159) — 2026-11-27 ET

- **Base:** `main` `5cfe5b0` (#211 merged 2026-11-26 23:55:34 UTC; `main` CI 45913754650 success), fetched before work. Branch `claude/phase7-5f2-sla-observation-page`, main checkout. Record: [7.5F-2](../../governance/PHASE-7-SLA-BREACH-OBSERVATION-7-5F-2.md).
- **Verified (GitHub only):** #212 open (docs: `20261204001000` on hosted, readback matched, 2026-11-27 ET), not re-verified; deployment of `5cfe5b0` not verified; no hosted query.
- **Built:** `/admin/sla-observations` + nav entry; `slaObservations.ts` (parsers, classification, wording), `slaObservationsController.ts` (account-bound reads, scan → lookup → same-key retry, purge), `useSlaObservations`. No migration or database-function change.
- **Evidence:** record §5 (unit 38/38; 13/15 client mutations caught, 2 equivalent, incl. the two deferred from 7.5F-1; browser spec; typecheck, lint, secrets, build).
- **Gaps (reported, not built):** G-1 no retention readback (purge control always shown), G-2 no purge-outcome lookup, G-3 no expired-backlog count, G-4 runs readback capped at 100.
- **Local:** host rebooted mid-session; `phase5-isolated` stack stopped for the build (not needed by this slice); `phase7-3d1` left running. **Incident:** the first build inlined `.env.local`'s hosted Supabase URL, so the local proxy sent ~17 rejected `GET /auth/v1/user` calls with the synthetic token to hosted Auth (no DB query or write; record §5.3); rebuilt with CI's synthetic env.
- **Hosted dry run (owner instruction, 15:02 UTC):** up to date, nothing pending through `20261204001000`; no push, no readback.
- **Not done:** merge, deploy, hosted scan or purge, scheduler, alerts, email.
- **Next:** Codex reviews the PR (I-1..I-13, G-1..G-4, D-1..D-3); owner accepts #212 before merging this (D-3); first hosted scan and purge stay separate authorizations.

# Phase 7.5F-1 forward repair F208-1 (TRACE-159) — 2026-11-26 ET

- **Base:** `main` `89973fa` (#208 merged 15:59:55 UTC), fetched before work. Branch `claude/phase7-5f1-replay-purge-repair`, main checkout, `phase5-isolated` stack. Record: [7.5F-1 §8](../../governance/PHASE-7-SLA-BREACH-OBSERVATION-7-5F-1.md).
- **Verified:** `20261203001000` pushed to hosted per record §6.1 (not re-queried); `main` deployment not verified; no open PR; numbering free.
- **Built:** migration `20261204001000` (detector step 4 reads start and result in one statement; start without result `XX000`; absent pair too old); SQL 132; `scripts/sla-replay-purge-concurrency.mjs` + `backend` CI step. `20261203001000` unedited.
- **Evidence:** record §8.5 (merged function fails SQL 132 ×4 and the script at W1; repaired passes; 6 mutants; fingerprints unchanged except the detector).
- **Not done:** hosted dry run and push, merge, deploy, scans, purges, 7.5F-2.
- **Next:** Codex reviews the repair PR (R-1, O-1); owner authorizes the dry run and push (record §8.6) before merge; then 7.5F-2.
- **#211 merged** as `5cfe5b0` (2026-11-26 23:55:34 UTC). **2026-11-27 ET, owner instruction:** dry run showed `20261204001000` already on hosted (applier and time unrecorded); no push run; readback matched the repaired local values (record §8.6.1). Deployment READY not verified. Next: 7.5F-2.

# Phase 7.5F-1 SLA-breach observation database foundation (TRACE-159) — 2026-11-25 ET

- **Base:** `main` `80100d3` (#207 merged), fetched before work. Branch `claude/phase7-5f1-sla-db-foundation`, main checkout, `phase5-isolated` stack. Record: [7.5F-1](../../governance/PHASE-7-SLA-BREACH-OBSERVATION-7-5F-1.md).
- **Owner approval (2026-11-25 ET):** OD-1, OD-2, P-1..P-7 as [DEC-2026-069](../../governance/DECISION-LOG.md) (90-day logical retention, manual purge, any admin, no scheduler); implementation and local verification only.
- **Built:** migration `20261203001000` (five `private` tables, guard trigger, detector, key issuer, four readbacks, purge, grants; retention row 90 days); SQL 131; `scripts/sla-detector-concurrency.mjs` + `backend` CI step. Implementation choices I-1..I-15 for Codex (record §4).
- **Evidence:** record §5 (SQL 131, full suite, script, mutations, fingerprints, CI).
- **Hosted push (2026-11-26 ET, owner instruction):** dry run listed only `20261203001000` (so 7.5D's `20261202001000` was already on hosted); pushed 13:14 UTC; readback matched (record §6.1).
- **Not done:** merge, deploy, scans, purges, 7.5F-2 page, scheduler, alerts.
- **Next:** Codex reviews PR #208; merging is the owner's release decision; then 7.5F-2.

# Phase 7.5F SLA-breach observation plan (TRACE-159, OD-1/OD-2) — 2026-11-25 ET

- **Base:** `main` `846dd34` (#204), fetched before work. Branch `claude/phase7-5f-sla-observation-plan`, documentation only. Record: [7.5F plan](../../governance/PHASE-7-SLA-BREACH-OBSERVATION-PLAN-7-5F.md).
- **Reconciled:** #203 merged as `01a5dd1` (CI success; Codex re-review not recorded; READY not verified). #204 re-merged #202's branch: trees identical to #203's commits, duplicate documentation lines only; consolidated in revision 2 (one TRACE-159 row, 7.5E header and §11.4, this file), unique facts kept (plan §1.2). Open PRs: #206 (draft, untouched).
- **Planned, not built:** append-only `private.operations_sla_observations` + `private.operations_sla_detector_runs`; `admin_detect_sla_breaches(run_key, limit)` calls the existing T-3/T-4/T-5/T-8/T-10 readers as the invoking admin; key `(rule, kind, subject, due_at)`; try-lock with audited `skipped`; per-rule savepoints; unknown outcomes resolved by run-key readback; four admin readbacks. M-1..M-9 state what manual scans miss (counts are a lower bound).
- **Not done:** any code, test, migration, CI, hosted action, scheduler, notice. OD-1/OD-2 and P-1..P-7 unapproved; D-1..D-9 decided by Codex (technical).
- **Revision 2 (2026-11-25 ET):** Codex F-1..F-6 applied: key lock then recheck of replay, actor and normalized limit; start → observations → result with non-deferrable keys; recorded keys excluded before the cap; `not_visible` lookup stays unknown, same-key retry; `evaluated_at` vs per-rule `observed_at`, no coverage claim from scan intervals; read-time retention expiry, readback exclusion, expired-only admin purge sharing the scan lock. Read cost stays unbounded (cap limits inserts). Tests K, N, F, P, U, T, R, L. Card split into approvals A–E. Still unimplemented.
- **Revision 3 (2026-11-25 ET):** Codex's revision-2 review (relayed in conversation; verbatim in plan §12) applied as F-7..F-10: `57014` settles the attempt only, lookup settles the run; expired rows hidden even while undeletable; bounded purge of observations, runs and old purge-log rows, refused while retention is unset; timestamp-bearing v7 run keys start a scan only within 24 h, 7-day retention floor; M-7 corrected. Tests U (held original, cancelled retry), R, Q, M; AC 5–7. Codex recommends 90-day retention (unapproved), shown apart from the null-value build proposal; no indefinite retention approved. No per-item D-1..D-9 ruling relayed then.
- **Revision 4 (2026-11-25 ET):** Codex's final technical decisions (in conversation; plan §9, §12): D-1..D-7, D-9 accepted, D-8 superseded; F-7..F-10, 24 h key window, 7-day floor and timestamp-bearing keys accepted (P-2 not decided). Clarified: purge limit n ⇒ ≤ 4n physical rows, logical and physical counts; key timestamp not issuance proof or authorization. Merged `main` `397922e` (#206) as `835befe`: kept the one TRACE-159 row, took main's TRACE-161 row. **Technical plan review clear, subject to final-head CI and owner decisions.**
- **Next:** owner decides OD-1/OD-2 (card §10) with P-1..P-3, P-2/P-7 retention; then 7.5F-1 (database), 7.5F-2 (page).

# /services Option C redesign (TRACE-161) — 2026-11-24 ET

- **Base:** `main` `afa0be8`, fetched before work. Branch `claude/services-option-c-redesign` in the main checkout (the 7.5E repair branch is pushed and unchanged). Record: [Option C](../../governance/SERVICES-PAGE-OPTION-C.md).
- **Owner instruction:** redesign `/services` from the Option C reference with live catalog data and licensed stock photos; Plan Builder deferred, builder and its entry points untouched.
- **Built:** split hero, four featured photo cards, compact catalog rows under the existing filters, one closing block; names, descriptions and links in the initial HTML from an anonymous server read (`force-dynamic`); five Pexels photos through a manifest-checked WebP pipeline (`pending_owner_review`); pricing-read failure is reported.
- **Evidence:** record §6 (unit 1,383; lint, types, secrets, build; browser 12/12 isolated; 4/4 unit mutations; screenshots).
- **Flags:** D-1 no service detail page, so cards and rows lead to early access with the service preselected; F-1 no canonical/`metadataBase` site-wide.
- **Not done:** merge, deploy, detail page, canonical.
- **Next:** Josh reviews the draft PR (photos, D-1..D-5); Codex reviews the diff.
- **#205 merged** as `24fd251` (2026-11-25 21:29:45 UTC); deployment not verified.
- **Revision 1 (2026-11-25 ET, owner instruction):** branch `claude/services-option-c-r1` from `main` `24fd251`, new draft PR (the instruction named #205, merged meanwhile). featured cards jump to their own catalog row (`#service-<id>`; a hiding filter resets to All services; row scrolled clear of the header and focused; rows keep "Join early access" with the service preselected). Pool Service photo replaced with a screened pool (Pexels 11400444, An Flamand; `pending_owner_review`). Evidence: record §§6.5–6.6. Plan Builder and detail pages still out of scope.

# Phase 7.5E admin notification readback (TRACE-159, OD-5) — 2026-11-24 ET

- **Base:** `main` `dcc62e1` (#201 merged 18:18:48 UTC), fetched before work; main CI 45458156906 success. Branch `claude/phase7-5e-admin-notification-readback` in the main checkout (reuses the `phase5-isolated` stack). Record: [7.5E](../../governance/PHASE-7-ADMIN-NOTIFICATION-READBACK-7-5E.md).
- **Owner approval (2026-11-24 ET):** OD-5 only for an admin page of existing notices addressed to the signed-in operator; recorded as [DEC-2026-068](../../governance/DECISION-LOG.md). Not external alerts, email, new producers or automation.
- **#201 reconciled (dated note):** merged as `dcc62e1` from `28b31ca` (exact-head CI 45442433660 success, no review object). Hosted push of `20261202001000` and the deployment are **not verified**: no record exists and no hosted query was made. If not pushed, it needs the owner's authorization.
- **Characterized:** admins can SELECT every notification row (RLS "Admins can view all notifications") but UPDATE only their own; 14 producers write one row per admin; links are four admin routes plus `/notifications` (homeowner-only) from three shared loops. No migration needed.
- **Built:** `/admin/notifications` and a Notifications entry under Overview. The 7.2B vendor hook moved to `useOwnNotifications` (vendor behavior and channel unchanged); every read, count, write and realtime subscription names the operator's `user_id`, and a realtime row for another account is ignored. Stored text as bounded text; severity hidden; links limited to existing admin routes, request-related and homeowner-only links open `/admin/requests?request=<id>`. The page states it is in-app only and proves no one was alerted.
- **Evidence:** SQL 130 47/47; full SQL 123 files / 8,974 PASS (clean replay); unit 1,366; typecheck, lint, secrets, build pass; browser admin-notifications 11/11 and vendor-notifications/admin-operations/portals 49/49 (three load timeouts passed on rerun); 13 mutations caught (6 SQL, 6 unit, 1 browser). Final-head CI: PR body.
- **Found:** F-3 three TRACE-159 rows in TRACEABILITY (stale merge copies); the complete row was updated, none deleted.
- **Not done:** hosted action, merge, deploy, external alerting, email, scheduler, breach detector, thresholds, producers. OD-1/2/6, OD-5 external channel, HQ-1..HQ-6 open.
- **Next:** Codex reviews the PR (D-1..D-7, record §7); owner confirms whether `20261202001000` was pushed.
- **Review repair (2026-11-24 ET, record §11):** Codex accepted D-1..D-7 subject to F-1 and F-2. F-1: `src/lib/ownNotificationsController.ts` binds state and every async completion (loads, pages, counts, writes, readbacks, realtime) to an owner epoch; an account change, sign-out, disable or unmount resets state and makes late writes `stale` (no feedback, no navigation); the hook never renders another owner's snapshot; both pages remount per account. F-2: only a confirmed write or a successful readback establishes read state; a failed readback is `unknown` ("couldn’t confirm … may be out of date", Refresh). Tests: `tests/unit/own-notifications-controller.test.ts` (24, held-request switches A→B, A→B→A, sign-out/disable; F-2 single, bulk, chunks) and 2 browser tests. 7.5D record now carries Codex's hosted readback at 22:50:29 UTC (`20261202001000` latest; three md5s match local); push timing and deployment READY still unverified. Evidence: record §11.4. No migration, hosted action, merge or deploy.
- **#202 merged before the repair:** `afa0be8` at 2026-11-25 00:33:39 UTC from `8569ece`, no review object; `main` (and, per DEC-2026-037, production; not verified) has the unrepaired code. Repairs moved to branch `claude/phase7-5e-review-repair` (cherry-picked, identical tree; the copies pushed to the merged branch are inert).
- **Next (after repair):** Codex re-reviews the follow-up PR's head; merging it is the owner's release decision.

# Phase 7.5D support first reply (TRACE-159, DF-3) — 2026-11-24 ET

- **Base:** built on `main` `7f66d9a` + #199's reconciled head `6a753f3` while #199 was open; #199 then merged as `aeb20e4` (same tree), and the branch was rebased onto it with no content change. Branch `claude/phase7-5d-support-first-reply` in worktree `mercurius-phase7-5d-support-first-reply` (reuses the `phase5-isolated` stack; `node_modules` hard-linked, since Turbopack refuses a symlink outside the root). Record: [7.5D](../../governance/PHASE-7-SUPPORT-FIRST-REPLY-7-5D.md).
- **#199 reconciled first:** `main` had been merged into #199 (`373861c`) and its CI failed: SQL 128's SF-3 fixture lacked #198's NOT NULL `commission_rate_bps`. Fixed as `6a753f3` (stamp 1000; no assertion changed); 147/147; full suite 121 / 8843 PASS.
- **Built:** migration `20261202001000`: private `support_first_response_at` (earliest operations participant message) and restated `admin_support_queue` and `support_ticket_json`: overdue = open/in progress, no such reply, original target past; `first_response_at` in queue items and operator detail only. `admin_operations_summary` unchanged. Operator wording "Awaiting first reply — overdue", "awaiting first reply past target", column "First reply" ("Replied …" / "Due … · overdue").
- **Evidence:** SQL 129 82/82; SQL 128 SF-9 changed on purpose, 149/149 (#199's version fails exactly the two DF-3 pins); SQL 127 and fixture unchanged; full SQL 122 / 8927 PASS; 15/15 SQL mutations; money `61 | eb3f9702…`, 846 other functions and all relations, columns, triggers, indexes and policies unchanged; unit 28/28; typecheck, lint, secrets, build pass; browser (support, admin-operations) 25/25; 5/5 unit and 1 browser mutation caught (record §6.4). #199 exact-head CI on `6a753f3`: 45428311738 success.
- **Recorded, not repaired:** F-1 (reply notice on provider/operator-filed work items links the homeowner to a ticket they cannot open); O-1 homeowner post-reply wording deferred; O-2 dialog does not show the first reply; O-3 missing key = no reply.
- **Not done:** hosted dry run and push, merge, deploy, scheduler, email, booking, payment, new SLA policy.
- **Next:** Codex reviews the PR (D-1..D-4, record §8); the owner authorizes the dry run and push of `20261202001000` before merge; merge = deploy.

# Phase 7.5C local staged-failure characterization (TRACE-159, SF-1..SF-12) — 2026-11-23 ET

- **Base:** `main` `126c85f` (#197, 7.5B, merged 18:38:01 UTC), fetched before work; no 7.5C branch or PR existed. Branch `claude/phase7-5c-staged-failure-characterization` in worktree `mercurius-phase7-5c-staged-failures` (reuses the `phase5-isolated` stack through an ignored `.phase5-local/stack.sh`; `node_modules` symlinked). Record: [7.5C](../../governance/PHASE-7-OPERATIONS-STAGED-FAILURES-7-5C.md).
- **Built (tests and documents only):** `supabase/tests/128_operations_staged_failures.sql`, 147 assertions, rolled back. Real readers and producers (batch, offer expiry, webhook pair, support and owner-email commands); preconditions written directly where no command reaches them cheaply. Each scenario asserts queue, alert, audit and communication across every outbound channel; SF-9 pins DF-3 as a known defect; SF-12 pins fulfillment aged `null`.
- **Evidence:** money `58 | af0fae6e…` derived on `main` (not #198's value); function, table and trigger fingerprints unchanged after the runs. SQL 128 147/147 through CI's runner; full SQL suite 120 files PASS; 19/19 targeted mutations caught. Final-head CI: PR body.
- **Discrepancies (not repaired):** SD-1 SF-7 exhaustion appears as `blocked_inactive` in offers at other terms while the gate is off; SD-2 the same-day support branch reads `now()` (exercised only inside weekday hours; local runs exercised `standard`).
- **7.5B reconciled (dated notes):** merged as `126c85f`; hosted push recorded on #197 (not re-verified); GitHub Production deployment record (not verified READY); main CI 45240469564 failed one browser accessibility test (`mds.spec.ts:108`, unrelated to 7.5B; not rerun); HQ-1/HQ-2 not done.
- **#198:** checked, not incorporated; its `127_pilot_standard_commission.sql` shares the `127` prefix with `main`; 7.5C uses `128`.
- **Not done:** no migration, application change, hosted query, email, scheduler, booking, payment or policy change; not merged. Not Phase 7 acceptance.
- **Next:** Codex reviews the PR (R-1..R-6, record §8); owner decides the main CI rerun.
- **Reconciled (2026-11-24 ET):** `main` `7f66d9a` (#198) merged in as `373861c`; SQL 128's SF-3 fixture now stamps `commission_rate_bps = 1000` (#198 made it NOT NULL). No assertion changed. SQL 128 147/147; full suite 121 files / 8843 PASS; money `61 | eb3f9702…` (record §6.1).

# Pilot standard commission 10% (DEC-2026-067, TRACE-160) — 2026-11-23 ET

- **Base:** `main` `ebc7de5` (#196), fetched before work. Branch `claude/pilot-commission-10pct`. Independent of open #197 (its `20261130001000` is not included). Record: [PILOT-COMMISSION-10.md](../../governance/PILOT-COMMISSION-10.md).
- **Found:** the ordinary 15% was never snapshotted: `private.money_split` recomputed `round(service × 15 / 100)` on every capture, refund, payout and reconciliation, so a constant change would have repriced history. `platformFee.ts` (0.15) is imported by no repository code but is digest-pinned recovered source of the hosted August `stripe-webhook` v13, so it is kept; whether that legacy webhook is still live is F-1 (unverified).
- **Built:** migration `20261201001000`: append-only `private.money_commission_policies` (1500/750 history; 1000/500 effective at the push); `money_snapshots.commission_rate_bps` (existing rows 1500 via a metadata-only default, then no default); publication stamps the policy rate and refuses one in the terms; `money_split` uses the stamp; promotions at 5%; a 7.5% reservation is `commission_changed`, refused at publication and released by the existing sweep; finance page reports the rates. Copy from `src/lib/commission.ts`.
- **Evidence:** SQL 127 78/78; legacy money suites pinned to the historical policy pass unchanged; upgrade rehearsal across the real migration passes; 12 mutants (11 caught, 1 equivalent); fingerprint `main` `58 | af0fae6e…` → branch `61 | eb3f9702…`. Full SQL 119 files / 8,629 PASS; money concurrency scripts PASS; unit 1,311; lint, types, secrets, build pass; affected browser specs 93/93.
- **Hosted (owner instruction 2026-11-23):** inventory showed 0 money snapshots and 0 reservations (gate closed). Hosted already had #197's `20261130001000`; its file was placed locally, uncommitted, only for the history check (no `migration repair`). Pushed `20261201001000` alone, 00:44:59–00:45:03 UTC 2026-11-24. 10% effective `2026-11-24 00:45:03.001674+00`; fingerprint `61 | eb3f9702…` matches.
- **Not done:** merge, deploy, gate change, vendor notice, real transaction.
- **Open:** F-1 hosted legacy `stripe-webhook` v13 at 15%; finance two-person review (DEC-2026-064 condition); Codex review; owner T-1 (accepted-but-uninvoiced bookings at 10%), T-2 (republish unpaid pre-push invoices), T-3 (vendor notice).
- **Next:** merge #198 promptly (copy still says 15% on Production until then); Codex and finance review.
# Phase 7.5B operations overview summary truth repair (TRACE-159, DF-1, DF-2) — 2026-11-23 ET

- **Base:** `main` `ebc7de5` (#196 merged), fetched before work. Branch `claude/phase7-5b-summary-truth-repair`. Record: [7.5B](../../governance/PHASE-7-OPERATIONS-SUMMARY-TRUTH-7-5B.md).
- **Built:** migration `20261130001000` restates only `admin_operations_summary`: fulfillment aged `null`, and offers at other terms from `admin_offer_terms_queue().items`, appended before finance. Grants, finance handling, error isolation and existing order are unchanged. `SUMMARY_QUEUES`: no fulfillment `agedLabel`; offer terms linked to `/admin/requests#offer-terms-queue`. No page change.
- **Tests:** SQL 127 (67; nonempty fixtures including `rematch_failed`). SQL 108 unchanged. The browser fixture is SQL 127's asserted output (`checked_at` normalized; `scripts/derive-operations-summary-fixture.mjs --check`). Unit tests cover key coverage in both directions; 4 new browser tests.
- **Evidence:** money fingerprint `58 | af0fae6e…` and the 843 other function definitions unchanged. Full SQL suite 119 files / 8618 PASS; unit 1307/1307; typecheck, changed-file lint, secrets and build pass; admin-operations 18/18. 12 mutations caught (5 SQL, 5 client, 1 fixture, 1 browser). `main`'s client passes its own spec against the new summary.
- **Local:** another slice's stack (`phase7-3d1`) keeps running; with it, builds on this 5.6 GB host need this slice's stack stopped (two OOM kills). The generated `AGENTS.md` block stays uncommitted.
- **Not done (owner authorization needed):** hosted dry run and push before merge, merge, READY readback, HQ-1/HQ-2. Exact steps: record §6. DF-3 and the other 7.5 slices have not started.
- **Next:** Codex reviews the PR (R-1..R-7 in record §7).

# Phase 7.5A operations queues, ownership and SLA contract (TRACE-159) — 2026-11-22 ET

- **Base:** `main` `63c8010` (#193), fetched before work. Branch `claude/phase7-5a-operations-queues-contract`, documentation only. Independent of open #194 (not merged or incorporated). Record: [operations queues contract](../../governance/PHASE-7-OPERATIONS-QUEUES-CONTRACT.md) (OQ-1).
- **Mapped:** 14 queue families. Aging is computed on read by design (DEC-2026-045 choice 8), so no breach is ever recorded. The one self-recording escalation (DEC-2026-006 72 h, `run_lifecycle_batch`) runs only from the scheduler, which is not installed. There is no operator alert channel: admin in-app rows are write-only, and no error/uptime provider exists. Only support stores an owner and an assignee. T-1..T-11 is the complete list of approved timing rules; everything else has none.
- **Defects:** DF-1 overview fulfillment "aged" is always 0; DF-2 the summary omits the offers-at-other-terms queue; DF-3 support "past response target" measures "still open". **AC-1 corrected:** the live matcher computes no pool count (L-1 cited a superseded body); only the superseded Phase 1 matcher produced `sourcing`.
- **Recommended 7.5B:** function-only restatement of `admin_operations_summary` (fulfillment aged `null`; add offer terms), client mapping and parity tests. No policy decision; the hosted push needs owner authorization.
- **Open:** OD-1..OD-7; AC-1 D-1, D-4, D-5, D-6. Carried unchanged: 7.3D gates (EO-1..EO-8, PG-1/G-1), O-1..O-9, CFG-011 log retention.
- **Not done:** no code, test, migration, hosted query, scheduler, email or activation.
- **Next:** Codex review of OQ-1; then 7.5B.
- **Revision 2 (2026-11-22 ET):** `main` `83c8fea` (#194) merged in; source references rechecked (unchanged). Codex's 7.5A review applied as RV-1..RV-5 (contract §12): SF-6b run records (same-run replay inserts none; a new run ID inserts a second without re-escalating); HQ-2 on one `REPEATABLE READ READ ONLY` snapshot; fourteen families, ten with a server reader; breach observations kept separate from the DEC-2026-006 escalation; missing-alert pins are characterization, not gate acceptance; CD-1 recorded as Codex's direction. Original baseline kept as history (§1.2). Next: review/release clearance for #196, then 7.5B from `main`.

# Phase 7.4C `request_started` once per draft (TRACE-158, D-2) — 2026-11-22 ET

- **Base:** `main` `aab602b`; carries #193's evidence commit unchanged (#193 still open). Branch `claude/phase7-4c-request-started-once-per-draft`, PR #194. Record: [7.4C](../../governance/PHASE-7-ANALYTICS-REQUEST-STARTED-ONCE-PER-DRAFT-7-4C.md).
- **Owner approval (2026-11-22 ET):** D-2, once per draft, for implementation only, not merge or production configuration.
- **Built:** `RequestDraft.startCounted` (default `false`, booleans only, no version bump); `captureAnalytics` returns `true` on SDK handoff only; `continueFromServices` captures the start only while uncounted. `request_step_completed` unchanged. The F-1 test is replaced; 7 new browser tests and unit tests.
- **Evidence:** unit 1301/1301 local; typecheck, lint, secret scan, build pass; Analytics privacy 24/24 on `092e5cf`; 10 mutations caught (4 browser runs + 1 rerun on temporary draft PR #195; 3 unit locally). Final-head checks: record §3.2.
- **Local:** other slices' Supabase stacks (`phase7-3d1`, `phase5-isolated`) restarted after a VM reboot and overloaded the host (load 30–57), so the full local lane could not finish; left running. Local vitest also collects the untracked `.phase5-local/wt`; excluded locally. The generated `AGENTS.md` block stays uncommitted.
- **Not done:** not merged; D-1, D-3..D-6 open; no new event, property, consent, database, PostHog, Vercel or email-gate change; 7.3D stays unactivated.
- **Next:** Codex reviews #194 (R-1..R-9 in record §5). Merging needs owner release authorization.

# Phase 7.4B review and release evidence (TRACE-158) — 2026-11-22 ET

- **Base:** `main` `aab602b` (#191 merged 18:21:35 UTC, head `45bb89b`). Branch `claude/phase7-4b-release-evidence`, documentation only. Record: [7.4B](../../governance/PHASE-7-ANALYTICS-TRIGGER-VERIFICATION-7-4B.md) §7.
- **Review:** Codex reviewed #191 retrospectively at `45bb89b` (relayed by the owner; no GitHub review object). No blocking issue. R-1 accepted only for the isolated synthetic lane; no hosted bot-signal override is authorized. R-2..R-5 accepted.
- **Release:** Production `dpl_GiQ9e13H4rBES5hpDGaZHqHmpG4e` Ready on `aab602b`, aliased to `www`. Post-merge Analytics privacy 45054623422 success (35/35, 17/17). CI 45054623308 success (backend, lifecycle, application; finished 18:56:23 UTC).
- **Corrected:** record §3.2 said the Analytics privacy job runs only for pull requests; it also runs on pushes to `main` that touch its paths.
- **Not done:** D-2 prepared for the owner (acceptance criteria and implementation prompt in chat), not implemented; F-1 remains pinned. D-1..D-6 open. No source, PostHog, Vercel, database or email-gate change; 7.3D stays unactivated.
- **Next:** owner decision on D-2; on approval, one bounded implementation PR.

# Phase 7.4B analytics call-site trigger tests (TRACE-158) — 2026-11-22 ET

- **Base:** #190 merged as `0f48cff` after exact-head CI 45024066373 passed on `ff81620` (contract unchanged from reviewed `501720b`; the merge only brought in `main`). Branch `claude/phase7-4b-analytics-trigger-tests`, PR #191. Record: [7.4B](../../governance/PHASE-7-ANALYTICS-TRIGGER-VERIFICATION-7-4B.md).
- **Built (tests only):** route tests call the real coverage and early-access handlers and server analytics with a synthetic database client, `after` and SDK. 13 browser tests in the existing lane cover sign-in, identity, signup, provider and service views, the intake events (reused and refused saves, F-1 pinned) and the listeners. `isolate()` is unchanged. The job also runs the route test and triggers on `tests/fixtures/browser-session.ts`.
- **Evidence:** route 21/21; browser 17/17 on GitHub runners; the job took 2 min 6 s of its 12-minute limit. 5 route and 11 browser mutations caught, 1 equivalent (B-M12). Browser mutations ran through temporary draft PR #192, now closed with its branch deleted.
- **Local:** two other worktrees' Supabase stacks overloaded the 5 GB VM (load 20–45); the new browser tests could not open a page locally, so browser acceptance rests on CI. The stacks were left running. The generated `AGENTS.md` block is uncommitted.
- **Not done:** no source, event, property, consent, replay, PostHog, Vercel or database change; no hosted traffic. D-1..D-6 open; auth handoff (A-16) out of scope. #191 is not merged.
- **Next:** Codex reviews #191 (R-1..R-5 in record §6). Merging needs owner release authorization.

# Phase 7.4A analytics coverage and event contract (TRACE-158) — 2026-11-21 ET

- **Base:** `main` `458555a` (#188), re-fetched before work. Branch `claude/phase7-4a-analytics-coverage-contract`. Documentation only. Record: [analytics coverage contract](../../governance/PHASE-7-ANALYTICS-COVERAGE-CONTRACT.md) (AC-1).
- **Owner instruction (2026-11-21):** continue independent Phase 7 work. Recorded as scheduling only: no 7.3D operator check, 7.3D acceptance or activation follows from it. #189 stays separate, with its pending evidence unchanged.
- **Mapped:** two layers. (A) PostHog (TRACE-157): 13 custom events plus `$identify` and `$pageview`, public/intake pages only, consent-gated. (B) Operational records: liquidity, quotes, checkout, fulfillment, money, quality and admin actions all have durable tables. Lifecycle families are proposed for measurement from B, not PostHog (D-1).
- **Findings:** most A trigger rules are untested at their call sites (the custom events except `login_failed`). F-1 `request_started` re-fires after Back; F-2 early access counts repeat submissions by design; F-3 coverage counts lookups; F-4 `request_submitted` is browser-side, so the database is the count of record. B gaps: pool size (L-1), "sourced" (L-5), SLA breach (O-2), all deferred.
- **Not done:** no code, tests, migration, PostHog/Vercel/Supabase read or write, analytics traffic, email, payment, gate, suppression, retry or scheduler.
- **Next:** Codex review of AC-1; owner decisions D-1..D-6 (contract §9); then 7.4B call-site trigger tests (contract §8), which need no owner decision.
# Phase 7.3D activation preflight and checklist third revision (TRACE-155) — 2026-11-21 ET

- **Base:** `main` `ffd8bfb` (#187 merge). Main CI 44942221313 success; Production `dpl_D4Kp45pc8axKC6Mo6Gp6T4JuwCRj` READY on `ffd8bfb`, `www` resolves to it. #188 is redundant (its checklist and plan are byte-identical to `main`); not merged.
- **Preflight (read-only, checklist §1.1):** 235/235 migrations; every pinned hash and the money fingerprint match; 0 arming events, armed rows, receipts and purge runs; `pg_cron` 0 jobs; receiver and probe variables absent. T-6 blocked (no onboarding row; not excluded). H-1/H-2 not run.
- **Third revision (§6.2, Codex corrections):** purge complete only at a refreshed expired count of 0 (`skip locked`); a backlog after 10 confirmations is a same-day finding; shutdown is never backup purge coverage, and complete runs must be at most 14 days apart; step 3 adds a look-only purge-control check.
- **Pending:** the owner's step-3 operator checks (§1.2), then one [P] read of the purge-run count, expecting 0. Owner approvals on the §7 card. Nothing approved or activated.

# Phase 7.3D-2 operator purge control (TRACE-155) — 2026-11-21 ET

- **Base:** built on `main` `96c8149` (#185); updated by merge to `main` `c74b8d7` (#186 merged at `5ca707b`). Branch `claude/phase7-3d2-operator-provider-event-purge` in the 7.3D-1 worktree, draft PR #187. Record: [7.3D-2](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-2.md).
- **Built:** a "Purge expired reports" control on `/admin/email-evidence` through `ConfirmAction`. One confirmation makes one call of the existing `email_provider_events_purge` with `{ p_limit: 1000 }`; no loop, timer, retry or scheduler. It shows the deleted count and backlog, then re-reads the retention readback. A failed refresh never undoes a reported deletion.
- **Codex review:** D-1, D-2, D-4, D-5 accepted. D-3 corrected (record §6.1): "Nothing was deleted" only for the documented pre-execution refusals `42501`, `PGRST202`, `PGRST301`, `PGRST302`; every other answer, coded or not (`08007`, `PGRST000`–`003`, unknown codes, coded gateway or transport answers), is unknown. Unit and browser regressions, with a mutation check against the old rule.
- **Recovered:** `e85996a` (second checklist revision) was pushed to #186 after it merged and never reached `main`; its run 44932694362 was cancelled. Carried here as `08ac8a5` (record §6.2) for Codex review.
- **Unchanged:** every migration, the function and grants, retention intervals, receiver, ledgers, money functions, coverage commands, probe route, `vercel.json`.
- **Evidence:** record §3 and §6.1; final-head CI in the PR body.
- **Not done:** merge, deploy, production purge, secrets, registration, probes, synthetic records, email. EO-2 and every other owner activation decision stay pending. Not Phase 7 acceptance.
- **Next:** Codex reviews #187 (D-3 correction and the recovered checklist revision); merge = deploy; then the owner decides EO-2 naming this control as the PG-2 method.

# Phase 7.3D controlled activation checklist (TRACE-155) — 2026-11-21 ET

- **Base:** `main` `96c8149` (#185 merged 13:16:28 UTC; main CI 44908032730 success; Production `dpl_EL8f5rwKCkqD69kyGNXZXEUQvU3N` READY on `96c8149`, `www` resolves to it). PR #186 retargeted to `main`; diff is the checklist, this handoff and one TRACEABILITY line. Documentation only; no code. Record: [activation checklist](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-ACTIVATION-CHECKLIST.md).
- **Last hosted read (13:16:54 UTC, not repeated):** local = remote through `20261129001000`; probe readback `bd5da284…`; 0 arming events, 0 armed rows, 0 receipts; execute `authenticated` only.
- **Codex review R-1..R-5 resolved (§6):** freshness split into (a) stale rejection (S-15a + H-11), (b) dashboard replay (H-7), (c) automatic-retry re-signing (H-10 only, else **blocked**), ±300 s unchanged; both-slot rotation by approved-probe replays with a previous-slot drill (H-8c) and privileged slot counts before and after removal; T-4 observational with exact stop and unproven lists; endpoint create/disable/enable as H-3/H-3d/H-3e; exact T-5/T-6 records and cleanup (T-6 conditional on a `suspended`, excluded synthetic provider, expected blocked).
- **Provisioning gaps:** PG-1 disabled-at-creation unverified (gap G-1), open.
- **Second revision (owner instruction 2026-11-21, checklist §6.1; reviewed head was `5ca707b`, CI 44916554729 success):**
  - PG-2 assigned to the 7.3D-2 operator purge control (#187), usable only after review, merge and a READY deployment; the weekly run is repeated confirmations (EO-2 still a proposal);
  - PG-3 resolved: slot counts are privileged counts-only reads; plan §6.4 step 3 amended;
  - H-11 is an invalid-request smoke check, not proof of timestamp enforcement; fact (a) rests on S-15/S-15a;
  - T-6 blocked unless its preconditions already hold; provider eligibility is not changed;
  - H-10 needs an automatic retry more than 10 minutes after creation, after the 5-minute retry was answered 503; H-10 and H-8c each have a recovery table for every failure and stay separately authorized;
  - every Production redeployment records its reviewed source commit and intended configuration, before and after.
- **Proposals carried (not decisions):** EO-2 90/30, P-2, D = 14, weekly Monday-morning ET purge, Josh accountable; EO-3 seven types; EO-7 30-day unmatched receipts; EO-6 T-1..T-6, T-7 deferred. EO-4/5/8 unresolved. §7 is the owner decision card.
- **Not done:** no secret, registration, endpoint change, coverage-window start, probe enablement, synthetic record, replay, purge, email, merge or deploy. Nothing approved.
- **Next:** Codex review of the second revision and of the 7.3D-2 PR; owner decisions on the §7 card.

# Phase 7.3D-1 review fixes: shutdown wording before merge (TRACE-155) — 2026-11-21 ET

- **Checkpoint (read-only):** `main` `8a40fa4`; #185 head was `c99b7ae` (CI on `4afce33` passed; `c99b7ae` adds the hosted-push record). Hosted `20261129001000` applied 2026-11-21 (probe readback `bd5da284…`; 0 arming events, 0 armed records, 0 receipts). Codex accepts F-1..F-6, with no blocking code finding. That is source-review clearance, not activation or Phase 7 acceptance.
- **Corrected (documentation only):** promoting an earlier deployment is an application rollback, not a shutdown step. Disabling receipt takes two hosted actions, each separately authorized: (a) disable or delete the Resend endpoint; (b) remove **both** `RESEND_WEBHOOK_SECRET` and `RESEND_WEBHOOK_SECRET_PREVIOUS`, then create a new Production deployment. Recording a window end stops nothing. Purge duty continues while any receipt remains. Canonical text: [review fixes](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-1-REVIEW-FIXES.md) §2.5; superseded wording in §8; readiness §7 item 1 and plan §8.4 and §18.6 point to it.
- **Not done:** no new migration and no re-push; no merge without the owner's release approval; no secret, registration, coverage-window start, probe enablement or email. EO-1..EO-8 remain open.
- **Next:** green exact-head CI; owner release approval; merge (= deploy); READY readback and read-only post-deploy checks; 7.3D activation checklist and the owner decisions.

# Phase 7.3D-1 review fixes: whole-ID probe exclusion, logical expiry, coverage-window wording, Production-only probes (TRACE-155) — 2026-11-20 ET

- **Base:** `main` `8a40fa4` (#184 merged 22:07:38 UTC; main CI 44826293688 success; GitHub Production deployment for `8a40fa4` success; hosted migrations match through `20261128001000`, read back 23:04 UTC: 0 arming events, no `armed_at`, 0 receipts). Branch `claude/phase7-3d1-review-fixes` in the 7.3D-1 worktree (stack 5606x, browser 3176/56861). Record: [7.3D-1 review fixes](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-1-REVIEW-FIXES.md).
- **Built:**
  - forward migration `20261129001000` (the shipped `20261128001000` is untouched): restates only `public.email_evidence_probe_readback` (`2d02c820…` → `bd5da284…`, same keys and grants). Any unexpired linked, tagged or conflicted receipt excludes the whole provider ID; expired receipts never affect eligibility, verdicts or output;
  - the TypeScript verdict `not_probe_evidence` also refuses any non-`unlinked` receipt, and the route strips receipts; truthful operator wording;
  - probe gate: flag `true` **and** `VERCEL_ENV` exactly `production`; missing fails closed; tests mock Production and stub sends;
  - page, confirmations, history, coverage and rule 9/10 labels, and the delivery-evidence card on Owner Emails, Recruiting and price drafts: arming *records a coverage window*, never enables or disables ingestion or proves availability; the shutdown procedure stays separate; D-3 kept.
- **Evidence:** SQL 126 fails 9/56 on the unrepaired function, then 58/58; SQL 125 153/153 (one deliberate edit); SQL 122/124 unchanged; full SQL 118 / 8,551; SQL 126 mutations (6 caught behaviourally, 3 equivalent, control passes); migration-lock step 8; concurrency A-1..A-5 and P-1 (96 racing reads, none mixed); unit 79 / 1,214; lint, types, secrets and build pass; browser (isolated) 64/64 across the arming, owner-emails and ledger specs. Exact-head CI: PR body.
- **Reconciled (dated notes, originals kept):** 7.3D-1 record header, readiness §7 (§3.4's "disarming stops new receipts" corrected), plan header, §8.3, §8.4 and §18.6, TRACE-155.
- **For Codex:** F-1..F-6 (record §6); the dry run should list only `20261129001000` (record §3.1).
- **Hosted (2026-11-21, owner instruction):** dry run listed only `20261129001000`; pushed 13:04:41–13:04:45 UTC; read-only readback matches §3.1 (probe readback `bd5da284…`, other eight `8 | 8fbc18c0…`, summary `8eadddd6…`, `authenticated` only, 0 arming events, 0 receipts, money `58 | af0fae6e…`). Pushed before Codex review, on the owner's instruction. Record §3.3.
- **Not done:** merge, deploy, secrets, registration, arming, probe enablement, email. Open: Codex review, `20261128001000` push provenance, O-1..O-9, EO-1..EO-8, carried items. Not Phase 7 acceptance.
- **Next:** Codex review; merge (= deploy) once accepted.

# Phase 7.3D-1 audited arming, interval coverage and a disabled probe harness (TRACE-155) — 2026-11-20 ET

- **Base:** `main` `c5e24cf` (#180, #181, #182 merged). Branch `claude/phase7-3d1-arming-harness` in its own worktree, stack (5606x), browser ports (3176/56861) and build. #183's readiness commit carried by cherry-pick (not merged). Codex review 5997315152 (R3D-1..R3D-4) read. Record: [7.3D-1](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-1.md).
- **Built (dormant):**
  - migration `20261128001000`: append-only arming history; operator-only `email_evidence_arm`/`disarm` (session actor, serialized, duplicates refused, audit and record together); coverage from audited intervals with a 28 h horizon (Resend's documented 27 h 35 min 5 s); arming/retention readback; unlinked probe readback;
  - **one restated function**, `private.email_evidence_summary` (`e3436221…` → `8eadddd6…`): rules 1–8 unchanged, rule 9 by interval, `coverage` added;
  - `POST /api/admin/email-evidence-probe`: off unless `EMAIL_EVIDENCE_PROBES_ENABLED=true`, refused in Preview, operator per call, `{choice}` only, fixed untagged email to a Resend test address, per-day key, no retry, no ID returned or logged;
  - `/admin/email-evidence`: state, start/stop (reason; start also needs the EO-1 attestation), history, coverage meanings, retention and purge duty, probe control.
- **Evidence:** SQL 125 153/153; SQL 122/124 pass after the listed deliberate edits; full SQL 117 / 8,493; 16/16 SQL and 16/16 unit mutations caught (controls pass; one void batch recorded); arming concurrency A-1..A-5 and the extended migration-lock pass; unit 79 / 1,207; lint, types, secrets, build pass. Unchanged: receiver/verifier, 7.3B six, other 7.3C-1 nine, 7.3C-2 nine, ledgers, money `58 | af0fae6e…`. Browser: local runs were dominated by host load (≈6–33) and timed out inconsistently (record §5.3); two test defects fixed. Browser acceptance rests on exact-head CI.
- **Corrected:** readiness criterion 5 (durable state, not status) and purge duty (while anything is stored); "about 32 h" → 28 h. Plan §8.3, §8.4, §12 item 1 amended (§18.5).
- **For Codex:** D-1..D-12, especially D-2 (partial = rule 9), D-4 (UI controls) and D-5 (route handler, not Server Action).
- **Not done:** hosted push, merge, deploy, secrets, registration, arming, probe enablement, email. EO-1..EO-8 open; O-1..O-9 and carried items open. Not Phase 7 acceptance.
- **Next:** Codex implementation review; then, with owner authorization, dry run and push of `20261128001000` before merge.

# Phase 7.3C release evidence and 7.3D readiness (TRACE-155) — 2026-11-20 ET

- **Base:** `main` `d44342b` (#181 merged 15:44:35 UTC, head `2eaacc0`; Codex review 5995373396 read). Branch `claude/phase7-3d-readiness-release-evidence`. Documentation only. Record: [7.3D readiness](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3D-READINESS.md).
- **Verified (read-only, by Claude):**
  - exact-head CI 44671950207 succeeded; main CI 44766326691 succeeded (16:23 UTC);
  - production READY: #180 `dpl_4pSMR5…` and #181 `dpl_3cQ15y…`, each matching its merge SHA in Vercel's commit field; `www` on `d44342b`;
  - hosted migrations match local through `20261127001000`.
- **Recorded:** `20261127001000` was pushed about 54 minutes before the first green CI and before review. No preflight reconstructed.
- **Corrections added (originals kept):** the 7.3C-2 and 7.3C-1 records, the plan header and TRACE-155.
- **Checklist:**
  - a bare 2xx is not proof: an expected, trusted, read-back receipt after a defined cutoff is;
  - an old-signature rejection is not proof of re-signing, and freshness stays fixed;
  - expiry is logical, and purge continues after rollback;
  - arming and disarming are audited, with coverage labels;
  - fixtures are verified per event;
  - EO-1..EO-8 stay proposals.
- **Open:** operator-session counts (O-1..O-3), the 7.3B 503 probe and push provenance, post-deploy hash readback, EO-1..EO-8 and carried checks.
- **Next:** 7.3D-1, restricted arm/disarm audit and a controlled test harness, local and synthetic. Codex first decides R3D-1..R3D-4.
- **Not done:** merge, deploy, secrets, registration, arming, email or hosted writes. Not Phase 7 acceptance.

# Phase 7.3C-2 application and price-draft tags and evidence readbacks (TRACE-155) — 2026-11-19 ET

- **Base:** `main` `9e7fd39` (#180 merged; PR and main CI green; Codex review 5985392153 read). Branch `claude/phase7-3c2-application-price-draft-tags` in its own worktree, draft PR. Record: [7.3C-2](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3C-2.md).
- **Built (dormant):**
  - application sends tagged with `application_id` and the claimed attempt; price-draft notices with the claimed `notice_id`. No lookup; invalid inputs send untagged, byte for byte;
  - migration `20261127001000` (hosted head `20261126001000`; no branch, worktree or PR claims a later version), functions only: application and price-draft evidence and counts on 7.3C-1's trust, expiry and summary functions; ledger and global counts kept apart;
  - Recruiting and price-draft panel readbacks through a component shared with Owner Emails.
- **Evidence:**
  - SQL 124 244/244 (12 mutations: 11 caught, 1 equivalent); full SQL 116 files / 8,340;
  - unit 75 / 1,150 (8 mutations: 7 caught, 1 equivalent);
  - concurrency: new S-37 races on both ledgers (one through a concurrent revision change) and every existing case PASS in CI order at low load; S-58's forced order failed twice at load ≈10–18 and passed when quiet;
  - migration lock PASS; browser 131/131 on the final code (an earlier run under load ≈18 failed 11; the restart lost its detail);
  - unchanged: ledger, 7.2C-1, 7.3B and 7.3C-1 hashes, money fingerprint `58 | af0fae6e…`;
  - lint, types, secrets, audit and build pass.
- **For Codex:** D-1..D-11, especially **D-3**: the price-draft key is per draft, so a re-sent revision within 24 h reuses attempt 1's key. Tagged bodies differ, so that send now returns 409 → `unknown`. Before, Resend replayed the first response and the notice was falsely recorded `sent`. Key unchanged as instructed; decision needed.
- **D-3 repaired (2026-11-19, separate commit, owner instruction):**
  - the price-draft key is `package-draft-email:v2:<notice_id>:<attempt>`, from the claim, never the draft ID;
  - an invalid claim sends nothing and is recorded `failed` (or left `sending` → `unknown` if the record is refused too);
  - the application and owner-email keys, the database and historical notices are unchanged;
  - unit 75 / 1,164, 8/8 mutations caught; lint, types, secrets and build pass;
  - plan §13.3 amended (§18.4); record §3.5 and §4 D-3. Codex review of that commit is pending.
- **Hosted (2026-11-19, owner instruction):** dry run listed only `20261127001000`; pushed 03:47:58–03:48:02 UTC; read-only readback matches the branch (nine functions, grants, unchanged hashes, fingerprint `58 | af0fae6e…`, 0 receipts). Record §5.1.
- **Not done:** merge, deploy, secrets, webhook, arming, email. 7.3C-1 deployment checks, 7.3B operational items, EO-1..EO-8, CFG-011 and every carried check remain open.
- **Next:** Codex implementation review and green exact-head CI; then merge = deploy, followed by the operator-session counts readbacks.

# Phase 7.3C-1 Owner Emails correlation tags and evidence readback (TRACE-155) — 2026-11-19 ET

- **Base:** `main` `1327a58` (the named start `ba7db9c` was verified, then fast-forwarded over the #175–#177 profile merges). Branch `claude/phase7-3c1-correlation-readback` in its own worktree, draft PR. Record: [7.3C-1](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3C-1.md).
- **Built (dormant):**
  - migration `20261125002000`, functions only: the service-role correlation lookup; one stable trust/expiry predicate implementing all three §7.3 checks; the rules 1–10 summary; operator readback and count functions;
  - opt-in sender tags, after a claim, with a 1.5 s bounded lookup and an untagged fallback;
  - the Owner Emails summary, history, conflict signal and additive counts.
- **Evidence:**
  - SQL 122 169/169 (9 mutations caught); full SQL 113 files / 7,982;
  - unit 72 / 1,105 (4 mutations caught);
  - concurrency: S-37 race and locked-replay PASS, plus the existing scripts;
  - unchanged: legacy `12 | 016c0e68…` and money fingerprint `58 | af0fae6e…`.
  Browser: see the record §3.4.
- **For Codex:** D-1..D-10, especially D-4 (literal item 2 excludes an earlier attempt's report once a later attempt records another ID) and D-5 (current-conflict wording).
- **Hosted (2026-11-19, owner instruction):** `20261125001000` was already taken on hosted by the TRACE-156 photo-services migration (on #179's branch), so this migration was renumbered to `20261125002000`. Dry run, push and read-only readback match (record §5.1). #179's next push needs this file in its local folder.
- **After #179 merged (2026-11-19):** rebased (TRACEABILITY rows only). Found that #179's `20261126001000` had deployed without reaching production; pushed it on the owner's authorization and read it back. Deleted only the stale PR 180 Supabase preview branch (record §5.1a).
- **Not done:** merge, deploy, secrets, webhook, arming, email. 7.3C-2, the 7.3B push-provenance, preflight and 503-probe items, EO-1..EO-8 and every carried check remain open.
- **Next:** Codex implementation review and green exact-head CI (`request.spec.ts:837` failed on the first run); then merge = deploy.
- **Correction (2026-11-19 ET, later):** #180 merged as `main` `9e7fd39` (PR CI 44628358534, main CI 44638058722 green). Codex reviewed it retrospectively (5985392153): no blocking finding, D-4 whole-row check kept. Still open: exact-commit READY readback and the operator-session counts readback after deploy.

# Phase 7.3C-1 Owner Emails evidence handoff (TRACE-155) — 2026-11-16 ET

- **Base:** `main` `e25e7f8` (#169 merged 16:38 UTC). Branch `claude/phase7-3c1-evidence-readback-handoff`, draft PR. Documentation only. Record: [7.3C-1 handoff](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3C-1-HANDOFF.md).
- **Verified:** exact-head CI 43888756983 and main CI 43909709363 succeeded; Production deployment for `e25e7f8` is Ready (`dpl_AiiAmRxc…`); hosted migration head `20261124001000` matches local.
- **Open on 7.3B:** no Codex implementation review is recorded (a dependency before 7.3C-1 code); push provenance and timing and the preflight record are missing; the 503 probe was not run. A dated status was added to the 7.3B record.
- **Proposed slice:**
  - opt-in tags on owner-email sends, with the ref from a new read-only lookup and an untagged fallback;
  - stable, read-only SQL summary, count and history functions;
  - an Owner Emails readback.
  Conflicts: stored ones are permanent; a derived `id_conflict` uses current-snapshot exclusion and can count again after the conflicting row is deleted (S-57 amended for Codex). Application and price-draft tags follow in 7.3C-2; arming comes after both.
- **For Codex:** C3C-1..C3C-6.
- **Not done:** no code, migration, hosted action, secret, registration or email. EO-1..EO-8 and every carried item remain open.
- **Next:** Codex reviews #169 and this handoff; then Claude implements 7.3C-1 from the then-current `main`.

# Phase 7.3B dormant Resend receipt implementation (TRACE-155) — 2026-11-16 ET

- **Base:** `main` `bc51c3d` (#168 merged 14:14 UTC; tree identical to the cleared plan head `5e8b813`, whose CI 43872763779/43872434089 passed). Main merge CI 43883598183 was running at branch time. Branch `claude/phase7-3b-dormant-email-receiver`, draft PR. Record: [7.3B](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-7-3B.md).
- **Built (dormant):** migration `20261124001000` adds receipts with coherence checks and an immutability guard, receive (service role) and operator purge functions, an empty arming record, and ledger `provider_message_id` indexes last. It runs under a 2 s lock timeout and a 5 s index statement timeout. `POST /api/webhooks/resend` answers 503 without `RESEND_WEBHOOK_SECRET`. `svix@2.9.1` is pinned exact. Logger additions are v2 only.
- **Evidence:** SQL 121 196/196 (11 mutations); full SQL 112/7,809; unit 973 (83 new, 8 mutations). Concurrency S-21/S-22/S-58/S-61 PASS. Under ledger contention the migration aborts cleanly with 55P03 after about 2.2 s; uncontended it takes 224 ms. Fingerprint `58 | af0fae6e…` and ledger/7.2C/renewal hashes unchanged. Lint, types, secrets, audit and build pass.
- **For Codex:** decisions D-1–D-15, and the §4 clarification: stored conflicts are permanent through the guard trigger, but a derived read-time `id_conflict` is not durable, so 7.3C must choose quarantine or accurately worded current-snapshot exclusion. Deviations from S-2/S-2a wording: D-9 and D-10.
- **Not done:** hosted push (preflight script ready, not run), merge/deploy, secrets, registration, email, suppression, retries, Cron, booking or payments. EO-1..EO-8 and every carried item remain open.
- **Next:** Codex implementation review at the exact head. Then, with separate owner authorization, the preflight, dry run and push before merge (record §7).

# Phase 7.3A plan second revision after Codex re-review #5891897514 (TRACE-155) — 2026-11-16 ET

- **Base:** PR #168 head `5d577f0` (the reviewed commit); `origin/main` still `8a9603b`, so no rebase. Documentation only.
- **C1:** decoding is `fatal: true, ignoreBOM: true`, with a re-encode check that the string equals the received bytes; no BOM, whitespace or newline normalization. Parse only after authentication; a BOM-prefixed authenticated body takes the verified-malformed path (plan §6.2; S-8a–S-8f).
- **C2:** the tag candidate and the provider-ID candidate across all three ledgers are resolved independently. Disagreement, ambiguity or any present invalid tag is a conflict: never linked, never trusted, no ID fallback. A read-time recheck can only remove trust. `identity_class`, coherence checks and ledger ID indexes are in §8.1 (§7; S-52–S-58, S-62).
- **C3:** batch 100 bounds each call, not each row; with no traffic and no purge there is no physical bound. Expiry is immutable and logical exclusion immediate. **EO-2 must choose P-1 (unbounded lag) or P-2 (deadline D) and an accountable purge mechanism** before arming; no automation is authorized (§11.4; S-59–S-61).
- **§15.3:** Codex's answers are recorded with their conditions applied (opaque `svix-id`, header boundary fixtures, "also reported" wording, rotation-branch restriction). Resolution table in §18.2.
- **Not done:** no code, hosted change, email, webhook or automation. The #167 retrospective review and hosted/deployment/rollout evidence remain open. EO-1..EO-8 unapproved.
- **Next:** final Codex plan clearance at the new head; then the owner answers EO-2/3/7.

# Phase 7.3A plan revision after Codex review #5891386779 (TRACE-155) — 2026-11-13 ET

- **Base:** rebased onto `main` `8a9603b` (#167 merged 12:54 UTC; #167 exact-head CI 43424109360 and main merge CI 43429080720 success). Draft PR #168, documentation only. Earlier `24dd455` baseline kept in plan §1.1.
- **Evidence kept separate (plan §1.2):**
  - No GitHub review is recorded on #167.
  - The hosted push of `20261123001000` is #167's own record, not re-verified.
  - The GitHub `Production` deployment status `success` is metadata, not a Vercel READY readback.
  - The post-deploy renewal-window reconciliation is not recorded.
  - The 7.2C-2 record's status line is stale and was not edited here.
- **R1–R5 resolved** (plan §18):
  - R1: bounded byte-stream read with cancellation and bounded headers.
  - R2: durable cascading FK linkage, finite expiry, logical expiry, purge-on-receipt and operator purge. No arming before EO-2 is decided and enforcement is tested.
  - R3: fact sets with deterministic rules; complaint and inconclusive bounces never count as "not delivered".
  - R4: conflicted receipts excluded; durable flag before 2xx.
  - R5: inspected `svix@2.9.1` source. `verify` returns `undefined` with `jsonParse: false`; authentication failures throw `WebhookVerificationError` → 400; other exceptions → 500; no handwritten fallback.
- **Codex directions EC-1..EC-10** recorded (§15.2). EO-1..EO-8 remain unapproved proposals.
- **Conflicts:** handoff and TRACEABILITY both kept (`main`'s 7.2C entries and TRACE-154 row unchanged).
- **Not done:** no code, dependency, hosted action, registration or email; no tests (documentation only). 7.3B not cleared.
- **Next:** Codex re-review (open points §15.3); the owner answers EO-2/3/7 when convenient.

# Phase 7.3A email delivery evidence plan (TRACE-155) — 2026-11-13 ET

- **Base:** `main` `24dd455` (#166); main CI 43343682357 success. Branch `claude/phase7-3a-email-evidence-plan` (separate worktree), draft documentation-only PR. Record: [PHASE-7-EMAIL-DELIVERY-EVIDENCE-PLAN](../../governance/PHASE-7-EMAIL-DELIVERY-EVIDENCE-PLAN.md).
- **#167 (not touched):** head is `7dbdf5a`, one commit past `f5305c2`. It records the owner-authorized hosted push of `20261123001000`, which was not re-verified here. CI on `f5305c2` passed; CI on `7dbdf5a` was in progress. Unmerged; renewal email is still untracked in deployed code.
- **Finding:** `sent` = Resend accepted the API request. There is no Resend webhook, and no delivery, bounce, complaint or suppression evidence. Provider IDs are stored only on `sent`. Auth SMTP mail has no local record.
- **Recommended:** a separate minimal provider-evidence store, matched at read time by email ID, then by send-time tags (never by recipient), ranked by precedence. Ledgers, claims, attestations and `sent` are unchanged.
- **First slice proposed:** 7.3B, a dormant signed `POST /api/webhooks/resend` with duplicate-safe receipts. No tags, UI, suppression or hosted change.
- **Decisions:** owner EO-1..EO-8; EO-2 retention, EO-3 events and EO-7 Auth-mail receipts are needed before arming. Codex EC-1..EC-10.
- **Not done:** no code, migration, CI, hosted query, provider or DNS action, or email. No test run (documentation only).
- **Carried:** CFG-011, A2, retrospective 7.2B review, real-email verification, final booking-readiness checks, intermittent a11y failure, gates off.
- **Next:** Codex reviews the plan; the owner answers EO-2/3/7 when convenient; Claude implements 7.3B from the then-current `main`.

# Phase 7.2C-2 renewal owner-email ledger implementation (TRACE-154) — 2026-11-12 ET

- **Base:** `main` `24dd455` (#166). Main merge CI 43343682357 **succeeded** (backend, lifecycle, application) before any application or database edit. Branch `codex/phase7-2c2-renewal-handoff`, draft PR #167.
- **Built:** migration `20261123001000` (one provider-only `AFTER INSERT` trigger on `vendor_renewal_documents`; the CLI stamp `20261113014623` sorted before the hosted head and was renamed); renewal route delivers through the ledger in guarded `after()`; resend route takes the two kinds; `/admin/owner-emails` gains All / Contact form / Renewal documents filters, per-kind counts and Compliance Expiry links; v2 logger names. Record: [7.2C-2](../../governance/PHASE-7-OWNER-EMAIL-LEDGER-7-2C-2.md).
- **Evidence:** SQL 120 302/302 (4 mutations); full SQL 111/7,613; unit 66/890 (6 mutations); owner-emails browser 24/24; renewal/ledger concurrency PASS; fingerprint `58 | af0fae6e…`, renewal submit `8c894236…`, 7.2C-1 functions `12 | 016c0e68…` unchanged; lint, types, secrets, build (`MERCURIUS_BUILD_WORKERS=2` on this host).
- **For Codex:** queue label "License" vs email "License or business tax receipt" (record §3.2) and the other decisions in §3.
- **CI:** exact-head 43419555745 PASS on `f5305c2` (unit 890, browser 711).
- **Hosted (2026-11-13, owner-instructed):** dry run showed only `20261123001000`, then pushed. The readback matches local (trigger `O`, provider-only; function ACL owner-only; renewal-submit and 7.2C-1 hashes unchanged); fingerprint `58 | af0fae6e…`; ledger 0 rows / 0 events. **The push-to-deploy window is open:** provider renewals saved before the deploy become `missed` rows that need attested per-row handling.
- **Not done:** Codex review, merge/deploy, post-deploy window count, real email.
- **Local gotcha:** rerun `node scripts/prepare-phase5-local.mjs` after editing SQL tests too, not only migrations; the isolated stack tests its own copy.

# Phase 7.2C-1 release / 7.2C-2 handoff (TRACE-154) — 2026-11-12 ET

- **Verified main:** `24dd455acd520a21da14b0305a92383fbedfcccf`, #166 merged. Reviewed head `02f17c6`; PR CI 43333421014 passed all jobs (861 unit / 704 browser). Merge and PR head have the same Git tree.
- **Production:** `dpl_7jx9gTgj2tEz1MkqnhMNLxU6pD81` READY at the main merge, 8:17:38 PM ET. Hosted migration head `20261122001000`, contact trigger enabled, no renewal-email trigger. Fresh post-deploy ledger/events: **0 / 0**; no per-row recovery needed or performed.
- **Main CI:** 43343682357 still running at this checkpoint; verify the current result before application/database work. Public HTTP smoke-check command did not run because automatic approval review hit the tool-usage quota. Real-email/inbox verification remains separate.
- **Next:** Claude implements [7.2C-2](../../governance/PHASE-7-OWNER-EMAIL-LEDGER-7-2C-2.md) on this draft PR's branch: renewal trigger, route/builder, resend kind, queue filters/links and tests. The current diff is documentation only. No renewal hosted push, release or email authorized.
- **Evidence:** [Codex checkpoint](../../governance/PHASE-7-OWNER-EMAIL-LEDGER-CODEX-REVIEW.md); [7.2C-1 record](../../governance/PHASE-7-OWNER-EMAIL-LEDGER-7-2C-1.md) §6.2.
- **Carried:** A2, CFG-011, retrospective 7.2B review, final schema/grants/fingerprint/completion-integrity checks, older intermittent accessibility failure and all transaction/automation gates. No Phase 7 acceptance.

# Phase 7.2C-1 owner-email ledger implementation (TRACE-154) — 2026-11-12

- **Base:** branched from the Codex-cleared plan head `fedaf5f`. #165 merged during implementation (`main` `9b487bf`, docs only), and the branch was rebased onto it. Branch `claude/phase7-2c1-owner-email-ledger`, draft PR against `main`.
- **Codex clarifications recorded** (plan §0.2): claim errors are not all rollbacks (a lost response may follow a commit; nothing sent, nothing reset); resend and acknowledge use different attestations (acknowledge works when the email was found).
- **Built:** additive migration `20261122001000` (ledger, events, contact trigger, guarded functions); contact route delivers through the ledger in `after()`; `/api/admin/owner-emails` resend; `/admin/owner-emails` under Trust & Support; `oplog.v2` with v1 unchanged. Record: [PHASE-7-OWNER-EMAIL-LEDGER-7-2C-1](../../governance/PHASE-7-OWNER-EMAIL-LEDGER-7-2C-1.md).
- **Evidence:** SQL 120 207/207 with 6 mutations; full SQL 111/7,518 on clean replay; unit 861 with 5 mutations; browser 15/15 with a mutation; owner-email and application concurrency PASS; fingerprint `58 | af0fae6e…` before and after; lint, types, secrets, build. The full local browser suite stalled at 48/702 on this host (34 failures, all in untouched specs; not diagnosed); exact-head CI decides.
- **Local gotchas:** run `node scripts/prepare-phase5-local.mjs` before `phase5-db.sh reset` to pick up new migrations; exclude `.phase5-local/**` from local vitest and eslint.
- **Hosted:** on the owner's instruction (2026-11-12), migration `20261122001000` was pushed after a dry run showed only it. The read-only readback matches local; fingerprint `58 | af0fae6e…`. **The push-to-deploy window is open:** contacts saved before the deploy become `missed` rows that need attested per-row handling.
- **Not done:** Codex review, merge, deploy, real email, 7.2C-2. Main CI 43214230785's intermittent a11y failure stays separate.
- **Next:** Codex review of the 7.2C-1 PR.

# Phase 7.2C plan revision after Codex review (TRACE-154) — 2026-11-12

- **Base:** `main` `3eb8ff4` (unchanged). The revision is on the same branch and PR (#165, draft), after `89edfae`. Documentation only.
- **Owner:** O-1 **approved** by Josh 2026-11-12 → [DEC-2026-066](../../governance/DECISION-LOG.md). Admins may open a tracked contact submission on demand, with server-side authorization. No content in queue summaries, logs, analytics or URLs. Not a push, email or release authorization.
- **Codex (technical):** C-1..C-8 settled, including `oplog.v2` with `v1` preserved and bounded "Load older" pages with exact attention counts. Plan §0.1 and §9.2.
- **Findings resolved:**
  - R-1: fixed "Contact submission" label plus a reference.
  - R-2: missing name versus claim failure; the failure path is recorded as changed.
  - R-3: restricted administrative data; events cascade with their source; no new retention.
  - R-4: an old-application test; `missed` never claimed automatically; inbox attestation required for resend and acknowledge.
- **Main CI:** run 43214230785 **failed**. The failing test is `request.spec.ts:837` (axe contrast on the confirmation checkout button). It is intermittent: the same test failed on `main` in run 42874195409 with identical colours. Recommended as a separate CI-stability change (plan §1.1). Not repaired here.
- **Next:** Codex final plan review (open choices in plan §9.3). Then 7.2C-1 from the then-current `main`. Each hosted push needs the owner's authorization.

# Phase 7.2C owner-email ledger plan (TRACE-154) — 2026-11-12

- **Base:** `main` `3eb8ff4` (#164, 7.2B merged 2026-11-12). #164 PR-head CI passed; main merge CI run 43214230785 was in progress at this checkpoint. **No Codex review of 7.2B is recorded**; merge is not review acceptance, and Codex owns the retrospective review. The 7.2B record and its TRACE-153 row now carry a dated factual status.
- **Branch:** `claude/phase7-2c-owner-email-ledger-plan`. Draft planning PR for Codex. Record: [PHASE-7-OWNER-EMAIL-LEDGER-PLAN](../../governance/PHASE-7-OWNER-EMAIL-LEDGER-PLAN.md). Documentation only.
- **Recommended:** a small shared `private.owner_email_notifications` ledger, created by `AFTER INSERT` triggers in the business record's transaction, with the TRACE-104 claim/record/resend/acknowledge rules. The application ledger is unchanged, and no fingerprinted function is restated. Historical records stay untracked and are not sendable.
- **Slices:** 7.2C-1 (ledger, contact path, `/admin/owner-emails`) first; 7.2C-2 (renewal trigger and route).
- **Finding:** contact submissions have no admin readback (R0 D10 said otherwise).
- **Decisions:** owner O-1 (may operators open a contact submission's stored content?). Codex C-1..C-8.
- **Not done:** no code, migration, CI, hosted query or email. No test run (no code changed).
- **Next:** Codex plan review and O-1. Then implement 7.2C-1 from the then-current `main`. The hosted push needs the owner's authorization.

# Phase 7.2B vendor notification readback (TRACE-153) — 2026-11-11

- **Base:** `main` `f205b59` (#163). Main CI 43067601866 succeeded (backend, lifecycle, application).
- **Branch:** `claude/phase7-2b-vendor-notification-readback`. Draft PR for Codex. Record: [PHASE-7-VENDOR-NOTIFICATION-READBACK](../../governance/PHASE-7-VENDOR-NOTIFICATION-READBACK.md).
- **Owner decision:** [DEC-2026-065](../../governance/DECISION-LOG.md): all historical vendor notices; standard wording with links, no raw reasons. Codex confirmed B1, R1 (b), R2 (b) and R3 (b).
- **Built:**
  - `/vendor/notifications` and its nav item;
  - a vendor-only hook (keyset "Load older", exact unread count, guarded mark read and "Mark visible as read", no optimistic writes);
  - controlled vendor wording;
  - the role-aware destination helper (homeowner results unchanged).
  No migration, producer, grant, email or gate change.
- **Evidence:**
  - unit 807/807;
  - SQL 119, 86/86, with mutations;
  - offer-terms concurrency PASS with notice counts;
  - a real local PostgREST keyset check;
  - browser `vendor-notifications.spec.ts` 11/11, with mutations;
  - full SQL suite on a clean replay: 110 files / 7,311 PASS.
  The full local browser suite had 658 passed and 29 failed, all in untouched specs under load (not diagnosed; CI decides).
- **Not done:** Codex review, merge, deploy. No hosted query (the type-and-month aggregate was not run). A2 human checks are carried. Homeowner hover contrast (4.35:1) is recorded for G2-04 and not changed.
- **Next:** Codex review of 7.2B; then 7.2C (G1-02 owner-email ledger) from the then-current `main`.

# Phase 7.1 application-notification tracing (TRACE-151) — 2026-11-10

- **Base:** `main` `88d4e09` (#160). Main CI 42880366052 was green. Later reconciled with `main` `9067f96` after #161 (Phase 6 acceptance) merged; the acceptance entry below is preserved unchanged.
- **Review follow-up (Codex):** the troubleshooting guidance now treats missing logs as inconclusive, with the ledger as the authority (record §7, §11). Pre-fix head CI 42937904890 succeeded; the final-head CI result is on PR #162.
- **Branch:** `claude/phase7-1-application-notification-tracing`. Record: [PHASE-7-APPLICATION-NOTIFICATION-TRACING](../../governance/PHASE-7-APPLICATION-NOTIFICATION-TRACING.md).
- **Built:**
  - A server-only allowlisted JSON logger (`src/lib/observability/operationalLog.ts`).
  - A server correlation ID per request in the submission and resend routes, carried into `after()` and the delivery helper.
  - Raw and ad hoc logging replaced in those three paths.
  - A new real-database concurrency script, added as a CI step.
  - No SQL, UI, permission, shared-sender or email-content change.
- **Evidence:**
  - Unit 709/709 (45 new) and mutation checks.
  - Types, lint, secrets, build.
  - Clean replay of 226 migrations, 109 files / 7,225 PASS.
  - Notification concurrency PASS 3/3.
  - Local fingerprint `58 | af0fae6e…` unchanged.
- **Not done:**
  - Codex re-review and merge.
  - Preview log readback.
  - CFG-011 90-day log retention is not met (no drain; host retention unverified). It stays open, assigned to 7.6.
  - No merge, deploy, hosted push or real email.
- **Carried, unchanged:** A2 human verification and the final schema, fingerprint and completion-integrity checks stay in the booking-readiness register.
- **Local note:** `npm run test:unit` also collects the gitignored stray `.phase5-local/wt/tests`, whose 48 files fail to import. Run with `--exclude '.phase5-local/**'`.
# Phase 6 accepted; Phase 7 authorized — 2026-11-10

- **Owner acceptance:** Josh explicitly accepted Phase 6 and authorized Phase 7 in the closing conversation. Record: [PHASE-6-ACCEPTANCE](../../governance/PHASE-6-ACCEPTANCE.md). This closes the implementation phase with documented verification exceptions; it does not claim A2 was performed.
- **Main:** `88d4e09` (#160 merged). Exact-head PR CI `42875556384` passed; merge CI `42880366052` still running when recorded. Verify its outcome and deployment at Phase 7 entry. No production action performed by this acceptance turn.
- **Reviews:** A1 rows 1–34 recorded; #157 cleared; #160 source review clears CS5-F01 at `df9aefb`. Review record and owner acceptance are carried by documentation PR #161; do not require the owner to repeat the acceptance.
- **Carry forward honestly:** A2 screen reader/devices/keyboard/zoom/reflow/visual checks remain unperformed/unrecorded; confirm final candidate, completion-integrity evidence, deployment/schema alignment and fingerprint before booking activation. No blank check is marked passed.
- **No inferred owner answers:** W-6/O-3, O-9 and unnamed deferral gates stay open. Deferred tax/finance/payment-kernel/dark-mode items retain their existing gates. `offer_terms` and promotions stay off absent separate authorization.
- **Next chat:** inspect current main and the acceptance exceptions; reconcile the existing Phase 7 characterization and approved scope, then start its first bounded slice. Phase 7 engineering is authorized; booking/private-beta activation is not.

# CS5-F01 forward fix and CS-5 integration to main — 2026-11-10

- **Base:** `main` `82b566d` (#157). #158 merged into the old #157 branch (`edd7de4`), **not** `main`. Codex review of #157/#158 is on PR #159: #157 cleared; #158 has CS5-F01.
- **Branch:** `claude/phase6-cs5-f01-integration` from `main`. It carries #158's range `99243ee..f5df38d`, byte-identical to its diff against `main`, plus migration `20261121001000`. The fix: an unpaid start exception requires no hold, valid terms and a valid reviewed price, checked independently of the processing/unknown label at the command and at the start, for one-time jobs and visits. Record: [plan §5.2](../../governance/PHASE-6-BOUND-TERMS-PLAN.md), TRACE-145.
- **Evidence:**
  - Clean replay 226 migrations / 109 files / 7,225 PASS. The new SQL 098 cases fail 89 on the old definitions.
  - C14–C18 pass 3/3; C14 fails 2/2 on the old definitions. All 37 concurrency scripts pass.
  - `phase4-completion-integrity` fixture repaired, 62/62.
  - Unit 664/664, types, lint, secrets. Fingerprint unchanged `58 | af0fae6e…`.
- **Hosted, read-only:** 225/225 through `20261120001000`; `20261121001000` pending; 0 exception rows, 0 scheduled jobs, 0 open checkouts.
- **Hosted (owner instruction, 2026-11-10):** `20261121001000` pushed after a dry run. Readback: head `20261121001000` (226/226); restated hashes equal local; fingerprint `58 | af0fae6e…`; gates off; 0 exception rows.
- **Not done:** Codex review of the combined range (#160), then the merge. `offer_terms` activation is separate. Phase 6 is not accepted.

# CS-5 one-time extension — 2026-11-09

- **Branch:** `claude/phase6-cs5-one-time-start-gate`, stacked on `claude/phase6-a1-f01-admin-lock-order` (#157). Migration `20261120001000`: one-time jobs start only when paid on every start path; the operator exception extends to one-time jobs; admin request view "Start without payment". Record: [plan §5.1](../../governance/PHASE-6-BOUND-TERMS-PLAN.md), TRACE-145.
- **Evidence:**
  - Clean replay 225 migrations / 109 files / 7,070 PASS.
  - C9 and C10 (both orders), plus 37 runnable CI concurrency scripts PASS.
  - Unit 664/664, types, lint.
  - Fingerprint unchanged `58 | af0fae6e…`.
- **Hosted, read-only 2026-11-09:** fingerprint `58 | af0fae6e0c5b604e9073e10bc060957e`, which equals the finance-reviewed value. `offer_terms` and `promotions_checkout` are off. Migration history ends at `20261118001000`.
- **Hosted (owner instruction, 2026-11-09):** both migrations pushed and read back (see A1-F01 entry). The one-time start gate is live before merge.
- **Not done:** Codex review of #157 and this PR; merges. Decisions for Codex: plan §5.1 (quote jobs can't start; rework restarts gated).
- **Pre-existing, not CI:** `scripts/phase4-completion-integrity.mjs` fails on the TRACE-128 accepted-assignment guard (its fixture predates it).

# A1-F01 admin lock order — 2026-11-09

- **Base:** `main` `9493017` (#156). Hosted ends at `20261118001000` (read-only `migration list`, 2026-11-09). No open PRs at start.
- **Branch:** `claude/phase6-a1-f01-admin-lock-order`. Migration `20261119001000` restates only `admin_transition_job_status_expected`: request advisory lock before the row lock. Nothing else changed.
- **Evidence:** A9 in `scripts/admin-operations-concurrency.mjs` deadlocks 3/3 on the old definition and passes 5/5 after; SQL 118 6/6; clean replay 224 migrations / 109 files / 7,030 PASS; admin, fulfillment, exceptions, exception-resolution, support, recurring-payment, offer-terms and bound-terms concurrency PASS; fingerprint unchanged `58 | af0fae6e…`. Record: [A1 review §2](../../governance/PHASE-6-CODEX-A1-REVIEW.md), TRACE-136.
- **Hosted (owner instruction, 2026-11-09):** `20261119001000` and `20261120001000` pushed after a dry run; readback head `20261120001000`, fingerprint `58 | af0fae6e…`, gates off, restated definitions match local.
- **Not done:** Codex review, merge. A9's job is an unpaid one-time job; the CS-5 one-time extension must make that fixture paid.
- **Next:** one-time CS-5 extension (plan §5) as a separate PR.

# Codex A1 review checkpoint — 2026-11-09

- Combined source review of manifest **rows 1–34** recorded in [PHASE-6-CODEX-A1-REVIEW](../../governance/PHASE-6-CODEX-A1-REVIEW.md); exact historical ranges included. CS-4 #149 and CS-3 #153 reviews explicitly covered. This is retrospective, not backdated pre-release approval.
- #155 forward-fix code reviewed at `e404411`; source clearance recorded. CI run `42666460377` green: SQL clean replay 108 files / 7,024; browser 676. Independent checkout: lint/types/secrets/build and 662 unit tests pass. SQL/concurrency evidence is inspected CI, not a local rerun.
- **New A1-F01, TRACE-136:** admin status command takes request row before lifecycle advisory lock; start/cancel take advisory before row. Bounded additive repair and deterministic regression specified in the review. Approach cleared; implementation still needs review.
- **Next for Claude:** A1-F01 bounded fix, then one-time CS-5 extension under plan §5; separate reviewable slices. Current #155 release/gate activation still require the owner's separate authorizations. Josh's conditional finance approval is already recorded at `ff9c976`; do not ask for a duplicate review unless the reviewed money definitions/fingerprint change.
- No hosted action, merge, activation or production operation performed by this review. A2/final candidate and Josh's Phase 6 acceptance remain outstanding. Phase 7 not authorized.

# Agent handoff — 2026-11-09

## Forward fix for Codex's #154 review (TRACE-150), 2026-11-09

- **Checkpoint (verified):**
  - `main` `762d6a4` (#154; CS-3 reached `main` through #153, `6d56b22`). Both are deployed to production. Push CI is green on both.
  - Hosted ends at `20261117001000` (read-only); 0 terms rows; 0 open fixed one-time requests.
  - Gate `offer_terms` is off per the 2026-11-09 readback; not re-read.
- **Branch:** `claude/phase6-154-review-forward-fix` from `762d6a4`. Migration `20261118001000` (additive; 1116/1117 are not edited).
- **What it fixes:**
  1. A homeowner's decline survives a failed re-match. The failure is recorded and listed as `rematch_failed`; operations retries it.
  2. No current-catalog price for any unbound fixed one-time request.
  3. Required work (P-3) must be established from the records.
- **Records:** [plan §11](../../governance/PHASE-6-BOUND-TERMS-PLAN.md). The [finance sheet](../../governance/PHASE-6-SOLE-OWNER-FINANCE-SHEET.md) now has corrected deployment state and the review attached (commit and coverage). Manifest row 33 notes the review and row 34 adds the fix; A1 isn't complete.
- **Evidence:**
  - Clean replay of 223 migrations: 108 files / 7,024 PASS. SQL 117 53/53.
  - C14–C22 PASS. C22 is deterministic and fails on O-10's definition, as do 17 assertions of SQL 117.
  - Fingerprint `57 | ce502fe7…` → `58 | af0fae6e…` (six definitions changed plus one added).
- **Not done:** hosted push, merge, gate activation (none authorized). Codex review of the fix. Josh's finance review.
- **Next:**
  1. Codex reviews the fix PR.
  2. Josh's finance review.
  3. Owner-authorized push of `20261118001000`, then the merge.
- Also proposed for Codex: the same rollback-on-failed-re-match in `vendor_decline_job`, `release_job_match` and `expire_stale_matches` (plan §11.2), as a separate slice. Phase 6 is not accepted.

# Agent handoff — 2026-11-08

## O-10 implemented with CS-3 for one release (TRACE-150, DEC-2026-063/064), 2026-11-08

- **Decisions:**
  - DEC-2026-063 approved with O-11 and P-3; the source is the owner's 2026-11-08 instruction.
  - DEC-2026-064: Josh performs the sole-owner finance review for CS-4, CS-3 and O-10. It is **not** two-person and **not** performed. Runtime dual authorization, tax and the promotions gate are unchanged.
- **Built:** migration `20261117001000`, client states, `scripts/offer-terms-concurrency.mjs` (CI). Record: [plan §10](../../governance/PHASE-6-BOUND-TERMS-PLAN.md).
- **Evidence:**
  - Clean replay of 222 migrations: 107 files / 6,968 PASS; SQL 116 100/100.
  - Concurrency C14–C21 PASS ×7.
  - Fingerprint `57 | ce502fe7…` (CS-3's list: exactly 3 definitions changed).
  - Unit 660/660, types, lint, secret scan.
- **Finance sheet for Josh:** [PHASE-6-SOLE-OWNER-FINANCE-SHEET.md](../../governance/PHASE-6-SOLE-OWNER-FINANCE-SHEET.md).
- **Not done:** hosted pushes, merge, gate activation (each needs the owner's authorization). TRACE-126 stays open (P-4 narrowed). CS-4's Codex and finance reviews are still owed.
- **2026-11-09, hosted:**
  - `20261117001000` pushed on the owner's instruction, before the Codex and finance reviews.
  - `20261116001000` (CS-3) was already applied, with no push record.
  - Readback: fingerprint `57 | ce502fe7…` matches; gate off; no terms or `awaiting_terms` rows.
  - Next: reviews, then merge #154 (owner), then activation (owner).
- **2026-11-09:** release PR #154 head `99f035c` (vendor jobs list no longer waits on the bound-terms read). CI run 42627327535: application, backend and lifecycle pass.
- **Next:**
  1. Codex code review of the release PR (CS-3 + O-10).
  2. Josh's finance review.
  3. The guarded release sequence in plan §10.6.

## #152 reconciliation and deployment compatibility (TRACE-150), 2026-11-08

- **#152, verified read-only:**
  - head `1ff703c95e907377671732c8790e3af0f901dc62`; review range `7d0bdba..1ff703c`.
  - Marked ready for review at 16:53:50 UTC and merged at 16:54:00 UTC, both by GitHub account `Jcoley-Mercurius`.
  - Destination **`claude/phase6-cs3-one-time-bound-terms`**, merge commit `f23f1008878dd8ec4015713ed9fa2c4150f2727a`.
  - 0 reviews and 0 review comments: the merge is not a Codex review. The O-10 plan (§9) is **still pending Codex review**.
- **Unchanged:**
  - `main` is `98fe138`. CS-3 and the O-10 plan have **not** reached `main`.
  - Hosted ends at `20261115001000`; `20261116001000` is not applied.
  - DEC-2026-063, O-11 and P-3 stay **proposed** until Josh explicitly confirms them.
  - CS-4's Codex code review and finance review stay **outstanding**, as missed pre-release gates. Nothing is backdated.
- **Plan §9.8 updated:** pushing and then merging immediately doesn't resolve the risk from the deployed client and `awaiting_terms`. Deployment compatibility is **unresolved**. Two proposals for Codex, neither implemented:
  - (A) backward-compatible states: safe for money, but misleading to homeowners;
  - (B) guarded activation (recommended): a switch that is off while the schema deploys, then a recorded activation after the new client is confirmed live.
- **Next:** Codex reviews §9, including §9.8. Josh confirms or amends DEC-2026-063, P-3 and O-11. No implementation before both.

# Agent handoff — 2026-11-07

## Reconciliation and O-10 repair plan (TRACE-150, DEC-2026-063 proposed), 2026-11-07

- **Checkpoint (verified, read-only):**
  - `main` is `98fe138` (#150, 2026-11-06), CI 42273533761 green, deployed to production. It carries CS-4.
  - Hosted ends at `20261115001000` (CS-4); fingerprint `48 | 88c9a260…` matches `main`. No push record exists in the repository.
  - #151 (CS-3) merged into `claude/phase6-closeout-a1-packet` (`a26a7fd`) after that branch had gone to `main`. **CS-3 is not on `main`**, and `20261116001000` is not on hosted.
  - No Codex or finance review is recorded on #149–#151. CS-4 missed its pre-release gates; recorded, not satisfied.
- DEC-2026-063 (O-10 option (a) with seven requirements) is **proposed**. The approval text arrived as pasted content with no owner confirmation recorded. TRACE-126 stays open. P-3 and O-11 are proposed.
- Branch `claude/phase6-o10-offer-bound-terms` from `7d0bdba`; documentation only. Draft review PR based on `claude/phase6-cs3-one-time-bound-terms`. Plan: [bound-terms plan §9](../../governance/PHASE-6-BOUND-TERMS-PLAN.md).
- **Release route:** one reviewed PR to `main` carrying CS-3 and O-10. Don't re-merge the closeout branch, and don't deploy CS-3's fallback alone.
- **Next:**
  1. Codex reviews §9 (P-1–P-10).
  2. The owner confirms DEC-2026-063 and answers P-3 and O-11.
  3. Implementation.
  4. Codex code review, including CS-4's owed review.
  5. Finance review (accountant not engaged).
  6. Owner authorization for the pushes and the merge.
- Phase 6 is not accepted.

# Agent handoff — 2026-11-06

## CS-3 one-time bound terms (TRACE-149), 2026-11-06

- **Checkpoint (verified):**
  - `main` is `61a441a` (#148 merged by the owner).
  - #149 (CS-4) was merged into `claude/phase6-closeout-a1-packet` as `c3ce575`; that branch is now PR #150 to `main`.
  - No Codex or finance review is recorded on #149 or #150.
  - Hosted ends at `20261114001000`.
- Branch `claude/phase6-cs3-one-time-bound-terms`, stacked on #150. Migration `20261116001000` (additive, **not pushed**).
- Built on the owner's instruction before Codex reviewed CS-3's plan items; Codex reviews plan §4, §8 and the code together.
- Finding F-C1: matching often offers a package other than the one priced at submission. CS-3 binds only offers of the submitted package and level; the rest is owner decision O-10.
- Evidence: plan §8 and TRACE-149.
- Gates: Codex review; finance review (Josh + accountant, not engaged); owner authorization for both hosted pushes (CS-4, then CS-3) and the merges. Phase 6 is not accepted.

## Codex plan review and R-1 (TRACE-147), 2026-11-06

- **Checkpoint (verified):** `main` `02e04a0` (#147 merged by the owner), CI green; hosted and `main` both end at `20261114001000`. No Codex review of #147 is recorded.
- Codex cleared the CS-4 plan architecture with five amendments: entry-level table locks, the complete lock order, success (not refusal) for ordinary edits, rollback's business effect, and a wider fingerprint. Recorded in [plan](../../governance/PHASE-6-BOUND-TERMS-PLAN.md) §7.
- The owner confirmed R-1: DEC-2026-062. It sets the CS-3 interpretation but doesn't authorize CS-3.
- CS-4 implementation: its own PR stacked on #148 (TRACE-148). A1 rows stay open; Phase 6 is not accepted.

## CS-4 bound-terms visits (TRACE-148), 2026-11-06

- Branch `claude/phase6-cs4-visit-bound-terms`, stacked on #148 (`360e104`). Migration `20261115001000` (additive, **not pushed**).
- What it does: visits stay acceptable and payable at their bound terms after an ordinary revision; genuine refusals still block, by name.
- Evidence: clean replay 105 files / 6,725 PASS (twice); SQL 114 148/148; concurrency C1–C8 PASS; fingerprint `48 | 88c9a260…` (5 definitions changed). Details in plan §7.4.
- Gates: Codex code review; finance review (Josh + accountant, not engaged); owner authorization for push and merge. CS-3 not started.

# Agent handoff — 2026-11-05

## Phase 6 closeout packet (TRACE-147), 2026-11-05

- **Checkpoint (verified):** `main` `cbd65a7` (#146), CI green. Open: #147 (TRACE-146), whose migration `20261114001000` is on hosted (all 219 paired, read-only). Hosted aggregates: 0 open requests, visits, obligations, snapshots and plan terms. No Codex review is recorded for any Phase 6 slice or for #136–#147.
- Branch `claude/phase6-closeout-a1-packet` from `cbd65a7`. Documentation and evidence only; **no money function, migration or application code changed**.
- **CS-4/CS-3:** no Codex-cleared plan existed, so nothing was built. [Plan](../../governance/PHASE-6-BOUND-TERMS-PLAN.md) for Codex, with readings R-1–R-5. R-1 also needs owner confirmation.
  - Probe through the real vendor command: since 6.11A any save (a rename too) pauses the bound row.
  - Offered visits (with or without add-ons) and offered one-time requests can't be accepted.
  - Accepted, unpaid visits become unpayable (`package_unavailable`), and one-time checkout is refused.
  - Checkout's lock order deadlocks with `vendor_save_package` in a forced-order demonstration; the proposed order doesn't.
- **One-time CS-5:** planned (plan §5); waits for CS-3.
- **Evidence:** clean replay `main` 103 files / 6,546 PASS; #147 `bd40701` 104 / 6,576 PASS, plus CI 42052147727 (clean replay green). SQL 113: 21/28 on `main`'s schema, 28/28 on #147's. Fingerprint `45 | 34c51131…`. No regression in CS-1/2/5/7/8/9.
- **Records:** [A1 manifest](../../governance/PHASE-6-A1-REVIEW-MANIFEST.md) (29 rows with ranges); closure report §10 (owner decisions O-1–O-9, acceptance checklist); TRACE-126/127 notes; TRACE-147.
- **Phase 6 is not accepted.** Next:
  1. Codex reviews the plan, then the manifest rows.
  2. The owner confirms R-1 and engages the accountant.
  3. CS-4, then CS-3, then one-time CS-5, each with its gates.
  4. A2 human checks on the final SHA.

## Onboarding decision sets provider activation (TRACE-146, DEC-2026-061), 2026-11-05

- **Found:** Molina Masters Air was activated through onboarding on 2026-11-04 but stayed off the platform. `vendor_decide_onboarding` never wrote `contractors.is_active`, and `20261109001000` removed the admin switch, the only other writer.
- **Production correction (owner-authorized, 2026-11-05):** Molina's `is_active` set to `true`, conditioned on onboarding `active`. Readback: listable and matching-eligible.
- **Fix:** migration `20261114001000`. Activate sets `is_active = true`, suspend sets `false`. **Pushed to hosted 2026-11-05 with owner authorization**: the dry run listed only this migration. Readback: hosted history ends at `20261114001000`; the function carries the sync; grants unchanged; every onboarding-active provider is listable except J & M.
- Branch `claude/onboarding-activation-listing-sync`, based on CS-5 (`b56c1bf`), because hosted already holds `20261111`–`20261113` (the 2026-11-04 entry below says they were not pushed; hosted shows them applied).
- **Evidence:** SQL 113 28/28 (7 fail without the migration); 035 50/50 and 037 73/73 (assertions updated to DEC-2026-061). Full suite on the local `mercurius-phase5-isolated` database, which holds seeded fixture data: 104 files, 6,338 pass with the migration. Every other failure is identical to a baseline run without it, so it is pre-existing and comes from the seeded data, not a clean replay.
- **Open:**
  - J & M All Purpose LLC (onboarding active, `is_active` false): owner decision.
  - Reject leaves a legacy-listed provider's `is_active` unchanged.
  - Codex review.
  - Clean-replay suite run.

# Agent handoff — 2026-11-04

## Phase 6 corrective slices CS-8, CS-7, CS-2, CS-9, CS-5 (TRACE-141–145), 2026-11-04

- **Stack (each its own PR, based on the previous):** #139 decisions (TRACE-140) ← CS-8 contrast (TRACE-141) ← CS-7 hold-reason grants (TRACE-142, migration `20261111001000`) ← CS-2 Top Rated (TRACE-143) ← CS-9 dispute categories (TRACE-144, `20261112001000`) ← CS-5 start gate (TRACE-145, `20261113001000`).
- **Hosted:** none of the three migrations is pushed. Each needs your authorization for the dry run and push before its PR merges (DEC-2026-037). Merge in stack order.
- **Evidence:**
  - SQL: full suite on a clean replay of 218 migrations, 103 files / 6,546 PASS. Per slice: SQL 111 41/41 (23 fail with the old grants), 112 38/38; 098 176/176, 095 103/103 and 109 98/98 rewritten to DEC-2026-050 A.
  - Fingerprint `45 | 34c51131…` unchanged.
  - Concurrency: `fulfillment` and `exception-resolutions` pass.
  - Unit 655/655; types and lint clean.
- **Browser:** the full non-visual suite was still running, on a build with CI's synthetic `NEXT_PUBLIC_*` values. Results are in each PR.
  - An earlier local build had inlined `.env.local`, so its run was discarded. Build with CI's env.
- **Not built:** CS-4 (TRACE-127) and CS-3 (TRACE-126). Both change fingerprinted money functions (`find_eligible_packages_core`; `money_source`), so each needs a Codex plan first, then the two-person finance review (Josh + the accountant, not yet engaged) before merge.
- **Phase 6 is not accepted.** Still open:
  - A1 Codex reviews (all slices, #137–#139 and this stack);
  - CS-4 and CS-3 with the finance review;
  - A2 human checks on the final candidate;
  - W-6;
  - the unnamed gates for D-6d, D-8 and DEC-2026-051 items 6–8.

# Agent handoff — 2026-11-03

## Phase 6 closure decision answers (TRACE-140, DEC-2026-060), 2026-11-03

- **Checkpoint (verified):** `main` `b7b0d08` (#138 TRACE-139 merged; #137 CS-1 merged at `d7f073d`). Neither PR has a recorded Codex review. Hosted history ends at `20261110001000` (per TRACE-138, not re-read).
- Branch `claude/phase6-closeout-decisions`, documentation only.
- Owner answered closure report §7: "Accept all recommended". Exception: D-10's recommendation needs two named finance reviewers, and the owner chose "Not named yet; carry", so the missed 6.6c review is an R1 blocker. Recorded in DEC-2026-060, with in-place status notes on DEC-2026-049/050/051/052/054/058, MPS checklist E1/G5/G6/I3, and MPS §6.4/§6.6.
- Work now before acceptance (closure report §9, updated): A1 reviews; CS-8, CS-7, CS-2, CS-9; CS-4, CS-5; CS-3.
- Finance reviewers (owner, 2026-11-03): **Josh + the accountant**, not yet engaged. CS-3 can't merge until both sign, so **Phase 6 acceptance is blocked on engaging the accountant**.
- Still open: W-6 (not on the sheet); gates for D-6d, D-8 and DEC-2026-051 items 6–8; the DEC-2026-059 purge and re-issue questions.
- Next: Codex review of this record; then CS-8 as its own slice from `main`.

## Vercel Web Analytics URL redaction (TRACE-139), 2026-11-03

- Branch `claude/analytics-url-redaction` from `main` `90f6e48`. Independent of CS-1 (PR #137).
- Finding: PR #131 (Vercel bot, merged 2026-11-02) added `<Analytics />`, and the live tracker reports `location.href` including query and fragment. Invitation open keys, `token_hash`, Auth `code` and fragment session tokens were reported before `/set-password` cleared them.
- Change: `redactAnalyticsEvent` keeps only `utm_*` parameters and drops the fragment, wired through the client `SiteAnalytics` wrapper.
- Evidence: unit 6/6 new, 651/651 full; typecheck and lint; local debug-script readback of four URLs.
- DEC-2026-059: owner approved Vercel Web Analytics (page views only) 2026-11-03.
- Open (owner): purge collected events; re-issue invitations opened since 2026-11-02.
- Next: Codex review; after merge, confirm hosted page views show bare paths.

## Phase 6 corrective slice CS-1 (TRACE-138), 2026-11-03

- **Checkpoint (verified):** `main` `85bb7c6`; production deployment is `85bb7c6` (GitHub deployment record, 18:20 UTC). Hosted history ends at `20261109001000`. Hosted read-only: `authenticated` still holds SELECT on `contractors.special_offer` (8 providers store text) and EXECUTE on `get_vendor_earnings_metrics`.
- Branch `claude/phase6-cs1-post-deploy-cleanup` from `85bb7c6`, separate from the closeout audit (PR #136). Scope: closure report W-1, W-2, W-3.
  - Migration `20261110001000` (privileges only, **not pushed**) revokes both grants. `admin_vendor_special_offer` and `vendor_own_earnings` are unchanged.
  - `/vendors` payout copy follows DEC-2026-056 items 2 and 5.
- Client check: the last direct `special_offer` read left in 6.11B (`b6021ea`), the last metrics call in 6.12B (`c0a19ca`). Production and both earlier production deployments (`b5629a6`, `015f371`) contain those removals, so a push before merge breaks no deployed client.
- Evidence: SQL 110 64/64 (26 fail on `main`); full SQL 100 / 6,352 on clean replay; PostgREST matrix; browser public-page test (fails on the old copy); fingerprint unchanged.
- Found, not fixed: `payouts_paused_reason` is readable by anonymous and signed-in roles (hosted: 0 rows set); the `/vendors` eyebrow pill fails contrast (4.43:1). Admins can still blind-write `special_offer` (no client does).
- **Pushed to hosted 2026-11-03 with owner authorization:** dry run listed only `20261110001000`; push applied it. Readback: hosted history ends at `20261110001000`; `authenticated`/`anon` hold no `special_offer` SELECT and no metrics EXECUTE (PUBLIC none); the operator readback and `vendor_own_earnings` stay callable; other signed-in columns unchanged; 8 stored offers kept; fingerprint `45 | 34c51131…`.
- Next: Codex review, then merge #137 (the hosted schema already matches it; production `85bb7c6` needs neither grant). Then human checks on the final candidate (closure report §9).

## Phase 6 closeout audit and acceptance preparation (TRACE-137), 2026-11-03

- **Checkpoint (verified):** `main` `85bb7c6` (PR #135 merge, `main` CI 41692704323 green); nothing landed since. All 25 Phase 6 PR heads are ancestors of `main`. `supabase migration list --linked` pairs all 214 migrations through `20261109001000`. Hosted's stored statements for `20261108001000` and `20261109001000` match `main` (not the `b5629a6` rewrite); read only.
- Branch `claude/phase6-closeout-audit` from `85bb7c6`. No application code or migration changed. It adds:
  - [closure report](../../governance/PHASE-6-CLOSURE-REPORT.md): canonical, with A/B/C/D per requirement, decision sheet D-1–D-12 and corrective slices CS-1–CS-5;
  - [manual acceptance scripts](../../governance/PHASE-6-MANUAL-ACCEPTANCE.md);
  - SQL 109 integrated journeys;
  - `scripts/phase6-manual-fixtures.sql`, a local-only synthetic seed that refuses non-synthetic databases.
- Evidence: SQL 109 98/98; full SQL 100 files / 6,386 PASS on a clean replay of 214 migrations; fingerprint `45 | 34c51131…`; secret scan pass; the seed reproduces 13 checkpoints and they render signed in. Browser, unit, build and concurrency: reused from `main` CI (unchanged code).
- Stale records corrected with dated notes: brief §11 and §12.5, TRACE-125 and TRACE-136, PHASE-6-SCOPE, roadmap, PHASE-6-RECURRING-VISITS.
- Not performed: screen reader, real devices, `@visual` (Windows baselines only), 200% zoom, human keyboard pass.
- Next:
  1. Codex reviews the report and SQL 109 (A1, including merged diffs with no recorded review).
  2. The owner answers the decision sheet.
  3. CS-1 (revoke `special_offer` SELECT and `get_vendor_earnings_metrics`; `/vendors` copy) as its own slice.
  4. Human checks on the final candidate.
  Phase 6 is not accepted.
- **Second pass (2026-11-03, review direction):** report only. "No review recorded" is stated as an evidence gap, and 6.1 and 6.2 move from D to A1. §4.6 names each deferral's gate, condition and owner. General support after 48 hours (D-6c) is separate from the unbuilt formal-dispute override (D-6d). Human checks come last, after every acceptance-affecting repair. Every D item is marked Open. CS-1 is implemented separately as TRACE-138 (PR #137, not pushed or merged), and it surfaced W-4–W-6.

## Phase 6.13 Codex review forward fix (TRACE-136, DEC-2026-057 reconciled), 2026-11-03

- **Checkpoint (verified):** PR #132 merged at `d5ba4fc` (`main` `015f371`, 2026-11-02 23:44 UTC), before the review fixes. Hosted has `20261108001000` as merged. Readback 2026-11-03: 0 catalog visibility events, 0 hidden services, 0 badge events, 0 request actions, 0 operator notes; fingerprint `45 | 34c51131…`.
- PR #134 (14:42 UTC) merged `6e9c031` into `main` `b5629a6`, rewriting `20261108001000` in the repository. PR #135 restores the applied content and keeps all corrections in `20261109001000`.
- Branch `claude/phase6-13-review-forward-fix` from `main` `015f371`. Migration `20261109001000` (additive) plus the client. **Pushed to hosted 2026-11-03 with owner authorization**: dry run, push and readback in brief §12. `20261108001000` is not edited. Commit `6e9c031` on the merged branch and draft #133 (expand/contract) are superseded, and #133 is closed. Record: [brief §12](../../governance/PHASE-6-ADMIN-OPERATIONS-BRIEF.md) (§12.5 steps and matrix, §12.7 dispositions).
- What the fix does:
  - drops the catalog command and the unkeyed Package Review clearance;
  - refuses client `is_active` changes for all providers, and client-created records start inactive;
  - binds keys to actor, target and intent;
  - adds the keyed clearance, append-only history on five tables, and the summary finance split.
- Rollback after merge: the #132 deployment, never the pre-#132 one.
- DEC-2026-058 (hide "Top Rated") is PROPOSED, pending owner approval, and not built.
- Next: Codex review, then merge PR #135. The migration is already on hosted, so the merge only reconciles `main`'s copy of `20261108001000` and adds the record. Phase 6 remains incomplete (brief §11). *(2026-11-03: #135 merged as `85bb7c6`; no Codex review recorded. See the TRACE-137 entry.)*

## Phase 6.13 admin operations implementation (TRACE-136, DEC-2026-057 approved as amended), 2026-11-02

- Owner approved DEC-2026-057 using Codex's corrections (2026-11-02). The reading of the answers is recorded in DECISION-LOG (Q1/Q2 as recommended; corrections 3–7 amend Q3–Q7; corrections 1–2 amend A4/A6; correction 4 amends DEC-2026-052 item 6).
- Branch `claude/phase6-13-admin-operations-release` (on `main` `7ec8f9a`, which merged the characterization as PR #132). PR #132 is a draft. Migration `20261108001000` (additive, **not pushed**) plus the compatible client, as one release. Record: [brief §12](../../governance/PHASE-6-ADMIN-OPERATIONS-BRIEF.md).
- Built:
  - every notes disclosure path closed (column grants), with operator-only append-only notes;
  - message sender validation;
  - no client writes to invoices, coverage, ownership, payout flags, stats, address or description;
  - keyed, version-bound commands for status, request corrections (pre-binding only), badges, catalog visibility and Package Reviews;
  - an operations summary that calls the queue functions;
  - grouped navigation, URL state and deep links, honest finance pages;
  - Smart Picks, the public Admin link and the `/pricing` legend removed.
- Gaps reported, not built (brief §12.4): no reviewed suspension for 13 legacy providers; listing exclusion still removes eligibility; no change workflow for bound requests.
- Next: Codex review. Then, with the owner's authorization, dry run, push `20261108001000`, and merge immediately after (transition behavior in brief §12.5). Phase 6 remains incomplete (brief §11).

## Phase 6.13 admin operations characterization (TRACE-136, DEC-2026-057 proposed), 2026-11-02

- **Checkpoint (verified):** `main` = `b1a8cc3` (PR #129, 6.12B, merged 2026-11-02 by the owner; before it `8bcbfbe`: 6.11A #126, 6.12A #127, 6.11B #128). This branch merged `main` after #129 landed; #129's decisions and evidence are kept as written. Hosted history ends at `20261107001000`, so the "not pushed" notes for `20261104001000`–`20261106001000` below are superseded.
- Branch `claude/phase6-13-admin-operations` from `8bcbfbe`; documentation and one evidence script only. Record: [PHASE-6-ADMIN-OPERATIONS-BRIEF.md](../../governance/PHASE-6-ADMIN-OPERATIONS-BRIEF.md).
- Findings, in review priority, reproduced locally (synthetic, rolled back; [script](../../governance/review-evidence/trace-136-admin-bypass.sql)):
  1. direct `contractors.user_id` reassignment gave a homeowner account the provider's assigned request and address (F613-3);
  2. "Internal Notes" readable by homeowner and provider (F613-6);
  3. a homeowner can post as "Mercurius Support" (F613-7);
  4. an admin without finance authority can forge `invoices` paid/released with any payout (F613-1);
  5. "Pause payouts" holds nothing (F613-2), and the legacy unguarded dispute path persists (F613-8).
  Also: coverage and catalog editable without owner authority (F613-4/5). Hosted read-only aggregates: no live record shows the defects.
- Plan: brief §8.
  - §8.1 inventories the legitimate callers of every privilege to be removed: definer commands are unaffected; tests 008/024 move off `admin_resolve_dispute`.
  - 6.13A approved repairs A1–A8 (§8.2) and 6.13B B1–B6 (§8.4) are split from the DEC-2026-057-dependent items (§8.3/§8.5).
  - 6.13A and 6.13B merge together. Bounded 6.13A acceptance criteria: §9.1.
- Status reconciled from the hosted readback: the "not pushed" notes for `20261104001000`–`20261106001000` (below) and the TRACE-131–135 rows are annotated, not rewritten.
- Next: Codex review of the brief; owner answers DEC-2026-057 Q1–Q7; implement from `main` after #129 merges. Phase 6 closure checklist: brief §11 (Phase 6 not complete).

## Phase 6.12B vendor earnings, payout states and statements (TRACE-135, DEC-2026-056 approved), 2026-11-02

- Owner approved DEC-2026-056 items 1–8 as recommended (2026-11-01); recorded in DECISION-LOG with an MPS §6.5 note. Same branch `claude/phase6-12-vendor-compliance` (base `7b8934f`).
- Migration `20261107001000` (additive, read-only, **not pushed**; *applied on hosted per the 2026-11-02 readback; merged as #129 `b1a8cc3`*): `vendor_own_earnings()` words the reviewed classifier (`money_obligation_reconciliation`, `money_ach_payable`) for the caller's effective-payee jobs and weekly statements; no fingerprinted function changed (`45 | 34c51131…`).
- UI: `/vendor/earnings` + sidebar; dashboard "Released earnings" card replaced; "next weekly payout" wording aligned in the fulfillment and dispute panels. Record: brief §11.
- Evidence: SQL 107 68/68, 6/6 mutations; full SQL 98/6,132 on clean replay; unit 14/14; browser earnings 6/6 + regression 40/40. Not run: CI, `@visual`, screen reader.
- Next: Codex review (eligibility-moment display, "Removed from this transfer" wording); push `20261104001000` → `20261105001000` → `20261106001000` → `20261107001000` before the merges that carry them; follow-ups: `/vendors` "released" copy, revoke legacy `get_vendor_earnings_metrics` after deploy.

## Phase 6.12A vendor compliance status and checkpoint reconciliation (TRACE-135, DEC-2026-056 proposed), 2026-11-01

- **Checkpoint (verified):** `main` = `ad4656b` (PR #125, 6.10), production deployment READY on that SHA; its push CI run 41363559823 failed on a browser flake (F612-9). PR #126 head `26adbd6` = **6.11A only**: #124 (6.11B) merged into the 11a branch after #123 had folded that branch in. #126 CI: push run 41359562001 failed (same flake), pull_request run 41363990097 green. Hosted history ends at `20261103001000`; `20261104001000`, `20261105001000` not pushed. The earlier 6.11B note "#123 and #124 stay stacked" is superseded.
- Branch `claude/phase6-12-vendor-compliance` stacked on 6.11B head `c3a0668`. Record: [PHASE-6-VENDOR-COMPLIANCE-EARNINGS-BRIEF.md](../../governance/PHASE-6-VENDOR-COMPLIANCE-EARNINGS-BRIEF.md).
- Live finding F612-1: 2 hosted exceptions appear in the vendor notice as documents being renewed. Migration `20261106001000` (additive, read-only, **not pushed**; *applied on hosted per the 2026-11-02 readback*) adds `vendor_own_compliance_status()` and exception keys on the notice; UI checklist and notice wording; Eastern dates. Fingerprint unchanged.
- 6.12B (earnings/statements/ACH) not built: no vendor money readback exists; hosted has 0 obligations, 0 ACH records, 0 money authorities. Waits on DEC-2026-056.
- Next: Codex review; owner chooses the 6.11B route to `main`; DEC-2026-056 answers; push `20261104001000` → `20261105001000` → `20261106001000` in order, each before the merge that carries it.


## Phase 6.11B vendor listing honesty and portal states (TRACE-134, DEC-2026-055 item 1), 2026-11-01

- Branch `claude/phase6-11b-vendor-listing` stacked on 6.11A (`dbc8e0e`, PR #123). Migration `20261105001000` (additive, **not pushed**; *applied on hosted per the 2026-11-02 readback*): Special Offer gets no ranking points (new offers record `balanced-v2`), is not returned publicly or readable anonymously, cannot be changed by vendors and is read by operators through `admin_vendor_special_offer`; no path enables legacy package promotions; `r0_public_providers` derives Services Offered from live, review-cleared offerings; `vendor_packages.first_published_at` separates Paused from Draft. Record: brief §9.
- UI: Special Offer gone from the vendor editor, prompts (strength out of 95) and public profile; legacy promotion editor removed and overlays no longer read on the profile or intake; Plans link and teasers removed (`/vendor/plan` → `/vendor`); Live/Paused/Draft/Needs review/Archived with price type, and Fixed price/Custom Quote/Not priced yet per listed service; operator-managed coverage readback with a support path.
- Follow-up: revoke signed-in SELECT on `contractors.special_offer` once no deployed client selects it.
- Dependency state 2026-11-01: the owner merged #120 (6.10) into `claude/phase6-9a-exceptions` (`9af6834`, 18:39 UTC), so #121 now brings 6.9A, 6.9B and 6.10 to `main` (body updated). After #121 merges with a merge commit, retarget #122 to `main`; #123 (6.11A) and #124 (6.11B) stay stacked.
- Next: Codex review; push `20261104001000` then `20261105001000` before their merges, in order (DEC-2026-037). *(2026-11-01: #121/#122/#125 merged; #126 carries 6.11A only — see the 6.12A entry.)*

## Phase 6.11A offering versions and vendor write boundaries (TRACE-134, DEC-2026-055 approved), 2026-11-01

- Owner approved DEC-2026-055 items 1–2 (2026-10-31); recorded with the DEC-2026-046 clarification and an MPS §4 note. Dependency state verified: #121, #120 and #122 open, nothing merged.
- Branch `claude/phase6-11a-offering-boundaries` stacked on #122 (`4e97ac7`). Migration `20261104001000` (additive, **not pushed**; *applied on hosted per the 2026-11-02 readback*): live or in-use versions immutable on every path, keyed stale-guarded `vendor_save_package` (new lineage revision or in place for an unused draft), `vendor_set_package_active`, server-side Managed Pricing guardrail, vendor promotion/ZIP writes closed, five-digit ZIPs, owner-maintenance switch for direct sessions only. Both vendor price editors use the commands. Record: brief §8.
- Evidence: full SQL 95/5,998 PASS on clean reset; SQL 104 (71); concurrency 34/34 plus the new script; unit 599/599; browser quiet run 47/48 then fixed, loaded runs leave 5 operator-surface timeouts (brief §8). TRACE-126/127 not closed (replacement still refuses an unpaid request's checkout, nothing re-priced).
- Next: Codex review; owner dry run and push of `20261104001000` before merge (DEC-2026-037); 6.11B (Special Offer, listing honesty, states) stacked on this branch.

## Phase 6.11 characterization and 6.9 integration path (TRACE-134, DEC-2026-055 proposed), 2026-10-31

- **Integration:** `main` `737474f` lacks 6.9A/6.9B. PR #121 (`claude/phase6-9a-exceptions` → `main`, head `a1855f2`, clean merge, CI push run 41219306645 green, migrations already on hosted) carries the reviewed #118/#119 commits unchanged. Merge it with **a merge commit**, then `gh pr edit 120 --base main`; #120's own diff is `a1855f2..f226669`. Nothing merged, rewritten or duplicated.
- Branch `claude/phase6-11-vendor-offerings` from 6.10 head `f226669`; documentation only. Record: [PHASE-6-VENDOR-OFFERINGS-BRIEF.md](../../governance/PHASE-6-VENDOR-OFFERINGS-BRIEF.md).
- Probes (rolled back, synthetic): vendor editor save or package delete nulls a scheduled request's package/tier binding (F611-1); vendor-enabled legacy promotion lowers the matched price 100 → 50 and checkout would refuse it (F611-2); vendor inserts arbitrary service ZIPs (F611-3). Isolation, activation/Marketing/badge guards and anonymous refusals hold. Hosted read-only counts: 0 legacy promotions, 8 Special Offers, 23 vendors list unpriced services, 0 out-of-coverage ZIPs, 0 open requests.
- Next: Codex review of the brief; owner answers DEC-2026-055; then 6.11A (DB) and 6.11B (UI) on a separate stacked branch. No hosted change.

## Phase 6.10 support, disputes, evidence and appeals (TRACE-133, DEC-2026-054 proposed), 2026-10-31

- **Status reconciled first:** hosted history re-read: `20261101001000` and `20261102001000` applied (brief and PR #118/#119 bodies corrected from "not pushed"). PR #117 merged to `main` (`737474f`); PR #118 merged at 13:00 UTC into the already-merged brief branch (`fee2811`), so **6.9A/6.9B are not on `main`**; #119 merged at 16:21 UTC into `claude/phase6-9a-exceptions` (`a1855f2`, tree identical to `c2318f5`). Route to `main` is an owner decision. 6.9 is not accepted (F-1/F-2/F-3/P-K1/P-K2 open).
- Branch `claude/phase6-10-support` stacked on 6.9B head `c2318f5`; own diff `c2318f5..HEAD`. Record: [PHASE-6-SUPPORT-BRIEF.md](../../governance/PHASE-6-SUPPORT-BRIEF.md).
- F11 proven (forged ticket kind/status/link, requester rewrite, operator direct status write; DELETE inert) plus a storage finding (any participant could read a known foreign `job-photos` object). Migration `20261103001000` (additive; **pushed to hosted 2026-10-31 with owner authorization**, verified read-only, fingerprint unchanged; PR #120, base `claude/phase6-9a-exceptions` `a1855f2`) closes them and adds keyed support intake, replies/internal notes, versioned triage with history, dispute completion binding, decision history, stale-guarded decisions and appeals, own-job evidence, separate money reads.
- Evidence: SQL 103 142/142; full SQL 94/5,897 PASS on clean reset; 8/8 mutations killed; `support-concurrency.mjs` 3/3 (CI step); unit 594/594 (7 new); browser `support` 9/9; full non-visual browser suite 631 tests: 499 passed with 2 workers under load and 132 failed; the 18 affected spec files were rerun with 1 worker: 322 passed and 3 failed. Those 3 were real and are fixed, and the three specs rerun at 33/33: the waiting-home navigation expectation now includes Support (HOMEOWNER-EARLY-ACCESS-RECONCILIATION allows support actions); the Phase 4 appeal spec mocks `dispute_detail` and checks `_expected_version`; the support reply axe check waits for Refresh's fade to finish; fingerprint unchanged `45 / 34c51131…`. Not performed: screen reader, real devices, `@visual`, CI.
- Next: Codex review; owner answers DEC-2026-054; owner decides the 6.9 route to `main`; then hosted push of `20261103001000` before merge (DEC-2026-037).

## Phase 6.9B exception resolutions (TRACE-132, DEC-2026-053), 2026-10-31

- Branch `claude/phase6-9b-exceptions` stacked on 6.9A head `a864df5` (PR #118 → #117 → `main` `de8e802`; none merged). Record: [PHASE-6-EXCEPTIONS-BRIEF.md](../../governance/PHASE-6-EXCEPTIONS-BRIEF.md) §11.
- Amended wording of E3, E5, E7, E8, E11 recorded in DEC-2026-053 and brief §9 (reconciling the owner's existing approval).
- Migration `20261102001000` (additive, requires `20261101001000`; **both pushed to hosted 2026-10-31** at the owner's instruction: dry run listed only those two, read back history, fingerprint `45 | 34c51131…` unchanged, grants, triggers, empty new tables, all 11 hosted requests already cancelled, dry run now up to date): reschedule initiator/fee responsibility and homeowner answers; replacement consent (`awaiting_homeowner`, proposal + explicit acceptance, 24 h deadline); plan visits plan-provider-only on plan terms (recommitment through the existing offer path); plan stop requests with preview; append-only later waivers. Fingerprint unchanged `45 | 34c51131…`.
- Separate, not built: F-1, F-2 (supplemental refund), F-3, P-K1/P-K2; money-path dependencies listed in §11.
- PR #119 (base `claude/phase6-9a-exceptions`). Until #118/#119 deploy, the live homeowner "Cancel request" is refused safely (no open hosted requests).
- Next: Codex review; merge #117 → #118 → #119 (owner authorization).

## Phase 6.9A exception repairs (TRACE-131, DEC-2026-053), 2026-10-30

- Branch `claude/phase6-9a-exceptions` from `4b96710` (brief) on `main` `de8e802`. Record: [PHASE-6-EXCEPTIONS-BRIEF.md](../../governance/PHASE-6-EXCEPTIONS-BRIEF.md) §6–§10.
- Owner approved DEC-2026-053 with Codex's recommendations: E1, E2, E4, E6, E9, E10, E12 recorded; **E3, E5, E7, E8, E11 amended wording not received** — record it before 6.9B.
- Migration `20261101001000` (additive, **not pushed to hosted**): same-transaction cancellation evidence for every writer; `record_job_operation(_expected)` with shared assessment/refusal and stale guard; E1/E12; accepted plans refuse exception commands; plan visits not re-offered, no replacement reconciliation; preview, outcome (entitlement/authorization/movement), operations queue, quality events. Money fingerprint unchanged `45 | 34c51131…`.
- UI: pending cancel and `JobOperations` previewed and stale-guarded; no cancel in admin status menu; refund status panel; cancellation follow-up on `/admin/requests`; provider cancellations tab on `/admin/quality`; `/reschedule-policy` copy.
- Separate finance-reviewed scopes not built: already-open session/late capture (P-K1/P-K2), $25 collection, supplemental refunds, retained proceeds.
- Next: Codex review; amended E-wording recorded and hosted push done 2026-10-31 (see 6.9B entry); merge after review.

## Phase 6.8 checkpoint and 6.9 brief, 2026-10-30

- PR #116 merged by the owner at head `8ca8f93` as `de8e802` (14:47 UTC) and deployed to production (14:48 UTC). PR CI 41065935141 green; evidence in [PHASE-6-REVIEWS.md](../../governance/PHASE-6-REVIEWS.md) §9. `review-concurrency.mjs` (not in CI) 3/3 locally after a clean reset.
- Open: Codex review of `ef1cc33..8ca8f93` (none on the PR); DEC-2026-052 items 1–9 PROPOSED; DEC-2026-050 unpaid start PROPOSED; 6.6c two-person finance sign-off not recorded; TRACE-126/127 open.
- 6.9 characterization brief (no implementation): [PHASE-6-EXCEPTIONS-BRIEF.md](../../governance/PHASE-6-EXCEPTIONS-BRIEF.md), owner questions E1–E11.
- Branch `claude/phase6-9-exceptions-brief` from `de8e802`, documentation only. Revision 2 of the brief: probes P1–P5 (paid request returned to pending cancelled with no assessment; plan row cancelled and rematched; provider reschedule assessed the customer fee), bypass inventory B1–B10, split 6.9A (TRACE-131, planned) / 6.9B (DEC-2026-053 PROPOSED, E1–E12), 6.9A design, C1–C8 concurrency plan and acceptance criteria.
- Next: Codex review of the brief and its §10 design points; owner answers DEC-2026-053; then 6.9A implementation only. No hosted change, refund or collection.

## Phase 6.8 canonical verified reviews, private feedback and review history (TRACE-130), 2026-10-29

- Branch `claude/phase6-8-reviews` from `main` `ef1cc33` (PR #115 merge; its `main` CI run 40989215953 finished green). Record: [PHASE-6-REVIEWS.md](../../governance/PHASE-6-REVIEWS.md).
- Checkpoint reconciled (status only, no policy approved): 6.7 merged (PR #114) with acceptance incomplete; DEC-2026-050 still PROPOSED; 6.6c two-person finance sign-off still not recorded; TRACE-126 and TRACE-127 open and separate; PR #114/#115 "then merge" instructions below marked done.
- Characterized: `reviews` is canonical; `quality_feedback` has no writer and 0 hosted rows but kept open client writes (any provider could be named); signed-in users read authors' `customer_id`; aggregates differed by viewer; `contractors.rating` is a hand-set 4.5 on all 29 hosted providers (admin-only display). Hosted: 0 reviews, 0 history, 0 appeal tickets.
- Migration `20261031001000` (additive; **pushed to hosted 2026-10-30** at the owner's instruction (dry run listed only it; read back: history ends at `20261031001000`, 5 review and 7 history columns, append-only trigger, public summary/list executable by anon, readback/admin/commands not, `quality_feedback` no client writes, `review_history` no client read, anon-only public policy, 0 reviews / 0 history / 0 quality reports; dry run now up to date)): eligibility function; submit replay; correction/moderation stale guards; criterion-required moderation (DEC-2026-010); one appeal per decision; append-only history; public summary/list, participant and operations readbacks; RLS/grant tightening; `quality_feedback` writes closed.
- UI: `ServiceReviewPanel` (homeowner), provider profile and provider card on the server summary, `/admin/reviews` rebuilt, `/admin/quality` labels.
- Open decision **DEC-2026-052 (PROPOSED)**: review window, edits, `quality_feedback` role, provider response, legacy rating display, appeals, author-visible reason, loyalty points for reviews.
- Next: Codex review; owner answers DEC-2026-052; PR #116 CI green; then merge (owner authorization). Hosted push done.

## Vendor-based pricing and service onboarding (TRACE-129, DEC-2026-051), 2026-10-29

- Branch `claude/vendor-service-pricing` from `main` `7502342`, independent of TRACE-128; `main` with PR #114 (TRACE-128, DEC-2026-050) merged in to resolve the shared governance files.
- Characterized: vendor prices are per-vendor packages; catalog mode/prices never price a vendor (reference for the guardrail band and vendor guidance only); a request with no fixed offering is a quote.
- Migration `20261030001000` (additive; **pushed to hosted 2026-10-29** at the owner's instruction: the dry run listed only it; read back 65 services with the four added as Custom Quote, Pest Control unchanged, 17 active packages, Walter unchanged, publish fix present, fingerprint `45 | 34c51131…`, dry run now up to date): four Specialty Custom Quote services; `admin_publish_package_draft` restated with one addition (quote entry in the price history, so a zero-level quote can be published). Not in the money fingerprint.
- UI: vendor record "Save services" (services + ZIPs only), "Offer as Custom Quote" (explicit, reason required, no approval request or email), "Add to catalog" in the application banner; catalog copy marks prices as reference.
- Evidence: clean replay of 203 migrations; full SQL 89 files 5,240 PASS (099 12/12; 081 still pins the ten "every two months" services); unit 549/549; lint, typecheck, `git diff --check` clean. Not run: browser, `@visual`, screen reader, CI, hosted push.
- Open: DEC-2026-051 items 6–8 (twice-a-year cadence, catalog cadence limit, guardrail band). Walter Salazar Pest Control (hidden, Marketing off, 0 services, 0 packages) is unchanged.
- PR #115 **merged** as `ef1cc33` (2026-10-29; production deploy). The earlier "Next: Codex review, then merge" is superseded; Codex review of the merged diff remains open.

## Phase 6.7 fulfillment, completion evidence and homeowner confirmation (TRACE-128), 2026-10-29

- Branch `claude/phase6-7-fulfillment` from `main` `7502342` (the PR #113 merge; head `0ebc9ef` CI green). Record: [PHASE-6-FULFILLMENT.md](../../governance/PHASE-6-FULFILLMENT.md).
- **PR #113 was merged without a recorded two-person finance sign-off** (PRICING-FINANCE-REVIEW §10 still says none is recorded). This is flagged for the owner, not resolved.
- Migration `20261029001000` (additive; **pushed to hosted 2026-10-29 after PR #114 had merged**, at the owner's instruction, with `--include-all` because `20261030001000` was already applied; the dry run listed only it; read back 10 functions and the trigger present, `start_job` not executable by anon, fingerprint `45 | 34c51131…` unchanged, dry run now up to date; hosted had 11 requests, all cancelled, so the start guard affected no live job):
  - trigger `guard_fulfillment_start`: work starts only on an accepted assignment, on every path;
  - `start_job` (keyed, stale-safe; records the payment state at start);
  - `homeowner_confirm_completion` / `homeowner_dispute_completion` bound to the reviewed completion;
  - `job_fulfillment` readback;
  - `admin_fulfillment_queue` and `admin_record_fulfillment_follow_up`.
  - No money function changed (fingerprint `45 | 34c51131…`).
- UI: `FulfillmentPanel` (all roles), `AdminFulfillmentQueue`, keyed vendor start, confirmation dialog, issue deadline, abandoned-upload cleanup.
- Fixtures: SQL 003, 024 and 062 now record the provider acceptance they assumed.
- **Open decision DEC-2026-050 (PROPOSED): may work start unpaid?** Recommendation A: paid only, with an audited admin exception (never for held or terms-blocked); recurring visits now, one-time after TRACE-126. Start is unchanged until it's answered.
- Characterized, unchanged: F9 (admin no-show or provider cancel on a visit re-offers it to other providers; 6.9); F10 (payout doesn't re-verify evidence; legacy only, 0 hosted); F11 (`support_tickets` client grants; 6.10). TRACE-126 and TRACE-127 stay open.
- Evidence: SQL 098 159/159 (6/6 mutations killed); clean replay of 203 migrations, full SQL 89 files 5,387 PASS; concurrency 6 scenarios ×4; unit 552/552; lint, typecheck, secret scan clean; synthetic build; browser `fulfillment` 8/8, regression 65/65. Record §10. Not run: full non-visual suite, `@visual`, screen reader, real devices, CI, hosted push.
- **Merged** as PR #114 (`afb7c83`, CI green) and `20261029001000` pushed after the merge; the earlier "then the hosted push and merge" step is done. Still open: Codex review of the merged diff, owner answer to DEC-2026-050 (PROPOSED), the 6.6c finance sign-off, human checks. 6.7 acceptance is incomplete.

## Phase 6.6c recurring visit payments (TRACE-125), 2026-10-27

- Branch `claude/phase6-6c-recurring-payments` from `main` `5e6d6ce` (PR #112 merge; main CI 40515529609 green). Record: [PHASE-6-RECURRING-PAYMENTS-BRIEF.md](../../governance/PHASE-6-RECURRING-PAYMENTS-BRIEF.md).
- Owner decision 2026-10-27 recorded in DEC-2026-049: items 5–6 approved; items 7–8 kept blocked (proposed rules not approved). MPS §6.4 updated; 6.7 acceptance item for unpaid start added to PHASE-6-SCOPE.
- Migration `20261027001000` (additive; **pushed to hosted 2026-10-28** at the owner's instruction: the dry run listed only it, the readback shows fingerprint `45 | 34c51131…`, client grants as designed, all money counts 0, and the dry run is now up to date):
  - a visit priced from its bound plan terms (`recurring_visit_terms`, `recurring_visit_source_check`) with catalog-stable evidence (`money_source` restated, one-time path byte-identical);
  - shared G6 classification `money_payment_exceptions` (quote queue restated onto it);
  - `recurring_visit_payment`, `admin_recurring_payment_queue`, `recurring_series` restated.
- UI: homeowner "Review and pay" link to `/checkout/{snapshot}`; `AdminRecurringPaymentQueue` on `/admin/requests`.
- Evidence: brief §8. Fingerprint `45 | 34c51131…`. Draft PR opened with Codex review items (distinct review reasons, shared obligation identity, tie-break §5a, header contrast fixed).
- Open:
  - **two-person finance review before merge, reviewers not named**;
  - merge (separate authorization; hosted push done);
  - TRACE-126 one-time accepted-price exposure (separate slice);
  - TRACE-127 add-on visit acceptance after a price change (characterized, unchanged).
- Next: owner names the finance reviewers; Codex reviews the diff.

## Phase 6.6b recurring cadence and plan controls (TRACE-124), 2026-10-27

- Branch `claude/phase6-6b-recurring-cadence` from `main` `61f0601` (PR #111 merge; PR #111 checks and main CI 40435258272 green; nothing merged since). Record: [PHASE-6-RECURRING-VISITS.md §7](../../governance/PHASE-6-RECURRING-VISITS.md).
- Owner decision 2026-10-26 recorded in DEC-2026-049: items 1–4 and 9 approved with clarifications; items 5–8 still PROPOSED. MPS §6.4 updated.
- Migration `20261026002000` (additive, **not pushed**): anchors (basis, append-only chain), lifecycle (pause/resume/stop), skipped/replaced cadence dates, `private.recurring_cadence_preview`, shared `create_recurring_visit_core` (manual wrapper unchanged signature; pause/stop recorded on every path), `admin_create_cadence_visit`, `admin_record_recurring_anchor`, `admin_resolve_cadence_date`, `admin_set_recurring_plan_state`, `recurring_series` restated. UI `RecurringCadenceControls`.
- Implementation choices for review: off-cadence visits count toward the two but handle no date until linked; skips/links are scoped to their anchor; proposal creation recomputes proposals under the lock (stale → `40001`, nothing recorded); lifecycle actions notify nobody.
- Evidence: record §7. Not run: hosted migration, `@visual`, screen reader, full non-visual browser suite, CI (pending push).
- Open: 6.6c charge timing (DEC-2026-049 items 5–8, finance review); `money_source` current-tier-price gap; homeowner self-service pause; lifecycle notifications (Phase 7); 6.9 per-visit cancellation economics.
- PR #112 (CI green on `c54a5ba`; a cancelled duplicate push run is not a failure). Hosted: `20261026002000` pushed 2026-10-27 at the owner's instruction (dry run listed only it); read back as in the record §7; fingerprint `42 | 1fe362b…`; dry run now up to date.
- Next: owner merges PR #112 (production deploy); then 6.6c (DEC-2026-049 items 5–8, finance review) or the prepaid slice.

## Phase 6.6a recurring visits: identities and duplicate-safe creation (TRACE-123), 2026-10-25

- Branch `claude/phase6-6-recurring-visits` in worktree `../mercurius-phase6-6-recurring-visits`, from `main` `0138080` (main CI run 40242555358 green). Record: [PHASE-6-RECURRING-VISITS.md](../../governance/PHASE-6-RECURRING-VISITS.md). Committed as PR #111.
- Migration `20261026001000` (not pushed): accepted plan terms recorded at acceptance; visit identity = plan + Eastern date; `admin_create_recurring_visit` (replay, recorded blocked outcomes, plan provider/package/level/price only); `recurring_series` readback; plan never worked on itself; legacy `job_visits` triggers dropped; `create_service_occurrence` refuses. UI `RecurringVisitsPanel` (admin, homeowner, vendor).
- Open: DEC-2026-049 (PROPOSED) cadence, horizon, DST/month-end, missed visits, pause/end, per-visit charge timing, price changes, quote/promotion plans, replacement provider. 6.6 not complete. Tax confirmation (6.4) and appointment confirmation E1 (6.5) remain separate.
- Hosted read-only 2026-10-25: 3 recurring requests (cancelled), 0 occurrences, 0 `job_visits`, 0 identities. PR #110's `20261025001000` is in hosted history and effective (anon/authenticated cannot select `policy_notes`); PR #110 deployed at `0138080` (22:58 UTC); the push itself is not recorded elsewhere and its timing relative to the deploy was not verified.
- Evidence: record §5. SQL 095 99/99; full SQL 86 files 4,939 PASS after a clean replay of 200; concurrency 3/3; unit 518/518; lint, typecheck, secret scan clean; synthetic build; browser `recurring-visits` 8/8, regression 70/73 with the 3 load timeouts passing alone. Not run: full non-visual suite, `@visual`, screen reader, CI, hosted.
- PR #111. Hosted: `20261026001000` pushed 2026-10-26 at the owner's instruction (dry run listed only it); read back as in the record §6; dry run now up to date.
- Next: Codex review; owner answers DEC-2026-049; then 6.6b/6.6c or the prepaid slice.

## TRACE-122 review corrections (PR #110), 2026-10-25

- Branch `claude/onboarding-review-fixes`, base `main` `404ea29`, reviewed head `55c39f9` (unchanged when work started). Owner-approved Codex review items 1–6; PR #110 not merged.
- New forward migration `20261025001000` (not pushed; `20261024003000` untouched): column-level grants on `vendor_packages` without `policy_notes` (anon/authenticated cannot read, filter or write it); vendor draft/approval JSON drops legacy notes; `validate_package_promotion` reads named columns; archived packages read-only (row, levels, questions, add-ons) and `vendor_package_archives`; exception window today+1..today+14 Eastern, `recorded_seq`/`sequence`, NOT VALID check. Hashes, values and bound requests unchanged.
- Rollout: push `20261025001000` AFTER the PR #110 deploy lands (the old client selects `policy_notes`/`*`); PR #110 client works on either schema. Deviates from the push-before-merge rule; owner decision.
- Hosted read-only 2026-10-25: history ends at `20261024003000`; 0 exceptions (none out of policy), 0 archives; 4 inactive revisions and 4 drafts hold legacy notes; anon/authenticated can still select the column.
- DEC-2026-048 owner rules recorded; slice brief [PHASE-6-PREPAID-PLANS-BRIEF.md](../../governance/PHASE-6-PREPAID-PLANS-BRIEF.md). Nothing prepaid built.
- Evidence: run 2026-10-25 on this branch: SQL 094 93/93 new (3 consecutive passes after the sequence fix), 093 64/64 (two storage reads via a definer helper); clean replay of 199 migrations; full SQL 85 files 4,841 PASS; `scripts/pricing-concurrency.mjs` 3/3; unit 509/509 (`package-archives` new, `home-size-guide` rewritten); lint, typecheck, secret scan, `git diff --check` clean; synthetic build; full non-visual browser suite 572 tests: 490 passed first, 82 load timeouts (load ~10–30) re-run with 1 worker, 77 passed, last 5 passed alone; new/updated tests in `vendor-prices`, `pricing-approval`, `onboarding-checklist` with axe. Not run: `@visual`, screen reader, hosted migration, CI (pending push).
- Found during verification: exception `sequence` first ordered by `created_at`/UUID, wrong for two writes in one transaction; now `recorded_seq` (identity).
- Local Supabase stack was stopped for the browser runs (`supabase stop`, backup kept).
- Next: Codex review of the corrections; owner merges, then pushes `20261025001000` (dry run first) once the deploy lands.

## Vendor onboarding review fixes (TRACE-122, DEC-2026-047/048), 2026-10-24

- Branch `claude/onboarding-review-fixes` from `main` `404ea29`, uncommitted for review. Owner review items 1, 2, 3, 5, 6 implemented; item 4 (prepaid plans) answered and recorded as DEC-2026-048, not implemented (own slice: checkout, scheduling, payout, refunds, finance review).
- Migration `20261024003000` (additive; copies existing notes only). First cut was numbered `20261024002000`/TRACE-121/SQL 092, which PR #109 (appointments) took and pushed meanwhile; renumbered.
- Notes: kept outside revision content because `package_revision_hash` covers `policy_notes` and requests bind to it. Hosted read-only: 4 lineages carry notes, none on an active revision; the legacy column keeps values on those inactive revisions (API-readable until replaced).
- Exception: evidence `requirement_version = 'exception'`, `evidence_ref = 'Exception: document pending'`, expiring at the end of the follow-up date (Eastern); counts for activation and matching until then; never over a current document; scoped compliance unchanged.
- Evidence: SQL 093 64/64, 083 updated; clean replay; full SQL 84 files 4,748 PASS; unit 498/498; lint, typecheck, secret scan clean; synthetic build; browser `vendor-prices`, `pricing-approval`, `onboarding-checklist` 40/40 (19 re-run after load timeouts). Full non-visual suite and `@visual` not run.
- Owner actions: push `20261024003000` (dry run first) before merge; replace the four live package descriptions that repeat the size guide (replacement draft per package, description only), then archive superseded versions.
- 2026-10-25: PR #110 opened. `20261024003000` pushed to hosted at the owner's instruction (dry run listed only it). Read back: in history; 4 internal-note rows copied; 0 archives, 0 exceptions; both triggers present; commands not executable by anon; no active revision holds notes.
- Next: Codex review; then the prepaid-plan slice (DEC-2026-048 open items first).

## Phase 6.5 appointments: Eastern Time and schedule history (TRACE-121), 2026-10-24

- Branch `claude/phase6-5-appointment-confirmation` in worktree `../mercurius-phase6-5-appointments`, from `origin/main` `0ba710e` (6.4 PR #106 merged; its Codex review still open). PR #109. Record: [PHASE-6-APPOINTMENTS.md](../../governance/PHASE-6-APPOINTMENTS.md).
- Migration `20261024002000` (additive): `job_operations.seq`; `admin_record_appointment` (Eastern wall-time check, stale guard, replay, recorded/changed/kept, keeps preferred date); `job_schedule` readback; `record_job_operation` restated with the generic `appointment` kind retired. Hosted read-only: 0 appointments, 0 scheduled, 0 job operations.
- UI: `AppointmentPanel` on homeowner, vendor and admin job details; `EasternDateTimeField`; one format ("Tue, Nov 3, 2026, 9:00 AM EST").
- Evidence: SQL 092 68/68; clean replay, full SQL 83 files 4,683 PASS; `scripts/appointment-concurrency.mjs` 3/3; unit 495/495; lint, typecheck, secret scan clean; synthetic build; browser `appointments` 8/8; regression 64/65 with `homeowner.spec.ts:23` timing out once under load and passing on reruns. Full non-visual suite, `@visual` and screen reader not run.
- Open: MPS E1 (what makes an appointment confirmed; owner); 6.9 owns reschedule consequences and provider-withdrawal handling of a recorded time; 6.6 owns recurring visit times.
- Hosted: `20261024002000` pushed 2026-10-24 at the owner's instruction (dry run showed only this file). Read back: in history, `seq` present, both functions signed-in only, generic appointment kind refused, 0 job operations; dry run now up to date.
- Next: Codex review of PR #109; CI; merge.

## Next.js 16.4.3 and CI image registry fallback (PR #108), 2026-10-24

- `npm audit --omit=dev` failed CI on `next` 16.0.0–16.4.0 (GHSA-2464-fhr4-w9xw, GHSA-673q-mjm6-r5xr critical; GHSA-p3m5-59mp-jv5r). `next` and `eslint-config-next` pinned to 16.4.3. Evidence: audit 0 vulnerabilities; `npm run check` (unit 468/468, synthetic build); CI backend, lifecycle and application green. Local browser suite did not start under machine load (first `/mds` render ~60 s exceeds the webServer timeout); CI ran it.
- public.ecr.aws refused Supabase image pulls ("toomanyrequests: Data limit exceeded"); CI start retries now alternate public.ecr.aws, ghcr.io, public.ecr.aws. Merged as `b8f1095`; deployed.

## Operators publish prices without the vendor's approval (TRACE-120, DEC-2026-046), 2026-10-24

- Branch `claude/admin-publish-without-vendor-approval` from `main` `66d495e` (independent of PR #106, which holds DEC-2026-045/TRACE-119 and SQL 090). Owner instruction: the admin publishes pricing without the vendor's approval.
- Migration `20261024001000` (additive; no data change): `admin_publish_package_draft` restated from `20261018002000` without the approval gate; returns, records and notifies `vendor_approved`. Send-for-approval, vendor approve/ask-for-changes and history unchanged and optional. Vendor-funded promotion offers keep vendor approval.
- UI: Publish enabled on every open draft; the dialog says whether the vendor approved and shows a pending change request; admin, vendor and email copy updated.
- Evidence: SQL 091 new (080/083/085 refusal assertions removed); clean replay, full SQL 81 files 4,494 PASS; unit 468/468; lint, typecheck, secret scan clean; synthetic build; browser `vendor-prices` + `pricing-approval` 23/23. Full non-visual suite and `@visual` not run.
- 2026-10-24: merged `main` `0675805` (PR #106 and #108); conflicts only in HANDOFF, DECISION-LOG and TRACEABILITY, both entries kept.
- Next: Codex review; owner pushes `20261024001000` (dry run first) before merge.

## Phase 6.4 quotes: itemized proposals and quotes, owner decisions G1–G6 (TRACE-119, DEC-2026-045), 2026-10-23

- Branch `claude/phase6-4-vendor-quote-proposals`, uncommitted for review, fast-forwarded to `main` `66d495e` (PR #105). Record: [PHASE-6-QUOTES.md](../../governance/PHASE-6-QUOTES.md). Decisions: DEC-2026-045 (G1–G6), CFG-015 (thresholds), CFG-005 quote-deposit note, MPS §6.3/§7.5/§9 notes.
- Migration `20261022001000_phase6_quotes.sql` (additive; replaces the unpushed first cut): `request_quote_proposals`, `request_quote_terms` (itemized, tax pending unless confirmed, deposit $0), `request_quote_exceptions`; `vendor_propose_quote`, `admin_send_itemized_quote`, `admin_return_quote_proposal`, `admin_open/close_quote_exception`, `admin_record_quote_review`, `admin_quote_queue`; restated `homeowner_respond_to_quote` (approval needs complete terms, confirmed tax, eligible provider) and `admin_send_quote` (retired); guards make decided quotes and accepted request quote fields immutable on every path.
- UI: vendor itemized estimate (prefilled from the priced selection); admin quote panel and "Quote and payment exceptions" queue; homeowner breakdown with "Tax pending confirmation", Approve only for confirmed terms; Stripe return reads "Waiting for payment confirmation".
- Evidence: clean replay of 195 migrations; SQL 090 118/118, 005/007/023 updated (10/16/44); full SQL 81 files 4,598 PASS; unit 481/481; lint, typecheck, secret scan clean; synthetic build; browser `quote-proposals` 12 tests, `portals`, `homeowner` (see below). Full non-visual suite on a quiet machine 555/556 in 26 min; the one failure (`request.spec.ts:904`, intake add-ons, not touched here) passed 3/3 alone. `@visual`, screen reader and hosted checks not run.
- Machine note: WSL has 5.7 GB; under load the browser suite times out at 5 s/30 s. Never wrap `playwright test` in `timeout`: killing it orphans `next start` on 3103, and the next run silently uses the stale build. Check `ss -ltn | grep 3103` before a run.
- Open: tax authority — no command confirms a quote's tax, so no quote can be approved yet (DEC-2026-015 §4); finance review of quote discount lines in snapshots; Codex review; owner pushes `20261022001000` (dry run first) before merge.
- 2026-10-24: `20261022001000` already on hosted; merged to `main` as PR #106 (`0675805`) at the owner's instruction with CI green; Vercel deployed. Codex review still open.
- Next: Codex review; then 6.5 appointments, or the tax-confirmation slice once the owner/accountant approves tax rules.

## Operators add services to the catalog (TRACE-118, DEC-2026-044), 2026-10-21

- Branch `claude/catalog-add-services` from `main` `60d4f06`. Owner request: no way to add roof and pool services while building vendor profiles. Service Catalog now has "Add service"; the id follows the name and is fixed once added; hiding ("Shown" switch) is how a service is taken away. No delete, no migration.
- Evidence: unit `service-catalog` 10/10; SQL 089 10/10; browser `catalog-cadences` 5/5; full non-visual browser suite 544/544 after re-running sleep-induced timeouts (`request.spec.ts:1060` passed 3/3 alone). `@visual` not run.
- Next: review and merge (client only); then the owner adds Roof Replacement, Roof Repair, Pool Construction, Pool Resurfacing (Outdoor & Exterior) and AC Repair (HVAC & Mechanical) in production, and prices AC Repair for the vendor through Vendor Prices.

## Pricing: packages, vendor approval and promotions (TRACE-112–114, DEC-2026-038/039/040), 2026-10-18

- Branch `claude/pricing-revisions` from `main` `fdfb450`; uncommitted working tree for review. Owner task: the pricing review's copy-ready prompt (slice A, slice B, PR-10). Full record, observed-vs-reported matrix, evidence map, pilot steps and rollout: [PRICING-IMPROVEMENTS.md](../../governance/PRICING-IMPROVEMENTS.md).
- Migrations (not pushed): `20261018001000` (lineage/revisions, price meaning, structured add-ons, rule conditions, `private.price_selection`; finder, request preview, submission and checkout source restated), `20261018002000` (draft content, revision-bound vendor approval, template copy, previews, history, inventory; publish restated), `20261018003000` (funded offers, 7.5% economics, reservations; not wired to checkout).
- Decisions: DEC-2026-038 promotional commission 7.5% (approved; CFG-005, MPS §7.2/7.6 and AGENTS.md note the exception); DEC-2026-039 vendor approval and price meaning (owner instruction; supersedes DEC-2026-035's ungated publish and same-cadence refusal); DEC-2026-040 legacy live packages (proposed).
- Evidence: SQL 082 61/61, 083 85/85, 084 61/61, 080 52/52 (updated for approval), 066 68/68 (two assertions strip new keys), 063 65/65; full SQL 4230 tests with only the known 003 local-data failure; `scripts/pricing-concurrency.mjs` passed 3 consecutive runs; unit 437/437; lint and typecheck clean; synthetic build; browser full non-visual suite 519/519 (`pricing-approval` 9 new, `vendor-prices` 9 updated); `@visual` not run.
- Hosted read-only aggregates: 14 active packages; none with overlapping rules, add-ons or same-name conflicts; 6 published from drafts without vendor approval, 8 vendor-authored; none with recorded vendor approval.
- 2026-10-19 (TRACE-115, DEC-2026-041 owner answers): source comparison (§1 renumbered by source item); four source fixes; decisions 1–7 implemented in new migrations `20261018004000` (corrections via vendor approval, suspension, legacy approval evidence, unlinked-vendor email, same-name guard) and `20261018005000` (add-on checkout, promotional commission/subsidy in the money path, refund reversal, release/restore, first booking, promotions gate closed), plus `20261018001000` edited for unmatched answers. Evidence: SQL 085/086 new, full SQL 4331 with only the 003 local failure, concurrency 3/3, unit 447/447; browser 525/525.
- Open: how a homeowner applies an offer (owner); two-person finance review of `20261018005000` before the promotions gate opens; scheduling the unpaid-terms sweep; production replacement drafts for the six packages; Codex review.
- Next: Codex review; owner pushes the five migrations (dry run first) before merge. Continuation notes: [PRICING-CONTINUATION.md](PRICING-CONTINUATION.md).
- 2026-10-20 (TRACE-116, DEC-2026-042, owner directions): explicit offer selection and code entry on the request review; reservation with the submission; homeowner replace/remove/confirm on the request; `money_source` refuses an unconfirmed change; matching bound to the priced package, level and revision (add-ons kept, recurring visits too); add-ons without an offering refused; cleanup exactly once under checkout's locks; retried in-app sends reuse an unread notice. New migration `20261018006000`, SQL 087, review package [PRICING-FINANCE-REVIEW.md](../../governance/PRICING-FINANCE-REVIEW.md), runbook [PRICING-ROLLOUT.md](../../governance/PRICING-ROLLOUT.md), inactive schedule template `scripts/install-promotion-sweep.sql`. Hosted read-only: six migrations pending, 0 cron jobs, 0 money authorities. Open: second finance reviewer; CFG-007 replacement for bound bookings; all production steps (owner).
- 2026-10-20 pre-PR audit: clean replay on the isolated stack and full SQL/concurrency evidence; fixes (finance subsidy display, offers outage states, regenerated types, sign-off fingerprint `scripts/promotion-money-fingerprint.sql`) and open items in [PRICING-CONTINUATION.md](PRICING-CONTINUATION.md) "Pre-PR audit". All 14 active production vendors are unlinked.

## Production deploy and automatic deploys from main (DEC-2026-037), 2026-10-16

- Hosted migrations verified current: `20261016002000` and `20261016003000` applied (draft commands present; 10 services offer every two months); dry run reports nothing pending.
- Production had been on `dpl_9wD5Yx2SqxkQvznMi8FTMhbDEjfJ` (`283cfe5`, 2026-10-05). Deployed `main` `a245a99` from a clean `git archive` (no env file uploaded) as `dpl_AZEyDTVU95PoyFyzdKRbaTyRHYfS` (READY, 76 pages), promoted 2026-10-17 02:0x UTC; `www` and apex inspect to it, `www` 200, apex 308 → `www`. Rollback: promote `dpl_9wD5Yx2SqxkQvznMi8FTMhbDEjfJ`.
- Cause of the drift: `vercel.json` `git.deploymentEnabled: false` (since 2026-09-04) although the repo was connected with production branch `main`. Branch `claude/auto-deploy-main` sets `{ "main": true, "**": false }`, adds the AGENTS.md release rule and a PR template. Previews stay off: the Preview environment holds production Supabase and email keys.
- Next: merge; confirm the merge itself deploys to production; then catalog work.

## Recurring cadences on routine-maintenance services (TRACE-111, DEC-2026-036), 2026-10-16

- Branch `claude/recurring-cadences`, stacked on `claude/admin-price-drafts` (PR #98). Owner request: vendors can price weekly, every two weeks, monthly and every two months; owner delegated which services.
- Migration `20261016003000`: adds cadences to 12 catalog services (list in the migration header and DEC-2026-036), merged and idempotent; no removals, defaults or prices changed. `seed.sql` matches (seed runs after migrations, so a local reset would otherwise lose them). Local catalog matched production before the change.
- Catalog editor: saves cadences recurring-first, then one-time; field labels now wrap their controls (axe `label` was failing on the existing fields).
- Evidence: SQL 081 19/19; full SQL 4022 with only the known 003 local-data failure; second run of the migration updates 0 rows; `npm run check` (unit 420/420, synthetic build); browser `catalog-cadences` 2/2.
- Next: review; merge after PR #98; owner pushes `20261016002000` then `20261016003000`.

## Operator draft prices and "every two months" (TRACE-110, DEC-2026-035), 2026-10-16

- Branch `claude/admin-price-drafts`, stacked on `claude/admin-vendor-pricing` (PR #97, `195bee0`). Owner request: an admin way to add a price for a specific vendor, saved as a draft first; monthly and every-two-months options. Owner choices: a new `every-two-months` cadence (`bi-monthly` stays every two weeks); the admin publishes the draft (reason; vendor notified).
- Migration `20261016002000`: cadence constraints widened; guardrail (monthly reference), request preview and submission accept `every-two-months` (the two request functions are restated in full from the applied state; only the cadence list changed); private `operator_package_drafts`; `admin_save_package_draft`, `admin_package_drafts`, `admin_discard_package_draft`, `admin_publish_package_draft` (creates a custom fixed package, one tier per cadence; refused while an active package for the service has the same cadence; price history + vendor `pricing` notice).
- UI: "Add a price" + Draft prices on `/admin/vendor-prices` and the vendor page; Publish price dialog; catalog "Cadences offered"; every-two-months label/suffix on vendor, customer and admin surfaces; `/services` and `/pricing` now say every two weeks for `bi-monthly`; history lines no longer repeat a cadence-named tier ("Monthly (Monthly)").
- Evidence: SQL 080 51/51; full SQL 4003 with only the known 003 local-data failure; `npm run check` (secrets, lint, typecheck, unit 420/420, synthetic build); browser `vendor-prices` 9/9 (3 new); full non-visual browser suite 507/507; vendor-page specs re-run after the default drafts stub.
- Open: no catalog service offers every two months until an operator ticks it in Service Catalog; the legacy visit generator schedules weekly/monthly only (pre-existing); hosted migration not pushed.
- Next: owner review; Codex review; merge after PR #97; owner pushes `20261016002000`.

## Operator vendor price corrections (TRACE-109, DEC-2026-034), 2026-10-15

- Branch `claude/admin-vendor-pricing` from `main` `81d7674`. Owner request: admins set or review vendor prices. Owner choices: an all-vendors price view, operator edits of custom packages, correction from the Package Reviews queue; reason and audit record required; vendor notified only (no acceptance).
- Migration `20261016001000`: `admin_correct_package_prices` (operator; tier, add-on and deposit prices only; all or nothing; refused on a stale package or price read; custom guardrail via the existing triggers, template packages re-evaluated against template ranges; a correction is not an approval), private history, `admin_package_price_corrections`, `vendor_my_package_price_corrections` (no operator identity), vendor `pricing` notification.
- UI: `/admin/vendor-prices` (sidebar "Vendor Prices"); vendor page "Vendor prices" card with history; Correct prices in Package Reviews (tiers and deposit); the managed-template editor is read-only for operators on the vendor page; vendor "Price changes by Mercurius" panel on `/vendor/packages` and `/vendor/pricing`.
- Evidence: SQL 079 43/43 (stable over 3 runs); full SQL 3952 with only the known 003 local-data failure; `npm run check` (secrets, lint, typecheck, unit 407/407, synthetic build); browser `vendor-prices` 6/6 plus legacy-provider-review, onboarding-checklist, vendor-readiness, existing-provider-access, portals (65/65 together).
- Open: direct admin writes to package tables are still allowed by RLS (only the UI routes through the command); add-on prices are corrected from Vendor Prices, not the queue; template activation still writes the template's suggested prices without a reason; managed-template `needs_review` is still set by the vendor's browser (pre-existing).
- Hosted: `20261016001000` pushed 2026-10-15 at the owner's instruction (the only pending migration; dry run first). Read back: in hosted history; the three functions exist, signed-in only (not anon); history table has RLS, no signed-in read, 0 rows. Additive; the live site does not call it until PR #97 is deployed.
- Next: owner review; Codex review of PR #97; merge; deploy. Numbering: PR #96 holds DEC-2026-032/033 and TRACE-108.

## Closed applications hidden from the queue (TRACE-108, DEC-2026-032/033), 2026-10-15

- Branch `claude/applications-hide-closed` from `main` `34a4bc9`. Owner request: rejected applications stayed on `/admin/applications` indefinitely. The queue now defaults to "Open applications" (Rejected and Abandoned hidden), with "All, including closed", per-state filters and a "Show closed applications" link. Nothing is deleted; documents keep CFG-011's 90-day retention. The table's scroll region is focusable and named (axe `scrollable-region-focusable` when no rows show).
- DEC-2026-033 is PROPOSED, drafted at the owner's request: applicant details erased 3 years after closure, de-identified closure and retention record deleted at 7 years, holds pause both. Owner (and counsel) review before any implementation slice.
- Evidence: unit 394/394 (`application-queue-state` 3 new), typecheck, lint, secret scan, synthetic build, browser applications-page suites 144/144 (`application-retention` 2 new, reject test extended).
- Numbering: PR #95 holds DEC-2026-031; renumber on merge if needed.
- Next: owner review; merge and deploy (client only, no migration).

## Required vendor application fields (TRACE-105, DEC-2026-031), 2026-10-14

- Branch `claude/application-required-fields`, stacked on `claude/review-operator-upload` (PR #94, merged); renumbered 2026-10-15 from DEC-2026-030 to DEC-2026-031 when merging main. Owner decision: require more application fields; insurance (policy number and documents) and all documents stay optional so uninsured vendors can still apply.
- `/vendors/apply` and `/api/vendor-applications` now require last name, business address (new field; previously sent empty), at least one Lee County service area and a license or business tax receipt number. Insurance policy number optional ("if insured"). No migration.
- Evidence: secret scan, lint, typecheck, unit 387/387 (five refusal cases, one uninsured acceptance), synthetic build, browser `vendor-service-areas` + `vendor-readiness` + `application-retention` + `existing-provider-access` 40/40 (new step-blocking test with axe).
- Open: the vendor-page prefill does not copy the new address (the application queue shows it).

## Operator document upload under review (TRACE-105, DEC-2026-030), 2026-10-14

- Branch `claude/review-operator-upload` from `main` `adca693`. Owner report: applicants can submit `/vendors/apply` with no documents, and the vendor page offered no upload during review (operator upload was limited to active/suspended and the eight legacy reviews), so emailed license, tax receipt and insurance documents could not satisfy checklist items 4/5.
- Migration `20261015001000`: `private.vendor_renewal_submitter` lets an operator upload for a provider in `review`; `vendor_renewal_document_overview.operator_upload` is true in review. The provider still submits only while active/suspended; rejected/unknown refused. The upload awaits review until an operator records item 4 or 5 from it (unchanged command).
- UI: the vendor page section is "Uploaded documents"; License is labeled "License or business tax receipt" (standard v1 item 4); no new document type.
- Evidence: SQL 078 19/19, 040 84/84 (operator-in-review assertion flipped), 074 60/60, 073 46/46, 057 49/49, 058 62/62, 039 44/44, each with the migration applied inside the rolled-back test transaction (the local stack holds an unrelated `20261013001000` not on this branch, so `migration up` was refused; history left untouched). The first run caught a NULL guard that let an operator upload without onboarding; fixed with `is not distinct from`. Secret scan, lint, typecheck, unit 381/381, synthetic build, browser renewal-documents + renewal-retention + legacy-provider-review + onboarding-checklist + evidence-renewal 60/60.
- Next: Codex review; merge; deploy; owner pushes `20261015001000`. Second slice (owner decision 2026-10-14): `/vendors/apply` makes more fields required (last name, address, service areas, license/insurance numbers) and keeps documents optional.
- Renumbered 2026-10-15 when merging main: main took DEC-2026-029, migration `20261014001000` (`invitation_open_link`, already applied on hosted) and SQL 076/077, so this slice is now DEC-2026-030, `20261015001000` and SQL 078. No function overlap with main's migrations.

## Bind a provider's account while suspended (TRACE-105, DEC-2026-028), 2026-10-05

- Branch `claude/bind-while-suspended` from `main` `f9a02a3`. Owner report: J & M All Purpose was activated before its accepted invitation was bound (`no_account`, no vendor role) and no bind control appeared. Cause: both bind commands and the panel accepted only `review`, and nothing returns an active provider to review.
- Migration `20261005001000`: `vendor_link_existing_account` and `vendor_bind_invited_account` also accept `suspended`; `active` is refused with "Suspend the provider before binding an account"; otherwise unchanged. Repair path: Suspend → Bind accepted account → Activate (re-checks the checklist, grants the role).
- UI: the provider account panel explains the repair on an active unbound provider and offers binding while suspended.
- Evidence: SQL 075 18/18, 034 80/80, 037 72/72; full SQL 3841 ok + the known 003 local-data failure; `npm run check` pass; synthetic build, browser `invitation-binding` + `onboarding-checklist` 29/29, `account-linking` 17/17.
- Recorded: PR #88 merged as `283cfe5`; deployed 2026-10-05 from a clean `git archive` of `283cfe5` with `vercel deploy --prod --skip-domain` as `dpl_9wD5Yx2SqxkQvznMi8FTMhbDEjfJ` (READY, 73 pages, no build errors) and promoted 23:17:31 UTC; `www` and apex inspect to it, `www` 200, apex 308 → `www`. Rollback: promote `dpl_5oU5YMQiYbht5uWRo7R4jRuUhHPs`. Owner then pushed `20261005001000` and reports the J & M repair (Suspend → Bind → Activate) worked; not independently verified here.
- Open: Codex review of PR #88; J & M evidence concerns (item 9 "Test", license/insurance file labels) and profile services/coverage from the application, per Grokbot's review.

## Provider service-area map (TRACE-105), 2026-10-05

- Branch `claude/provider-service-area-map` from `main` `955a485`. Owner request: show the Service Area as a map instead of a ZIP list. A drawn Lee County SVG (`ServiceAreaMap`) shades the provider's served ZIPs; the community/ZIP list moved behind a "See ZIP codes by community" disclosure. Google Maps not used (no key, billing, or third-party script). Shapes are 2020 Census ZCTA boundaries from TIGERweb, generated by `scripts/generate-lee-zip-map.mjs` into `src/lib/leeZipMap.ts` (35 of 48 allowlist ZIPs; PO-box ZIPs have no boundary and appear only in the list). The allowlist stays authoritative; no data or schema change. Owner may roll back if the look is not preferred.
- Evidence: `npm run check` (secrets, lint, typecheck, unit 381/381, build); browser `provider-service-area` 9/9 (320/1440 px, axe on main, broad-coverage and PO-box-only cases).

## Public provider service area (TRACE-105), 2026-10-05

- Branch `claude/provider-service-area` from `main` `d6e1db5`. Owner report: the public profile's Service Area card showed fixed text ("Southwest Florida", "Coverage is confirmed for your service address") for every provider. It now lists the provider's `contractor_service_zips` grouped by community from active `coverage_areas` (ZIPs outside the allowlist are dropped), "Service area not listed yet" when none, and "Service area unavailable" on a failed read. Client only; both tables were already publicly readable.
- Evidence: typecheck, lint, unit 379/379 (`publicServiceAreas`), synthetic build, browser `provider-service-area` 4/4 (320/1440 px, axe on main).
- Recorded: PR #85 deployed 2026-10-05 02:50 UTC as `dpl_8A1Ckm6ojDBN99QQ8d8wNuLfn9kT` (main `d6e1db5`, clean `git archive`, source 944/945 identical); owner pushed `20261003001000` and `20261004001000` (hosted history verified); P & P activated by the owner through the legacy review.

## Legacy provider review without an application (TRACE-105, DEC-2026-027), 2026-10-04

- Branch `claude/legacy-provider-review` from `main` `33679c0`. Owner decision DEC-2026-027: the eight listed legacy providers (full list confirmed) start review without `/vendors/apply`; everyone else applies.
- Migration `20261004001000`: closed list recorded once by exact name (access-managed, no onboarding; a NOTICE reports the count); `r0_start_legacy_provider_review` writes a marked operator application record from the profile and confirmed contact and opens review revision 1 (no new-application notice or owner-notification record); `r0_legacy_review_status`; the existing operator document upload also works while a legacy review is open, since license/insurance evidence must be an application or uploaded document. Checklist, activation and listing unchanged.
- UI: vendor page "Start legacy review" panel (reason required) where the checklist said "not under onboarding review"; the document panel follows the server's `operator_upload`.
- Evidence: SQL 074 60/60, 073 46/46, full SQL 3818 ok + the known 003 local-data failure; typecheck, lint, unit 377/377, synthetic build, browser legacy-provider-review + onboarding-checklist + existing-provider-access + onboarding-intake 33/33. Found, not fixed: vendor-page Visibility switches have no accessible name (axe `button-name`).
- Production, 2026-10-05 00:42 UTC: `main` `33679c0` (PRs #80–#84) deployed from a clean `git archive` (source 938/939 identical; `.gitignore` excluded) as `dpl_H4gRC39NAuaBbZ9Zc2vtXgd2Rjby` and promoted; `www` serves it. Rollback: promote `dpl_EiFw54cToP3hHqo1H4EfxEq5eQhP`. Hosted migrations `20261003001000` and `20261004001000` pending the owner's `supabase db push --linked`.
- Next: Codex review; merge; deploy; owner pushes both migrations and confirms "8 of 8"; per provider: Start legacy review → upload license and insurance → record nine items → Activate → Active on platform, Marketing enabled, Publish.

## Onboarding review for access-bound existing providers (TRACE-105), 2026-10-03

- Branch `claude/existing-provider-onboarding` from `main` `9a05b66`. Owner report: P & P Cleaning Solutions was bound through Existing Provider Access and set up its profile, but no screen could approve it. Access-managed providers lost legacy `is_active` eligibility (R0.5), and TRACE-065 refuses review for an existing provider, so no onboarding row, checklist or activation was reachable (the R0.5 open follow-up "compliance path for access-managed providers").
- Owner decision 2026-10-03: close it with a **real application**. Migration `20261003001000`: `r0_start_existing_provider_review` (operator; application email = current confirmed contact = bound, confirmed account; reviewed access binding; no live attempt, onboarding or exclusion; latest version) links the application to the existing record and opens review revision 1. A trigger stops TRACE-065 from creating a second provider for such an application. `vendor_onboarding_intake_status` adds `existing_provider`. Checklist, evidence, activation (records `inherited_link`; the binding's vendor role stays) and listing are unchanged.
- UI: `/admin/applications` shows "Start review for existing provider" with the blocking reason; account-linking and invitation panels are hidden for it. The access panel now says "account bound" on an accepted attempt that was bound.
- Evidence: SQL 073 46/46 (migration + test, one rolled-back transaction); related suites 032/036/037/039/040/051/072 pass; full suite 3758 ok, 1 failure in 003 (escalation count 8 vs 2) that also fails without this migration (local admin data). Typecheck, lint, unit 365/365, synthetic build, browser onboarding-intake + existing-provider-access + onboarding-checklist 29/29. Not run: hosted migration (needs owner authorization), `@visual`.
- Next: Codex review; owner authorizes the hosted migration; P & P submits `/vendors/apply` from the confirmed contact address with license/insurance documents; operator starts review, records the nine items, activates; confirm `marketing_enabled` and content for the listing.

## Vendor application services from the catalog (TRACE-105), 2026-10-02

- Branch `claude/vendor-application-prefill` from `main` `46ae6ae` (independent of the password-reset branch). Owner decision 2026-10-02: applicants choose services from the live catalog (at least one required), plus an optional "Other" with a description, reviewed later for catalog additions.
- `/vendors/apply`: primary category = active `service_categories` (replaces 24 hard-coded categories); services = active `services_catalog` grouped by category, primary first; "Other" opens a required description (150 chars). `vendor_applications.services` stores catalog ids plus one `Other: …` entry; no migration. The route refuses choices outside the active catalog (400). The admin queue shows catalog names; the vendor-page prefill matches by id, then name (legacy rows).
- Evidence: typecheck, lint, unit 375/375, synthetic build, browser `vendor-service-areas` + `vendor-readiness` + `existing-provider-access` + `application-retention` 39/39 (earlier 22/22 for the prefill ran on a stale build; rerun here on the new build). Not run: hosted submission, `@visual`.
- Open: "Other" descriptions have no review report yet (read from the admin queue); applications submitted before this keep free-text names.

## Vendor profile prefill from the application (TRACE-105), 2026-10-02

- Owner report: after "Start onboarding review", `/admin/vendors/[id]` showed only the business name. Cause: `vendor_start_onboarding_review` (migration `20260911001000`) inserts the contractor with `name` only.
- Fix (client only, no migration or hosted write): the vendor page reads the linked application and fills empty bio, website, years, email, phone, catalog services (exact name match) and ZIPs (service-area communities → `coverage_areas.city`). Values already on the profile are not changed. Nothing is saved until Publish. Credentials are not turned into badges. A notice lists filled fields and services with no catalog match. `serviceAreaCommunities` moved from the test into `src/lib/vendorServiceAreas.ts`.
- Evidence: typecheck, lint, unit 368/368 (new `vendor-application-prefill` 3/3), browser `vendor-readiness` + `existing-provider-access` 22/22. Not run: manual check on a real application.
- Open for Codex: whether the review-start function should also copy these fields server-side; free-text application services that don't match a catalog name still need selecting by hand.

## Vendor password reset and access routing (TRACE-105), 2026-10-01

- Branch `claude/vendor-password-reset` from `main` `46ae6ae`. Cause: two provider invites (TDJ Construction, All Surface) clicked after the 3-hour link lifetime; the fallback reset email used `{{ .ConfirmationURL }}` (PKCE, same-browser only, spent by any GET), so it confirmed the accounts but showed "expired", and later invites were refused `email_exists`.
- Hosted change (owner-approved): Auth recovery template now links to `/set-password?token_hash=…&type=recovery`; read back identical. Source in `supabase/templates/password-recovery.html`. Owner-approved recovery emails sent to both accounts; both then bound via existing-account access.
- Code: `/forgot-password?for=vendor` (vendor badge, back to `/login/vendor`); vendor sign-in, expired provider links and `/invitation` sign-in route to the vendor pages. Evidence: lint, typecheck, synthetic build, `invitations` + `existing-provider-access` specs 18/18.
- Open: the 3-hour invite lifetime (owner decision 2026-09-13); `/set-password` still verifies on page load (JS-running scanners can spend a link); the admin panel does not show the account ID after an `email_exists` refusal.

## R0 public cutover: mercuriusmarketplace.com live (TRACE-105), 2026-10-01

- Release `fa633f7` (PR #79 merge; CI 36854980590 attempt 2) → `dpl_EiFw54cToP3hHqo1H4EfxEq5eQhP`, source 927/927 identical, promoted 11:59:17 UTC. Edge functions byte-identical to the release; no migration since `7591134`. [Results](../../governance/R0-RELEASE-CANDIDATE.md#public-cutover-2026-10-01).
- Found unrecorded: three `469112e` builds (01:34–02:11 UTC) and R4–R8 already applied (values read back in the report).
- Pre-cutover on the release: T1, T2, T3, T4, T6, T7 PASS; T5 waived by owner.
- Cutover 12:33:50–12:33:52 UTC: both domains moved from `mercurius-landing-page`; `www` canonical, apex 308. DNS unchanged (GoDaddy). R9 at 12:34:47–58 UTC: Auth Site URL/allow-list and `SITE_URL`/`MERCURIUS_INVITATION_SITE_ORIGIN` → `https://www.mercuriusmarketplace.com`.
- Final domain: HTTPS/redirects, light-only, homeowner signup, vendor application/private upload/notification, booking/checkout denial, discovery PASS. **Outstanding:** synthetic invitation/password setup/login on `www` (owner sends to `+r0access3`).
- **R0 publicly live by owner go-ahead**; DEC-2026-025 reaffirmed; G2 (keep rehearsal until ~2026-10-08, then delete) and G5 (current emails) approved. Payments/transactions disabled; real invitations sent: 0.
- Next: the `www` invitation check; test-data cleanup (deletes refused by session policy; needs owner authorization); delete rehearsal project ~2026-10-08; decide on the public `vercel.app` alias; Codex review of this record.


## R0.5 step 2: upload configuration and legacy checkout closure (TRACE-105), 2026-09-30

- Release `759113496fd37ebfefb5e1da42ba640580ab7bdb` (PR #75; CI 36782043110), used from a clean detached worktree. Docs branch `codex/r0-rollout-step2`. [Results](../../governance/R0-RELEASE-CANDIDATE.md#step-2-results-2026-09-30-upload-configuration-and-checkout-closure).
- R1 upload configuration **PASS (config only)**: `VENDOR_UPLOAD_HMAC_SECRET` (64 chars, sensitive) and `VENDOR_UPLOAD_HMAC_VERSION=v1` added to Vercel `mercurius-marketplace-next` Production only. Other Vercel values not re-entered. Hosted upload unproven until T1 after R2 (B1 open until then).
- R3 checkout closure **PASS**: `create-checkout` v12, `checkout-request` v17, source byte-identical to the release; `MERCURIUS_MONEY_MODE` absent; temporary signed-in synthetic user → 6/6 `MONEY_NOT_ACTIVATED`; 0 checkout attempts, invoice/request counts unchanged; test user and its loyalty row removed. B2 closed.
- Unchanged: Vercel deployment `735df91` (not deployed/promoted), domains, DNS, Auth, SMTP, `vendor-invite`, invitations (0 sent), transactions disabled.
- R2: `dpl_B2ykDprcTQm75GZUFAvCu2jN3AUR` built from `7591134` (source identical), **not promoted**; public alias still `735df91`. Owner found non-Lee service areas (Naples, Punta Gorda) in `/vendors/apply` → PR #77 (`codex/r0-lee-county-service-areas`).
- Next: Codex reviews #76 and #77; merge #77; redeploy R2 from the new merge SHA, owner promotes, live checks on the alias (resolves B3); then T1 upload proof.

## R0.5 recruiting release: production verified, light-only built, hosted rollout prepared (TRACE-105)

- Base `main` `5df97a2`; branch `codex/r0-light-only-release`; code commit `cfdcf49` (light-only, DEC-2026-026; two homepage light-contrast fixes). Final release SHA = the reviewed merge into `main`; record it before R1. [Report](../../governance/R0-RELEASE-CANDIDATE.md): verified state, rollout package R1–R9, tests T1–T7, DNS/cutover D1–D3, running checklist, go/no-go G1–G7.
- Production, verified read-only 2026-09-30 (supersedes "nothing changed" below): 178/178 migrations, 0 pending (14 repaired + 81 pushed after `20260731172714`); restore point = daily backup 2026-09-30 10:17 UTC; 11 exclusions + 8 contacts at 18:22 UTC; `@mercurius.com` admins removed (their deletion cascaded 1 older service request); 0 listable/matchable providers; 0 access attempts. Push/dry-run logs were reported, not re-read. Unchanged: `vendor-invite` v11, Auth, SMTP, Vercel `735df91`, domain on `mercurius-landing-page`.
- Blockers: B1 Vercel lacks `VENDOR_UPLOAD_HMAC_*`; B2 legacy `create-checkout`/`checkout-request` (August builds) create Stripe sessions without the R0 admission gate → redeploy from release (money mode unset); B3 stale `735df91` publicly reachable on `mercurius-marketplace-next.vercel.app`; B4 hosted tests not run.
- DNS: GoDaddy authoritative; apex/www already match Vercel's recommended values → cutover is a Vercel project reassignment only (canonical `www`, apex 308).
- No external write was made in this session (only read-only checks were authorized). Real invitations sent: 0. Rehearsal project still running; deletion waits on G2 (pre-push state retention; backup rotates ~2026-10-08).
- Next: Codex reviews the branch; Josh authorizes G1 (R1–R3), then R4–R8, T1–T7, then cutover.

## R0.5 release candidate: existing-provider access implemented (TRACE-105); for Codex review

- Base: `main` `a88da4f` (R0.4 #72 merged). Branch `codex/r0-release-candidate`. Migration `20260930001000` (owner-confirmed contacts, access invitations with TRACE-063 protections, reviewed binding with vendor role per DEC-2026-024, legacy eligibility closed for access-managed providers). [Report](../../governance/R0-RELEASE-CANDIDATE.md).
- Evidence: SQL 072 128/128; full SQL 3710 + 071 update; local e2e 31/31 (`scripts/r0-existing-provider-access.mjs`); Edge 20/20; unit 352/352; browser specs 40/40; build.
- Hosted production: nothing changed. Rehearsal done on restored project `bykrrbasvjpuljnrkwdo` (delete after rollout): 14 migrations already present in production need a history repair, 81 apply; production contractor update-scope trigger never enforces — fixed by `20260930002000`. Resend verified by owner; test send accepted. Next: owner approval for the production push.
- Owner: Aristotle disposition, `@mercurius.com` admins, DEC-2026-025 exception at go/no-go. Real invitations sent: 0.

## R0.4 vendor/operator readiness implemented (TRACE-104); for Codex review

- Base: `main` `80a9aa6` (R0.1 #69, R0.2 #70 merged) merged into R0.3 head `3b2c7f6` (#71 open) as `ac8a502`; branch `codex/r0-vendor-readiness`. PR to `main` shows R0.3's diff until #71 merges.
- Migration `20260929003000`: owner-notification delivery ledger (trigger-created with the application; claim/record/resend/acknowledge), invitation attention, listing rule + operator exclusions (also leave matching), public projection, cleanup inventory, vendor listing readback. `/admin/recruiting`, vendor recruiting notice/listing card, owner-confirmed contacts. [Report](../../governance/R0-VENDOR-READINESS.md).
- Evidence and R0.5 checklist are in the report. Owner: name a backup admin or record an exception (conflict with the R0 gate). Not built: trial-admission operator UI (D9).
- Next: Codex reviews D1–D10; R0.5 hosted rehearsal. No hosted action taken.

## R0.3 early-access experience implemented (TRACE-103); PR #71 open

- Branch `codex/r0-early-access-ui` from PR #70 head `1965383` merged with PR #69 head `6c20314` (`791e1c9`). Public CTAs lead to `/early-access`; waiting/invited/closed account states; `/request` and checkout closed for unadmitted accounts; new read-only `r0_my_trial_access()` (migration `20260929002000`). [Report](../../governance/R0-EXPERIENCE.md).
- Evidence: SQL 070 17/17 (rolled back on the integration stack); unit 331/331; typecheck, lint, secret scan, synthetic build; browser non-visual 401/401. Not run: `@visual`, CI, full SQL/reset, human screen reader and real zoom.
- The transitive `undici`/`ip-address` refresh was later committed as `3b2c7f6`. First CI run failed in database start (runner infrastructure), not a test.
- Next: Codex reviews D1–D11; human accessibility pass; regenerate `@visual` baselines. No deployment or activation.

## R0.2 main integration — 2026-09-29

- Branch `codex/r0-interest-main` = `codex/r0-admission-main` + merge of #67 head `2c2e697` (R0.2 incl. review fix `219e85b`) + evidence docs. No R0.2 source change; migration `20260929001000` applies after 6.3 and R0.1.
- Throwaway stack 5652x after blank reset: full SQL 3491/3491 (60 files), 069 164/164; security advisor no issues; interest concurrency PASS (first local run); 6.3 matching 11/11; request 32/32; Phase 5 concurrency PASS; unit 320/320; typecheck/lint/secrets; build per [report](../../governance/R0-INTEREST.md#main-integration--2026-09-29-trace-102).
- Merge order: experience docs PR → R0.1 PR → R0.2 PR, each to `main` with merge commits. Next: Codex review. Open: CI, route/Edge/browser integration, email, double opt-in, expansion retention, hosted. R0.3 not started.

## R0.1 main integration — 2026-09-29

- PRs #66/#67 merged into already-merged stack branches, so R0.1/R0.2 never reached `main`. Branch `codex/r0-admission-main` = `main` `9cc4295` + experience docs `8fcf303` + merge of #66 head `7e582e6` + integration fix. R0.1 checkout migration renamed `20260929000500` (collided with 6.3's `20260929000000`); request script fixture admits the provider-homeowner and `tree-trimming`.
- Throwaway stack 5652x: full SQL 3327/3327 (59 files) incl. 067 and 068; migration replay 12/12; request script 32/32; 6.3 matching 11/11; concurrency PASS; unit 299/299; typecheck/lint/secrets. [Report](../../governance/R0-ADMISSION.md#main-integration--2026-09-29-trace-101).
- Next: Codex reviews R0.1 PR; R0.2 integration (`codex/r0-interest-main`) is stacked on it. Open: CI, Edge/browser, independent review, hosted. No R0.3 or hosted action.

## R0 early-access design checkpoint — 2026-09-29

- On branch `codex/r0-experience` from `9cc4295`, Josh's approved 2026-09-28 [homeowner experience](../../governance/HOMEOWNER-EARLY-ACCESS-EXPERIENCE.md) is in governance with [route/state reconciliation](../../governance/HOMEOWNER-EARLY-ACCESS-RECONCILIATION.md), TRACE-100/103 links, and MDS/roadmap references. Documentation only; Phase 6 branch and code remain untouched.
- Next bounded implementation remains R0.1 / TRACE-101 default-closed request and checkout authorization, before R0.2 interest storage and R0.3 public route work. External activation remains gated.

## R0.2 local checkpoint — 2026-09-28

- Branch `codex/r0-interest` stacked on R0.1 `5e31d55` (which fixes an `e7ccb07` regression that refused inactive/waitlist cells as uninvited; SQL 063 65/65, 068 27/27, full 3270/3270). R0.1 CI failures were public.ecr.aws image-pull rate limits, not code.
- R0.2/TRACE-102: private interest/consent/suppression/retention records and service-key, verified-account and operator commands; three public routes. Evidence and open decisions: [R0-INTEREST.md](../../governance/R0-INTEREST.md). Host memory was exhausted, so tests ran in rolled-back transactions on the existing R0 stack (5642x), which is unchanged.
- Open: companion early-access experience artifact (requested from owner), blank-reset replay, advisors, CI, concurrency/route integration, email delivery, double opt-in and expansion-retention decisions. No external action.

## R0.1 local checkpoint — 2026-09-28

- Branch `codex/r0-admission` stacked on R0 authority commit `87baae7`, isolated from Phase 6. Migration `20260928232242` defaults request/checkout admission closed; owner clarification DEC-2026-023 blocks every new checkout after revocation.
- Isolated Supabase stack (ports 5642x): migration applied. `e7ccb07` regressed SQL 063 (inactive/waitlist cells refused as uninvited); fixed so inactive cells gate only with admission history. SQL 068 27/27, full 58-file suite 3270/3270, security advisor no issues at `e7ccb07`. No shared Phase 6 database reset.
- Open: independent code review, direct Edge/browser and concurrency proof, CI, operator provisioning, already-issued Stripe session expiration for R1, hosted migration. R0.2 interest/consent follows reviewed R0.1; no external activation.

## R0 authority checkpoint — 2026-09-28

- Branch `codex/r0-launch-authority` from remote main `37d212e`, isolated from open Phase 6 PR #64. Founder-approved R0/R1/R2 decision is recorded as DEC-2026-022/CFG-014, with R0.0–R0.5 in the roadmap and TRACE-100–105.
- Read-only recheck: Vercel latest production deployment `735df91` (2026-09-04); hosted Mercurius Supabase migration latest `20260731172714` (83 entries); `vercel.json` disables Git deploy. The dated hosted rollout plan must be recalculated.
- Open: companion early-access design, Founding Vendor and Credits source files are absent from this checkout; exact copy/mechanics need reconciliation. R0.1 default-closed request/checkout gate is the next bounded code slice. No hosted mutation, deployment, domain move or transaction activation.


## Current checkpoint — 6.3 implemented (TRACE-099); awaiting Codex review

- Branch `codex/phase6-matching-offers`, stacked on `63f1537` (PR #62, unreviewed) by owner instruction.
  Presentation helper `offerStatus.ts`; homeowner offer/consent/exhaustion states; vendor confirmed,
  read-back accept/decline with ET deadline. Migration `20260929000000` repairs the vendor write-scope
  trigger (definer bypass let offered/assigned vendors rewrite homeowner address/ZIP). [Report](../../governance/PHASE-6-MATCHING.md).
- Evidence: SQL 067 54/54 (red check 5 fails pre-repair); full SQL and isolated clean reset 3298/58;
  scripts 11/11 (6.3), 32/32 (6.1), 62/62 (TRACE-097); unit 299/299; browser 328/328 non-visual;
  typecheck, secrets, full lint. No human screen-reader/zoom, @visual, CI or hosted run.
- PR to `main` also carries the P6-R2/P6-R3 repair `63f1537`: PR #62 merged into the already-merged
  review branch, so the repair was not in `main` after #63.
- Next: Codex reviews 6.3 and decisions 1–7; P6-R2/P6-R3 re-review; hosted trigger check needs owner authorization.

## Previous checkpoint — P6-R2/P6-R3 repaired; awaiting Codex re-review

- Uncommitted on `codex/phase6-intake` review branch `c9a4a23` (Codex review + `464ab34`), TRACE-098. P6-R2: the saved confirmation
  uses `canonicalRequestState` for scheduled and later states, and `quote_status`/`quote_amount`
  from the dashboard's existing readback for quotes. Paid, refunded or unknown payment is never
  shown as "nothing charged". Checkout and matching retry run only while the request is at
  intake (`intakeCheckoutAllowed`/`intakeMatchingAllowed`). P6-R3: an unknown attempt replays
  its persisted key/payload before contact validation, coverage or preview. The submit button
  stays enabled and labelled for replay whatever the coverage state.
- Evidence: Codex repro 4/4 pass; units 286/286 (20 new); typecheck, lint, synthetic build PASS;
  request browser suite 82/82 on `c9a4a23` incl. 4 new cases and visual (an earlier run on
  `0a02320` had one axe `frame.evaluate` timeout, 3/3 on rerun). No SQL/migration change; no DB, manual or CI run.
- Next: Codex re-reviews; then 6.3 / TRACE-099.

## Previous checkpoint — Codex 6.2 review; 6.3 brief prepared

- Reviewed `codex/phase6-intake` head `634837a`, implementation base `c2b9b81`.
  [Review](../../governance/PHASE-6-INTAKE-REVIEW.md), TRACE-098: changes required.
  P6-R2: confirmation ignores current lifecycle on saved reload (4 reproduced failures).
  P6-R3: coverage/form validation precedes unknown-attempt replay (code-path finding).
- P6-R1 local code re-review is clear. New evidence: SQL 063–066 **178/178**;
  focused units **70/70**; typecheck PASS; real RPC/concurrency/Storage script **32/32**,
  fixtures cleaned. No new browser/build/manual/CI result; owner-closed human gate preserved.
- Next: Claude repairs P6-R2/P6-R3 under TRACE-098, returns regression evidence for
  Codex re-review, then implements [6.3 / TRACE-099](../../governance/PHASE-6-MATCHING-BRIEF.md)
  from the reviewed merged base (or explicitly authorized stack).
- Open: merge/final-head and post-merge CI, local checkout integration, script CI wiring,
  promotion backend refusal/data cutover and intake orphan-retention decision; hosted
  rollout/reconciliation and delivery stay in their named later phases. No external activation.

## Previous checkpoint — 6.2 intake implemented (TRACE-098)

- Branch `codex/phase6-intake`, **stacked on the P6-R1 repair `c2b9b81`** (PR #59, not yet
  re-reviewed or merged) at the owner's request. Migration `20260928000000`: read-only anonymous
  `preview_service_request_selections` (mirrors the command; no identities) over answer-aware
  eligibility (five-argument wrapper unchanged in behavior). Intake reworked: early per-ZIP
  availability and interest, locked saved result with photo/matching/checkout recovery, honest
  per-service confirmation, sign-up continuation.
- Evidence: SQL 066 68/68; clean reset 3244 / 57 PASS; script 32/32 on the main local stack;
  274 unit; request browser suite and axe matrix. Owner-reported visual review and screen-reader
  checklist in Chrome on a laptop: no errors; the owner closed the human accessibility/visual gate.
  [Report](../../governance/PHASE-6-INTAKE.md).
- Open: P6-R1 re-review/merge, then Codex review of 6.2 (D1–D9, notably D6 promotion refusal and
  D7 intake orphan retention), PR #60 CI, checkout Edge function locally. Next: 6.3 after
  PR #60 is done. No
  external activation.

## Previous checkpoint — P6-R1 role repair implemented (TRACE-095)

- Branch `codex/phase6-role-repair` from `ab17e99` (PR #58 head). Migration `20260927020000`:
  public `submit_service_requests` now requires the homeowner role before validation, replay
  or writes; the unchanged 6.1 body is `private.submit_service_requests_core`.
- Evidence: SQL 065 29/29 (11 failed pre-fix), 063 65/65, 064 16/16, script 23/23; clean reset
  3176 / 56 PASS; types unchanged. [Report](../../governance/PHASE-6-REQUEST-SUBMISSION.md#p6-r1-repair-homeowner-role-enforcement-2026-09-27-branch-codex-phase6-role-repair-from-ab17e99).
- Open: Codex re-review; PR/CI; merge of #58 and this repair to main. Next: after re-review,
  Claude starts 6.2 (TRACE-098) on `codex/phase6-intake` from merged main. No external activation.

## Previous checkpoint — Codex 6.1 decisions reviewed; 6.2 brief prepared

- Branch `codex/phase6-cleanup`; reviewed base `0e4793b` (main merge `b85c887`).
  [Focused review](../../governance/PHASE-6-DECISION-REVIEW.md): D3 requires P6-R1,
  enforcing the existing homeowner capability at submission/replay. Other D1–D7
  dispositions and both owner-confirmed ZIP boundary calls are recorded there.
- New local evidence: SQL 063 65/65, SQL 064 16/16; rollback-only role reproduction
  4/4 confirms vendor-only submission. These are focused checks, not full acceptance.
- [6.2 brief](../../governance/PHASE-6-INTAKE-BRIEF.md), TRACE-098, is ready for Claude
  after the TRACE-095 role repair and Codex re-review. No 6.2 code implemented.
- Open: repair/re-review, merged follow-up/CI, script CI wiring, local checkout
  integration, human accessibility, hosted coverage reconciliation (Phase 8).
  Next: Claude implements the bounded D3 forward fix. No external activation.

## Previous checkpoint — 6.1 merged (PR #56); post-merge cleanup (TRACE-095)

- Branch `codex/phase6-cleanup` from main `b85c887` (main CI 36292614304 passed). Scope: review-step
  copy fix (CodeRabbit on #56), stale Phase 4 line in PHASE-6-SCOPE.md, and the Lee County
  allowlist: migration `20260927010000` with the 47 USPS Lee County ZIPs (owner DEC-2026-021).
- Evidence: SQL 064 (16), 3147 assertions / 55 suites on a clean reset; script 21/21;
  `npm run check`; 16/16 request browser tests. [Follow-up](../../governance/PHASE-6-REQUEST-SUBMISSION.md#post-merge-follow-up-2026-09-27-branch-codex-phase6-cleanup-from-main-b85c887).
- Open: PR/CI; Codex review of 6.1 (D1–D7) and this follow-up; script CI wiring; hosted
  coverage reconciliation (Phase 8). Next: Codex writes the 6.2 brief. No external activation.

## Previous checkpoint — Phase 6 slice 6.1 implemented (TRACE-095)

- Branch `codex/phase6-request-submission` from main `2ed8036`. Migration `20260927000000`
  (`submit_service_requests`, browser INSERT revoked, homeowner ZIP edit closed); intake adapted.
  Owner decisions DEC-2026-020 (all-or-nothing plans; uncataloged → interest).
- Evidence: SQL 063 (65), 3131 assertions / 54 suites, script 21/21 with concurrency, 11/12 SQL
  mutants (1 equivalent), 231 unit, 16/16 request browser tests, 251/252 non-visual browser (homeowner light 1440px
  axe contrast/timeout, unchanged code), `npm run check`.
  [Report](../../governance/PHASE-6-REQUEST-SUBMISSION.md).
- Open: Codex review (D1–D7), PR/CI, approved ZIP allowlist (CFG-001), script CI wiring.
  Next: slice 6.2 after review. No external activation.

## Previous checkpoint — Phase 4 accepted; Phase 6 released (DEC-2026-019)

- Owner accepted Phase 4 and released the Phase 6 hold after the TRACE-097 repair (PR #55) and a
  Codex re-review the owner reported as clear (not yet written in the repo).
- Open: merge PR #54 then #55 (retarget #55 to `main`) and their CI; whether to add
  `scripts/phase4-completion-integrity.mjs` to CI.
- Next: Phase 6 slice 6.1 (TRACE-095) per [PHASE-6-SCOPE.md](../../governance/PHASE-6-SCOPE.md).
  No external activation authorized.

## Previous checkpoint — TRACE-097 Phase 4 completion repair

- Branch `codex/phase4-completion-integrity`, stacked on the review branch (PR #54, `efb4244`).
- Scope: P4-R1/P4-R2 only ([report](../../governance/PHASE-4-COMPLETION-INTEGRITY.md)). Migration
  `20260926003000`, completion dialog wording, suite 062, script `phase4-completion-integrity.mjs`.
- Evidence: 3066 SQL assertions / 53 suites on a clean reset; 62 Storage/REST/concurrency checks;
  review reproductions no longer reproduce; 11/11 SQL mutants; lint, typecheck, 204 unit tests, build;
  244/246 non-visual browser cases (2 unchanged-spec timeouts passed on rerun).
- Open: Codex re-review (D1–D4); adding the script to CI (edit declined pending owner decision);
  PR CI; owner Phase 4 acceptance and Phase 6 hold release. TRACE-095 not started. No external activation.

## Previous checkpoint — Phase 4 review requires fixes; Phase 6 implementation held

- Base: merged main `1baf270` (PR #53, DEC-2026-017). Phase 5 is closed; Phase 4 is not accepted.
- Owner requested Phase 4 review before Phase 6 work (DEC-2026-018). [Review](../../governance/PHASE-4-CODE-REVIEW.md),
  TRACE-096: P4-R1 (NULL photo slots bypass evidence) and P4-R2 (completion/admin deadlock).
- New evidence: 251 SQL assertions / 15 rollback-only suites; 14 lifecycle unit tests;
  both defects reproduced on the isolated synthetic database, with fixture cleanup.
  Main CI 36263730879 passed all jobs after rerunning the failed invitation browser fixture.
- Phase 6 [scope](../../governance/PHASE-6-SCOPE.md): 13 planned slices across seven areas.
  TRACE-095 / 6.1 remains blocked; no Phase 6 implementation started.
- Next: Claude repairs Phase 4 completion evidence and lock order under a new trace entry;
  Codex re-reviews, then owner decides Phase 4 acceptance and release of the Phase 6 hold.
  No external activation authorized. Review branch: `codex/phase4-review-phase6-scope`.

## Previous checkpoint — TRACE-093 and TRACE-094 (closure review fixes)

- `main` is `6c41143` (PR #49). Branch `codex/phase5-review-fixes` is based on `b55fb1b`, which
  is `main` plus TRACE-092, DEC-2026-016, suite 059 and the Codex review. It targets `main` directly,
  so merging it also brings the closure package into `main`.
- TRACE-093 (P1): deletions go through the operator session and a quarantine delete policy
  that takes the hold locks inside Storage's transaction. TRACE-094 (P2): finalization appends
  under the application row lock. See the [fixes report](../../governance/PHASE-5-REVIEW-FIXES.md).
- Evidence: suites 060 and 061; two new CI scripts; local route replay and round trip; mutation
  checks (7 of 7).
- Open: CI on the PR head and on post-merge `main`; Codex re-review; then one owner decision
  accepting Phase 4, closing Phase 5 and authorizing Phase 6. No external activation was performed.

The sections below are historical checkpoints.


## Codex closure review — 2026-09-26

Fetched `origin/main` is `6c41143` (PR #49); main CI 36165305771 passed all three jobs.
PR #50 merged into the renewal-upload branch after PR #49's main merge, so TRACE-092,
DEC-2026-016 and suite 059 remain outside main. The earlier checkpoint below is historical.
[Codex review](../../governance/PHASE-5-CODE-REVIEW.md), tied to TRACE-092, requires changes:
P1 retention hold/Storage deletion race; P2 concurrent document-finalization lost update
(synthetic actual-route reproduction confirmed); and closure package inclusion in main.
Next: Claude implements a bounded retention coordination fix with concurrency evidence,
then atomic document finalization; Codex reviews the fixes before combined Phase 4/5
acceptance and owner Phase 6 authorization. No external activation was performed.

Historical checkpoint (2026-09-25): `main` at `cd0c041` after PR #48 (TRACE-090). The dated
sections below preserve earlier slice evidence; their old branch and PR statuses
are historical. Use the current checkpoint and the Phase 5 handoff for next work.

## Current repository and Phase 5 checkpoint

- PR #48 (TRACE-090) merged on 2026-09-25; post-merge
  [main CI run 36138739942](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/actions/runs/36138739942)
  passed backend, lifecycle and application. DEC-2026-012 is fully implemented
  (TRACE-084–090).
- DEC-2026-015 (owner, 2026-09-25): Phase 5 closes on its roadmap gate plus Codex review,
  with activation gates carried to named later phases; never-submitted renewal uploads get
  the TRACE-090 rule; no promotions at beta; taxability confirmed before private beta.
- Two stacked branches await CI and review: `codex/phase5-renewal-orphan-uploads`
  (TRACE-091) and `codex/phase5-closure-readiness` (TRACE-092, on top of it). See
  [closure readiness](../../governance/PHASE-5-CLOSURE-READINESS.md) for gate evidence,
  open review questions and carried-forward gates.
- Phase 5 remains **IN PROGRESS** until the owner closes it after Codex review. Phase 4
  (merged as PR #5) is not owner-accepted; DEC-2026-016 puts it in the same Codex review
  (questions P4-1–P4-7) and the owner accepts both phases together.

## TRACE-092 — Phase 5 closure readiness — 2026-09-25 UTC

- Branch `codex/phase5-closure-readiness`, stacked on TRACE-091 (`c32e2e9`).
- Scope: DEC-2026-015 items 1, 3 and 4. Documentation plus suite 059; no product code.
- Evidence: suite 059 (10 assertions); 2934 assertions across 50 suites; lint.
- Open: Codex review of the Phase 4 (P4-1–P4-7) and Phase 5 question sets; one owner
  decision accepting Phase 4 and closing Phase 5 (DEC-2026-016).
- Next: open PRs for TRACE-091 and TRACE-092, then hand the closure readiness report to Codex.

## TRACE-091 — never-submitted renewal uploads — 2026-09-25 UTC

- Branch `codex/phase5-renewal-orphan-uploads` on `main` `cd0c041` (after PR #48, TRACE-090).
- Scope: DEC-2026-015 item 2. Renewal uploads no submission lists follow TRACE-090's 7-day
  clock and TRACE-074's quarantine, 14-day wait, deletion and provider holds, on a new
  path-keyed ledger; submissions are refused from 7 days so they never race a quarantine. See
  [the slice report](../../governance/PHASE-5-RENEWAL-UNATTACHED-UPLOADS.md).
- Evidence: suite 058 (62 assertions); 2924 assertions across 49 suites on a clean reset;
  concurrency script (added to CI); mutation check (7 of 7); retention browser specs (13 + 13);
  lint, typecheck, 204 unit tests, build.
- Open: code review (H1–H6); CI; hosted migration.
- Next: TRACE-092 (closure readiness), then Codex review.

## TRACE-090 — never-attached application uploads — 2026-09-25 UTC

- Branch `codex/phase5-orphan-uploads` on `main` `6d1a11a` (after PR #47, TRACE-089).
- Scope: DEC-2026-012 item 5. Uploads no application version or row lists are due 7 days
  after their 2-hour upload link (from the object's `created_at`), then follow TRACE-084's
  quarantine, 14-day wait and deletion with holds and the evidence exemption. See
  [the slice report](../../governance/PHASE-5-UNATTACHED-UPLOADS.md).
- Evidence: suite 057 (49 assertions); 2862 assertions across 48 suites on a clean reset
  after the rebase; Storage move probe; mutation check (6 of 6); retention browser specs;
  lint, typecheck, 202 unit tests, build.
- Open: code review (G1–G6); CI; hosted checks of the upload URL lifetime and move
  behavior; hosted migration.
- Merged as PR #48 at `cd0c041`; post-merge main CI run 36138739942 passed all three jobs.
  DEC-2026-012 is fully implemented.

## TRACE-089 — per-network intake limit — 2026-09-24 UTC

- PR #47, merged at `6d1a11a`; branch `codex/phase5-intake-ip-limit` from `main` `3e4236c`.
- Scope: DEC-2026-012 item 1's per-IP limit, settled by DEC-2026-014 (GoDaddy DNS points
  straight at Vercel; `x-real-ip` on Vercel only; IPv6 by /64). See
  [the slice report](../../governance/PHASE-5-INTAKE-IP-LIMIT.md).
- Evidence: suite 056 (30 assertions); 2813 assertions across 47 suites on a clean reset;
  concurrency network race; mutation check; round trip with `VERCEL=1`; lint, typecheck,
  202 unit tests, build.
- Open: code review (F1–F5); CI; hosted rollout per
  [HOSTED-MIGRATION-ROLLOUT.md](../../governance/HOSTED-MIGRATION-ROLLOUT.md) (proposed; 78
  migrations pending on the hosted project; the domain currently serves a separate static
  page, not this app).
- Next: DEC-2026-012 item 5 (never-submitted uploads).

## TRACE-088 — intake abuse protection — 2026-09-24 UTC

- Branch `codex/phase5-intake-abuse` on `main` `0d47134`.
- Scope: DEC-2026-012 item 1 as settled by DEC-2026-013 (no Turnstile, per-IP limit
  deferred). Both public routes refuse a filled honeypot, a fill time under 3 seconds,
  and a fourth accepted submission per email per form per day with the same 429. See
  [the slice report](../../governance/PHASE-5-INTAKE-ABUSE.md).
- Evidence: suite 055 (37 assertions); 2783 assertions across 46 suites on a clean
  reset; concurrency script; mutation check; round trip through a production build and
  a browser; lint, typecheck, 192 unit tests, build; `/request` browser suite.
- Open: code review (E1–E6); CI; the per-IP limit; hosted migration (migration before
  the route, the reverse of TRACE-087).
- Next: DEC-2026-012 item 5 (never-submitted uploads).

## TRACE-087 — route-only contact submissions — 2026-09-24 UTC

- Branch `codex/phase5-contact-insert`, stacked on `codex/phase5-trace086-status`
  (PR #44, DEC-2026-012) on `main` `1d8a27e`.
- Scope: DEC-2026-012 items 2 and 4. The contact route inserts with the service key;
  the anonymous `contact_submissions` insert policy and `anon`/`authenticated` `INSERT`
  are removed; the duplicate `vendor-documents` read policy is dropped. See
  [the slice report](../../governance/PHASE-5-CONTACT-INSERT.md).
- Evidence: suite 054 (22 assertions, 12 of 12 mutants killed); 2746 assertions
  across 45 suites on a clean reset; round trip through a production build; lint,
  typecheck, unit, build.
- Open: code review (D1–D4); CI; deploy the route before the hosted migration.
- PR #44's lifecycle job failed twice with a 401 from the local worker gateway; the
  same step passes locally. Under investigation before PR #44 merges.
- Next: DEC-2026-012 item 1 (abuse protection), then item 5 (never-submitted uploads).

## TRACE-086 — direct applicant insert path — 2026-09-24 UTC

- Branch `codex/phase5-application-insert` on `main` `da64e4d` (PR #42 merged).
- Merged as PR #43 at `1d8a27e` on 2026-09-24 13:23 UTC. Final-head CI (including
  the concurrency scripts) and post-merge main run 36005291080 passed all three jobs.
- Scope: owner decision 2026-09-24 (option A) to drop the applicant `INSERT` policy on
  `vendor_applications` and revoke `INSERT` from `anon` and `authenticated`; the
  service-key application route is the only writer. See
  [the slice report](../../governance/PHASE-5-APPLICATION-INSERT.md).
- Evidence: suite 053 (22 assertions, 11 of 11 mutants killed); 2724 assertions
  across 44 suites on a clean reset; local REST round trip. Ran on this checkout's
  default local stack (Studio excluded: host port 55423 unavailable).
- Open: code review (B1–B4); route abuse protection and `contact_submissions`
  decisions; application-row deletion; hosted migration.
- Next: implement DEC-2026-012 (owner decisions 2026-09-24 on these open items).

## TRACE-085 — admin write paths to applications and documents — 2026-09-24 UTC

- Branch `codex/phase5-application-privileges` on `main` `7cc7203` (PR #41 merged).
- Scope: owner decision 2026-09-23 to revoke the legacy admin `UPDATE`/`DELETE`
  policies and grants on `vendor_applications` and the admin `UPDATE`/`DELETE`
  policies on `vendor-documents`; Document Retention totals include application
  documents. See [the slice report](../../governance/PHASE-5-APPLICATION-ADMIN-WRITES.md).
- Open: Codex review (A1–A5); application-row deletion needs a decision (the
  applicant insert policy is resolved by TRACE-086); hosted migration.
- Merged as PR #42 (`da64e4d`); final-head and post-merge CI passed.

## Historical repository checkpoint — 2026-09-10

- GitHub checked on 2026-09-10: latest merged PR is [#15, provider compliance operations](https://github.com/Jcoley-Mercurius/mercurius-marketplace-next/pull/15), merged 2026-09-08.
- Synced base: `d815e900b158a5a4283c0aa073f872cc57e1eeb9` (`origin/main`).
- Working branch: `codex/vscode-system-setup`, rebased 2026-09-15 onto main `0d761f3`
  (PR #27 merged) and committed for its own PR.
- Local `main` was fast-forwarded from `94d608a` to the merged base.
- Recheck `git status --short --branch` and remote state before assuming this snapshot is current.

## Preserved older work

The pre-sync vendor edits, lockfile edits and untracked vendor components/temporary
compile route are saved in the Git stash named
`pre-vscode-sync-2026-09-10 vendor WIP at 94d608a`.
It was `stash@{0}` when created; use `git stash list` to locate it by name later.
It has not been reapplied over the newer implementation. Inspect/reconcile it in
an isolated recovery branch based on `94d608a` if those changes are needed.
Do not drop the stash until its contents have been reviewed. Existing ignored
local environment files were preserved and have not been validated for runtime use.

## Historical product checkpoint — 2026-09-10

PR #15 implements TRACE-062: admin compliance operations, version-bound private
document review/binding, evidence reuse, and protected provider decisions.
[The slice report](../../governance/PHASE-5-COMPLIANCE-OPERATIONS.md) defines its
limits. [Phase 5 handoff](../../governance/PHASE-5-HANDOFF.md) and
[validation](../../governance/PHASE-5-VALIDATION.md) remain the detailed evidence.

Phase 5 is open. Invitation/Auth provisioning, delivery/acceptance receipts,
renewal/retention operations, tax/promotions, recurring automation, finance
operations and authorized integration/manual acceptance remain follow-ups.
Phase 6 has not started according to the combined roadmap. Merged code is not
production activation or blanket phase acceptance.

## This slice

Bring the merged system into this local folder and provide a portable VS Code
workspace, tasks, concise system map and agent entry points. No product rules,
application code, database migrations or provider configuration are changed by
the editor setup additions.

Next: choose one remaining Phase 5 item from the governing handoff and inspect
its existing contracts before implementation. Do not treat historical checklists
as current branch/merge status; reconcile them with the latest slice evidence.

## Local verification

- Workspace/extension/task JSON parses; every task maps to an existing npm script.
- Relative links in the agent guide/handoff resolve; `git diff --check` passes.
- `npm ci --cache /tmp/mercurius-npm-cache --no-audit --no-fund` passed.
- `npm run scan:secrets`, `npm run lint`, and the current-source `npm run typecheck` passed.
- `npm run test:unit` passed: 7 test files, 84 tests.
- Initial TypeScript check found stale `.next/dev/types` referencing the stashed
  temporary route. Generated type directories were archived under
  `/tmp/mercurius-pre-sync-next-ibnyrxp_`; the original build cache remains.
  A partial full-cache copy also remains in that temporary directory.
- No dev server, browser verification, database tests, production build or external
  integration acceptance was performed for this documentation/editor slice.

## Current slice — TRACE-064 (2026-09-10, awaiting Codex review)

- Branch `codex/phase5-dependency-security` at `ce5527b`, base `d815e90`, worktree
  `../mercurius-dependency-security`. PR #17 open; final-head CI passed all three jobs.
- The fix was merged into PR #16's branch (`23f1150`, owner request 2026-09-11);
  append-only governance conflicts kept both TRACE-063 and TRACE-064. PR #16
  final-head CI (run 34561827113) passed all three jobs.
- 2026-09-11 16:29 UTC: owner merged PR #16 (main `5a3bffe`, tree identical to
  `23f1150`); PR #17 closed as merged because its commit was already included.
  Governance text written before the merge still says "draft PR #16" / "must
  incorporate"; refresh it in the next slice.
- TRACE-065 (start onboarding review) has since been implemented; see its own
  section below.
- Why: post-merge advisories (critical Next.js) fail the unchanged `audit:prod`
  CI gate on main and on draft PR #16 (TRACE-063 invitations, head `65198f1`).
- Change: next/eslint-config-next 16.3.0 → 16.3.4; lockfile-only sharp 0.35.4,
  js-yaml 4.3.2, hono 4.13.7. No app, schema, Edge or configuration change.
- Evidence: `governance/PHASE-5-DEPENDENCY-SECURITY.md` and the TRACE-064 section of
  `governance/PHASE-5-VALIDATION.md`.
- Open: post-merge Codex review of TRACE-063/064; shadcn dependency-classification
  decision. Merging is not phase acceptance or production activation.
- Next: see the TRACE-065 section below.

## Current slice — TRACE-065 (2026-09-12, awaiting Codex code review)

- Branch `codex/phase5-onboarding-intake` at `b2dadf2`, base main `5a3bffe`, worktree
  `../mercurius-onboarding-intake`. PR #18 converted from the design proposal to the
  implementation PR and marked ready for review.
- Owner authorized implementation without waiting for a separate Codex design
  confirmation; both 2026-09-11 Codex design corrections are implemented as written,
  so Codex review of this slice is a code review.
- Change: migration `20260911001000` adds the private, immutable
  `vendor_onboarding_review_starts` request table and the creation-only
  `vendor_start_onboarding_review`, plus operator-only
  `vendor_onboarding_intake_status` readback. The Applications queue replaces the
  disabled legacy approve action with a reason-required ConfirmAction gated on server
  readback. No Auth user, role, email, invitation, evidence, activation or public
  listing results from the command.
- Evidence: `governance/PHASE-5-ONBOARDING-INTAKE.md` and the TRACE-065 section of
  `governance/PHASE-5-VALIDATION.md`. Locally: 582 SQL assertions across 23 suites
  (64 new), new different-key/same-key start concurrency script wired into CI, clean
  reset and replay, 84 unit tests, 58-page build, 79 browser cases (5 new).
- Final-head CI on `b2dadf2` (run 34693678032) passed all three jobs, including the
  new onboarding concurrency step. The earlier red checks on PR #18 are the
  push-triggered run cancelled by the workflow's concurrency group.
- Open: Codex code review of PR #18; decision on applications with
  no intake version (fail closed today, no backfill invented); pre-existing
  dark-theme contrast defect in the Applications table; default contractor columns at
  activation. Merging is not phase acceptance or production activation.
- Next: invitation operator UI (operator-entered expiry, no default), then
  existing-account linking.

## Current slice — TRACE-066 (2026-09-12, awaiting Codex code review)

- Branch `codex/phase5-invitation-operations` at `2540744`, base main `f47ac84`,
  worktree `../mercurius-invitation-operations`. **Merged as PR #19 on 2026-09-12
  (main `717877d`).** The "not pushed" and "awaiting review" wording below predates
  that merge.
- PR #18 merged on 2026-09-12 (main `f47ac84`), so TRACE-065 is in and this slice
  builds on it rather than on `b2dadf2`.
- Change: migration `20260912001000` adds the read-only, operator-only
  `vendor_invitation_overview` readback. The Applications dialog gains a Provider
  invitation panel wiring the existing `vendor-invite` prepare/send/reconcile/close
  commands, each behind ConfirmAction and each confirmed by re-reading the server.
  Invitation expiry is operator-entered with no default, and the preparation key is
  derived from it so a retry replays. The blocked legacy resend/sync controls are
  removed; the recovered invite columns stay as labelled history. No transport,
  Edge, environment or delivery-mode change; dispatch stays disabled by default.
- Evidence: `governance/PHASE-5-INVITATION-OPERATIONS.md` and the TRACE-066 section
  of `governance/PHASE-5-VALIDATION.md`. Locally: 626 SQL assertions across 24
  suites (44 new), all four concurrency scripts unchanged and passing, clean reset
  and replay, 84 unit tests, 58-page build, 90 browser cases (11 new), zero audit
  findings.
- Second commit `2540744` fixes a 320px reflow defect this slice surfaced and
  corrects an earlier misdiagnosis of it. `DialogContent`'s single grid track was
  `auto`, so the `datetime-local` control's 271px intrinsic minimum widened the
  whole dialog; the track is now `minmax(0,1fr)`. It is not the `DialogFooter`
  bleed first blamed — `offsetWidth` equals `clientWidth`, so no scrollbar is
  involved. Shared primitive, so every dialog is affected; all 90 browser cases
  pass. Edge gates now run locally on pinned Deno 2.9.6 (installed at
  `~/.deno/bin`): 11 functions type-check clean, 44 handler tests pass.
- Pushed as PR #19. Final-head CI on `2540744` (run 34699048634) passed all three
  jobs; the red checks on the PR are the push-triggered run cancelled by the
  workflow's concurrency group. CodeRabbit produced only a free-plan summary, not a
  line-by-line review, so it is not review evidence.
- Open: Codex code review. The TRACE-065 dark-theme contrast defect in
  the queue table is unchanged. The `@visual` suite has no Linux baselines (only
  `-win32` is tracked), so it cannot compare here; adopting baselines is a separate
  decision. Merging is not phase acceptance or production activation.
- Next: TRACE-067, implemented below.

## Current slice — TRACE-067 (2026-09-12, implemented, unpushed)

- Branch `codex/phase5-account-linking` at `105a64e`, base main `717877d`, worktree
  `../mercurius-account-linking`. **Merged as PR #20 on 2026-09-12 (main `8f4ca0d`).**
- Owner instruction 2026-09-12: implement the next Phase 5 slice; Codex reviews after
  the phase or on request rather than gating the design. The four design decisions are
  recorded in the slice report for review, not presented as pre-approved.
- Change: migration `20260912002000` adds the immutable `vendor_account_link_decisions`
  log, the reviewed `vendor_link_existing_account` and `vendor_release_linked_account`
  commands, the operator-only `vendor_account_link_overview` readback, and a partial
  unique index on `contractors(user_id)`. The identity is verified by ID against the
  recipient in the bound application snapshot; no email directory is searched anywhere
  in the slice. The legacy `admin_link_contractor_to_user` / `admin_unlink_contractor`
  lose their `authenticated` grant and fail closed, and the ungated vendor-detail card
  is replaced by the reviewed panel, mounted there and in the Applications dialog.
- Linking grants no role, accepts no evidence, activates no provider and lists nothing.
- Evidence: `governance/PHASE-5-ACCOUNT-LINKING.md` and the TRACE-067 section of
  `governance/PHASE-5-VALIDATION.md`. Locally: 704 SQL assertions across 25 suites
  (78 new), a new three-race concurrency script wired into CI, clean reset and replay,
  84 unit tests, 58-page build, 103 browser cases (13 new), 0 audit findings, Edge
  gates unchanged.
- Open: **activation grants no vendor role** — `vendor_decide_onboarding('activate')`
  never inserted one, and removing the legacy grant makes that the only path, so a
  linked and activated provider still has no vendor access. It needs its own slice and
  is the next blocking question for provider access. The TRACE-065 dark-theme contrast
  defect is unchanged. Codex code review is open.
- Next: the vendor role grant at activation.

## Current slice — TRACE-068 (2026-09-12, PR #21 open)

- Branch `codex/phase5-activation-role` at `51a9fcc`, base main `8f4ca0d`, worktree
  `../mercurius-activation-role`. PR #21 open; pull-request CI run 34718397577 passed
  all three jobs (the red push run 34718383193 was cancelled by the concurrency group).
- Owner relayed Codex's go-ahead. Owner answered two semantics questions: a provider
  with no reviewed account activates without a grant; suspension keeps the role.
- Change: migration `20260912003000` makes `vendor_decide_onboarding('activate')` grant
  `vendor` to the live reviewed link after re-proving it (refuses a changed/unconfirmed
  binding), records every outcome in immutable `vendor_role_decisions`, and makes
  `vendor_release_linked_account` withdraw only an activation-owned grant. Account panel
  reports the role state. Forward-fixes TRACE-067 live-link ordering (identity column).
- Evidence: `governance/PHASE-5-ACTIVATION-ROLE.md` and the TRACE-068 section of
  `governance/PHASE-5-VALIDATION.md`. Locally: 753 SQL assertions across 26 suites (49
  new), new concurrency script wired into CI, clean reset and replay, 84 unit tests,
  58-page build, 107 browser cases (4 new), 0 audit findings, Edge gates unchanged.
- Open: Codex code review; rejection-after-activation keeps the role (owner decision);
  invitation-path providers get no portal access until accepted invitations are bound;
  account deletion vs. role audit rows; final-head CI.
- Next: see TRACE-069 below.

## Current slice — TRACE-069 (2026-09-12, draft PR #22, stacked on #21)

- Branch `codex/phase5-onboarding-decisions` at `20f0a4c`, based on TRACE-068 `51a9fcc`,
  worktree `../mercurius-onboarding-decisions`. Draft PR #22 targets
  `codex/phase5-activation-role`; retarget to `main` after #21 merges.
- Owner decision 2026-09-12: license/insurance are recorded against a reviewed
  application document with an operator-entered expiry (the workbench's scoped binding
  needs packages, which exist only after activation).
- Change: migration `20260912004000` adds read-only `vendor_onboarding_checklist`,
  idempotent `vendor_record_checklist_evidence` with an immutable request log, and
  revokes client execute on the raw `vendor_record_evidence`. New "Activation checklist"
  panel (Applications dialog and vendor detail) records evidence and runs
  activate/suspend/renew/reject behind readback-gated ConfirmAction.
- Evidence: `governance/PHASE-5-ONBOARDING-CHECKLIST.md` and the TRACE-069 section of
  `PHASE-5-VALIDATION.md`. Locally: 811 SQL assertions across 27 suites (58 new), new
  concurrency script in CI, clean reset and replay, 84 unit tests, 58-page build, 121
  browser cases (14 new), 0 audit findings.
- Open: Codex review of #21 and #22; CI on #22; document sufficiency; structured
  evidence references (owner decision); rejection-after-activation role policy.
- Next: bind accepted invitations to the provider under review, so invited providers
  receive the vendor role at activation.

## Current slice — TRACE-070 (2026-09-12, PR #24 open)

- Branch `codex/phase5-invitation-binding` at `126fec1`, based on `20f0a4c` (TRACE-069),
  worktree `../mercurius-invitation-binding`. PR #24 targets `main`.
- **TRACE-069 landed:** PR #23 (only `20f0a4c`, CI run 34725307231 green) merged to
  `main` as `14f82fe` on 2026-09-12. PR #24 now differs from `main` only by `126fec1`;
  its pull-request CI run 34726679013 passed all three jobs (red run 34726598257 is the
  cancelled push run). **Merging #24 was refused by the agent permission classifier
  (merge without review) and awaits the owner or Codex review.**
- GitHub cleanup 2026-09-12: 21 remote `codex/*` branches fully contained in `main` were
  deleted, including the stale `codex/phase5-activation-role` (content identical to
  `main`). Kept: `codex/phase5-invitation-binding` (PR #24) and the non-codex
  `v0/*` and `coderabbit/*` branches, which are merged but were created by other tools.
  Local worktrees and their local branches are untouched.
- Change: `vendor_bind_invited_account` binds the account named by the acceptance receipt
  as a reviewed link, so activation grants invited providers `vendor` unchanged.
  Recovery fix (owner direction): re-inviting a recipient who already accepted would
  wedge an unreconcilable, unclosable `unknown` attempt; prepare and claim now refuse it
  and the panels direct the operator to link by account ID.
- Evidence: `governance/PHASE-5-INVITATION-BINDING.md` and the TRACE-070 section of
  `PHASE-5-VALIDATION.md`. Locally: 883 SQL assertions across 28 suites (72 new), all
  eight concurrency scripts in CI order, clean reset and replay, 84 unit tests, 58-page
  build, 134 browser cases (13 new), 0 audit findings.
- Open: merge #24 after review; general Auth-refusal `unknown` wedge (TRACE-063)
  for addresses with an account outside this provider's receipts; rejection-after-
  activation role policy; account deletion vs role/link audit rows.
- Next: fix the TRACE-063 Auth-refusal wedge (definitive refusals recordable as failed
  and closable). Done on `codex/phase5-auth-refusal`; see below.

## Current slice — TRACE-063 forward fix (2026-09-12, awaiting review)

- Branch `codex/phase5-auth-refusal`, base `main` `26900eb` (PR #24 merged), worktree
  `../mercurius-auth-refusal`. Commit `97a423e`; PR #25 open; pull-request CI run 34731584926 passed all three jobs (red run 34731571398 is the cancelled push run).
- Change: migration `20260912006000` records Auth's definite `422 email_exists` refusal as a
  terminal `failed` attempt through service-only `vendor_refuse_invitation` (handler report
  on a started reservation, or an account read back by ID that held the address, confirmed,
  before dispatch). Edge `send` refusal branch and `refuse` action; panel explains refusals
  and offers "Record Auth refusal" for unknown attempts. Recovery is linking the existing
  account by ID.
- Evidence: `governance/PHASE-5-INVITATION-REFUSAL.md` and the forward-fix section of
  `PHASE-5-VALIDATION.md`. Locally: 936 SQL assertions across 29 suites (53 new), new
  concurrency script in CI, all nine scripts in CI order, clean reset and replay, 13
  `vendor-invite` Edge cases (4 new), real handler round-trip against local Auth, 84 unit
  tests, 58-page build, 139 browser cases (5 new), 0 audit findings.
- **Merged as PR #25** (main `6bdcff3`); see TRACE-071 below.
- Open: commit/PR and CI; Codex review; hosted refusal contract; owner question on
  re-inviting unconfirmed existing accounts; rejection-after-activation role policy;
  account deletion vs audit rows.

## Current slice — TRACE-071 hosted invitation delivery (2026-09-12, revised 2026-09-13, uncommitted)

- Branch `codex/phase5-hosted-invitation-delivery`, base main `6bdcff3`, worktree
  `../mercurius-hosted-invitation-delivery`. Not committed or pushed.
- Change: `vendor-invite` gains a `hosted` delivery mode (`delivery.ts`) that dispatches
  only when `MERCURIUS_INVITATION_PROJECT_REF` and `MERCURIUS_INVITATION_SITE_ORIGIN`
  match `SUPABASE_URL` and `SITE_URL`; anything else stays `INVITATION_DELIVERY_DISABLED`.
  Tracked invite template `supabase/templates/provider-invitation.html`; local
  `config.toml` mirrors the subject/template/expiry/allowlist; hosted arming runbook. No
  migration, app, product-rule, hosted secret, Auth setting or deployment change.
- Owner decisions 2026-09-13, implemented: Auth email-link lifetime 3 hours
  (`otp_expiry = 10800`); the recipient link is the site's own `/set-password` with
  `token_hash` and the attempt passed as invite metadata, which `/set-password` verifies
  by POST so a mail scanner's GET cannot burn it; MTS §9 lists the three invitation
  variables. Hosted Resend/SMTP setup is owner work, deliberately not attempted.
- Findings: earlier local round-trips never had the invitation redirect on the allowlist
  (Auth falls back to the Site URL root and drops the attempt ID); and appending to
  `{{ .RedirectTo }}` renders a malformed link on that fallback, which is why the link is
  built from `{{ .SiteURL }}` plus invite metadata.
- Evidence: `governance/PHASE-5-HOSTED-INVITATION-DELIVERY.md`, TRACE-071 section of
  `PHASE-5-VALIDATION.md`. 15 `vendor-invite` Edge cases (20-config disabled table, hosted
  dispatch with invite metadata, hosted refusal/unknown), all 12 guard mutants killed,
  three local Auth/mail-sink round-trips (including the scanner GET that consumes no
  token and a refused reuse), lint/types/secrets/audit and 84 unit tests. SQL, build and
  browser suites not re-run (no code in their scope changed).
- Open: owner-authorized hosted arming and acceptance (Resend SMTP, Auth URLs/template/
  expiry, secrets, deploy, one invitation to an owner mailbox), tracked as owner work;
  whether operators need a reviewed reissue command when a link outlives its 3 hours;
  Codex review; commit/PR/CI. Owner asked to hold the commit until these updates landed.
- **Merged as PR #26** (main `d307ba0`); the "not committed" wording above predates that.

## Current slice — TRACE-072 compliance expiry (2026-09-13, merged as PR #27)

- Branch `codex/phase5-evidence-renewal`, base main `d307ba0`, worktree
  `../mercurius-evidence-renewal`. PR #27 at `f57d46d` (`b5355f5` slice, `f57d46d`
  payout forward fix). **Merged 2026-09-14 (main `0d761f3`).**
- Owner decisions 2026-09-13: 30-day notice; a lapse flags only (no status change);
  lapsed qualifications remove matching but do not hold payouts (lapsed payout onboarding
  and suspension still hold; migration `20260913002000`, `private.vendor_payout_eligible`);
  renewed-document upload outside the application is the next slice.
- Change: migration `20260913001000` adds read-only `vendor_evidence_renewal_queue`
  (operator), `vendor_own_evidence_renewal` (vendor; item/expiry/state only) and checklist
  `renewal_due`. New `/admin/compliance/renewals` queue, "Renewal due" checklist badge,
  vendor-portal notice. No write command, table or scheduler.
- Evidence: `governance/PHASE-5-EVIDENCE-RENEWAL.md` and the TRACE-072 section of
  `PHASE-5-VALIDATION.md`. 987 SQL assertions across 30 suites (51 new; window mutant
  killed; payout cases fail without the fix), clean reset/replay, all nine concurrency
  scripts, 95 unit tests (11 new), 59-page build, 152 browser cases (one unrelated
  `mds.spec.ts` Escape/focus flake, passed 3/3 on rerun), lint/types/secrets, 0 audit.
- Open: Codex review.
- Next: private renewal-document upload bound to the provider.

## Current slice — TRACE-074 renewal document retention (2026-09-16, PR open)

- TRACE-073 renewal-document upload merged as PR #29 (main `bbb0482`).
- Branch `codex/phase5-renewal-retention`, base main `bbb0482`, worktree
  `../mercurius-renewal-retention`.
- Owner decisions 2026-09-15: CFG-011 applies to declined renewal documents only, 90 days
  from the decline; operator-run queue, no scheduler; provider-level retention hold; quarantine,
  then permanent deletion after 14 days (value to confirm at review).
- Change: migration `20260915002000` (private quarantine bucket, immutable hold events and
  retention actions, prepare/record commands that record only what `storage.objects` shows,
  hold commands, retention queue). Route `/api/renewal-documents/retention`; new
  `/admin/compliance/retention`; checklist hold control and retention badges.
- Evidence: `governance/PHASE-5-RENEWAL-RETENTION.md` and the TRACE-074 section of
  `PHASE-5-VALIDATION.md`. 1182 SQL assertions (111 new, eight guard mutants killed), all
  eleven concurrency scripts, clean reset/replay, 32-check local route/Storage round trip,
  108 unit tests, build, 175/182 browser cases (six `@visual` without Linux baselines, one
  teardown flake passed 3/3 on rerun), lint/types/secrets, 0 audit.
- Open: Codex review; CI; 14-day confirmation; never-submitted uploads and application
  documents outside retention; operator `DELETE` policy on `vendor-documents`.
- Next: choose between retention for never-submitted uploads/application documents (needs a
  clock decision) and another Phase 5 gate (tax/promotions, recurring automation, finance).

## Current slice — TRACE-075 finance reconciliation (2026-09-16, PR open)

- TRACE-074 merged as PR #30 (main `d422816`).
- Branch `codex/phase5-finance-reconciliation`, base main `d422816`, worktree
  `../mercurius-finance-reconciliation`. Committed and pushed; PR open against `main`.
- Owner direction 2026-09-16: finance operations (charges, refunds, earnings, payouts). Scope
  and decisions D1–D5 are implementer choices recorded for review.
- Change: migration `20260916001000` adds read-only `money_finance_reconciliation` (finance
  authority) with 13 per-invoice ledger checks, funds state mirroring `money_payable`, Stripe
  readback state, account totals and exceptions. New `/admin/finance` page and nav entry.
- Evidence: `governance/PHASE-5-FINANCE-RECONCILIATION.md` and the TRACE-075 section of
  `PHASE-5-VALIDATION.md`. 1295 SQL assertions (113 new, 12 guard mutants killed), clean
  reset, 115 unit tests, build, 184/190 browser cases (6 `@visual` without Linux baselines),
  lint/types/secrets, 0 audit.
- Open: Codex review; CI; owner question on the global unsupported-event payout hold.
- Next: finance operator command gateway (authenticated actor, second-person approval,
  ConfirmAction) for refunds, holds, readbacks and ACH outcomes.

## Current slice — TRACE-076 finance operator commands, part 1 (2026-09-17, merged as PR #32)

- **Merged 2026-09-17 14:44 UTC as PR #32 (main `f945910`)** on owner instruction, after both
  final-head CI runs passed (the push run's one unrelated `invitation-binding` browser failure,
  "Response has been disposed", passed on rerun). "PR open" wording below predates the merge.

- TRACE-075 merged as PR #31 (main `3f98939`).
- Branch `codex/phase5-finance-commands`, base main `3f98939`, worktree
  `../mercurius-finance-commands`. Committed and pushed; PR open.
- Owner direction 2026-09-16: part 1 of the finance operator command gateway (refund send and
  readback, payout holds, Stripe readback record/resolve, event replay/exclusion) with
  ConfirmAction; propose the actor and approval design for Codex review. Owner decision: keep
  the global unsupported-event payout hold.
- Change: migration `20260916002000` adds `authenticated` gateway commands whose actor is always
  `auth.uid()`, an immutable request → different-operator approval → requester execution flow
  bound to the exact command, readback and refund-readback attribution, and
  `money_finance_operations`. `refund-invoice` gains a Stripe readback action. The
  `/admin/finance` page gains the FinanceCommands panel. Kernels are unchanged.
- Evidence: `governance/PHASE-5-FINANCE-COMMANDS.md` (design G1–G9) and the TRACE-076 section of
  `PHASE-5-VALIDATION.md`. SQL 043 has 132 assertions (14 guard mutants killed); the full
  regression passes; a new concurrency script is in CI with all twelve passing in order;
  57 Edge cases (7 new); 125 unit tests; build; 191/198 browser cases (6 `@visual` without Linux baselines, one unrelated fixture flake passing 3/3 on rerun), finance specs 16/16; 0 audit findings.
- Open: Codex design and code review (G3 two-person hold release, G9 request expiry or
  withdrawal); CI; `paymentFunctionError` loses Edge error codes (shared helper, own fix);
  a stuck `reconcile` refund cannot be re-sent; part 2 (refund authorization, chargeback
  allocation, ACH preparation, bank outcomes, retry).
- Next: CI and Codex review of the PR; then part 2.

## Current slice — TRACE-077 finance commands, part 2A (2026-09-21, PR open)

- Branch `codex/phase5-finance-refunds`, base main `f945910`, worktree `../mercurius-finance-refunds`.
- Owner direction 2026-09-17: merge PR #32 after final CI (done), then start part 2A. Answers:
  G3 hold release needs one operator; G9 requests and approvals expire after 24 hours; refund
  authorization keeps its existing dual review.
- Change: migration `20260917001000`: one-operator hold release; 24-hour request window with
  approvals bound to their request; reviewed refund, cancellation refund and chargeback requests
  through unchanged kernels; reissue of a `reconcile` refund after a not-found Stripe readback
  taken 24 hours after preparation (only kernel change: `money_prepare_refund` window). Panel
  gains release, refund form, cancellation list, chargeback form, expiry and reissue.
- Evidence: `governance/PHASE-5-FINANCE-REFUNDS.md` (R1–R6) and the TRACE-077 section of
  `PHASE-5-VALIDATION.md`. 1534 SQL assertions across 35 suites (044 new, 126), 17/18 mutants
  killed (1 equivalent), 13 concurrency scripts in CI order, 129 unit tests, build, 198/198
  non-visual browser cases, 0 audit findings.
- Open: Codex review (R1 authority note on MPS high-risk, R5 single-operator reissue); CI;
  failed-refund recovery; `paymentFunctionError`; part 2B (ACH preparation, bank outcomes, retry).
- Next: part 2B after review.

## Current slice — TRACE-078 finance commands, part 2B (2026-09-21, PR open)

- PR #33 (TRACE-077) merged 2026-09-21 (main `da94fd8`); the "PR open" wording above predates it.
- Branch `codex/phase5-finance-ach`, base main `da94fd8`, worktree `../mercurius-finance-ach`.
- Owner direction 2026-09-21: part 2B (ACH preparation, bank outcomes, retry) after #33 merged.
- Change: migration `20260921001000`: a reviewed weekly batch request bound to each payout's
  amount, payee and bank authorization; one-operator bank outcomes where submission re-proves
  eligibility before sending; a reviewed retry bound to the failed attempt; an `ach` readback
  with reference hints only. Kernels unchanged. New FinanceAchCommands section.
- Evidence: `governance/PHASE-5-FINANCE-ACH.md` (B1–B8) and the TRACE-078 section of
  `PHASE-5-VALIDATION.md`. 1708 SQL assertions across 36 suites (045 new, 174), 30/30 mutants
  killed, 14 concurrency scripts in CI order, 135 unit tests, build, 202/202 non-visual browser
  cases, 0 audit findings.
- Open: Codex review (one-operator settlement, reference before sending, G5 holds on statement
  payouts); CI; replacement statements and prepared-attempt withdrawal; already-paid recovery.
- Next: CI and Codex review of the PR.

## Current slice — TRACE-079 ACH withdrawal and replacement statements (2026-09-21, PR open)

- PR #34 (TRACE-078) merged 2026-09-21 (main `7f696e1`); the "PR open" wording above predates it.
- Branch `codex/phase5-replacement-statements`, base main `7f696e1`, worktree
  `../mercurius-replacement-statements`. Committed and pushed; PR open against `main`.
- Owner decisions 2026-09-21: a withdrawal needs two finance operators; prepared, failed and
  returned transfers can be withdrawn (never submitted, unknown or settled).
- Change: migration `20260921002000`:
  - a reviewed `money_operator_request_ach_withdrawal`, bound to the transfer and its status;
  - the service kernel `money_withdraw_ach`, which records an immutable withdrawal and a
    `withdrawn` event and posts no journal;
  - a `replaces_item_id` chain trigger, so a payout has at most one live statement and its
    replacement goes on a later weekly batch through the unchanged kernel;
  - refund, chargeback, hold and batch guards now test a live statement. Payee reassignment stays
    closed.
  - The finance page gains a withdrawal form and shows withdrawn and replacement statements.
- Evidence: `governance/PHASE-5-ACH-REPLACEMENT.md` (W1–W7) and the TRACE-079 section of
  `PHASE-5-VALIDATION.md`:
  - 1856 SQL assertions across 37 suites (046 new, 148); 25 of 26 mutants killed (1 equivalent);
  - 15 concurrency scripts in CI order;
  - 138 unit tests; build; 204/204 non-visual browser cases; 0 audit findings.
- Open: CI; Codex review (W4 closed reassignment, W5 late outcome on a withdrawn
  transfer); already-paid recovery; bank statement reconciliation; failed-refund recovery;
  `paymentFunctionError`.
- Next: CI and Codex review of the PR, then already-paid recovery.

## Current slice — TRACE-080 already-paid payout recovery (2026-09-21, PR open)

- PR #35 (TRACE-079) merged 2026-09-21 (main `68f0da3`); the "PR open" wording above predates it.
- Branch `codex/phase5-already-paid-recovery`, base main `68f0da3`, worktree
  `../mercurius-already-paid-recovery`.
- Owner decisions 2026-09-21: cover a refund and a lost chargeback after a settled payout and a
  late bank payment of a withdrawn transfer; the late payment is a separate reviewed event; an
  amount owed closes only by a reviewed repayment or write-off (two operators, part amounts); no
  hold on the provider's other payouts.
- Change: migration `20260921003000`:
  - refunds and chargeback allocation now post on a settled payout; the provider's share becomes
    the debit balance of that payout's provider payable (the amount owed);
  - a reviewed `money_operator_request_ach_late_settlement` and kernel record a withdrawn
    transfer the bank paid, without changing the attempt;
  - a proceeds guard on every statement, attempt and submission writer refuses any transfer that
    would pay more than the payout's proceeds (`already_paid`);
  - a reviewed `money_operator_request_payout_recovery` and kernel record a repayment or a
    write-off to the new `provider_recovery_loss` account, bound to the amount owed and a key;
  - reconciliation counts late payments and recoveries, and lists a `provider_owes` exception;
    the finance page gains "Amounts providers owe".
- Evidence: `governance/PHASE-5-PAYOUT-RECOVERY.md` (R1–R8) and the TRACE-080 section of
  `PHASE-5-VALIDATION.md`.
- Open: CI; Codex review (R3 late payment of a returned transfer, R4 guard, R8 `reversed`); a
  return recorded after a repayment; bank statement reconciliation; provider-facing wording;
  failed-refund recovery; `paymentFunctionError`.
- Next: CI and Codex review of the PR, then bank statement reconciliation or failed-refund
  recovery.

## Current slice — TRACE-081 bank statement reconciliation (2026-09-22, PR #37 open)

- PR #36 (TRACE-080) merged 2026-09-21 (main `5e29da3`).
- Branch `codex/phase5-bank-statements`, base main `5e29da3`, worktree `../mercurius-bank-statements`.
- Owner decisions 2026-09-22 (asked before implementation, all four as recommended): the bank's CSV
  is parsed in the browser and never uploaded; only payout-related lines are imported; a line is
  evidence only; a period is closed by a two-operator review, refused while any exception is open.
- Change: migration `20260922001000`:
  - immutable statement periods, imports, lines (posting date, debit or credit, amount, bank
    reference only), matches, dismissals and closes; periods cannot overlap;
  - a line pairs with a recorded settlement, return, late payment (TRACE-080) or repayment of the
    same direction and reference, in date order; a differing amount is an exception, not a match;
  - `money_operator_resolve_bank_line` runs the existing bank outcome and late payment commands
    with the line as their evidence; manual matches and dismissals are one operator with a reason,
    and a line naming a transfer can never be dismissed;
  - the reviewed `bank_statement_close` binds the lines and totals, is refused while the period is
    open or anything is unresolved, and stores the statement's pairings;
  - readbacks: `statements` in `money_finance_operations`; `bank_line` and `bank_unevidenced`
    exceptions in `money_finance_reconciliation`.
  - `/admin/finance` gains a Bank statements section; `src/lib/bankStatementCsv.ts` reads the file.
- Evidence: `governance/PHASE-5-BANK-STATEMENTS.md` (S1–S8) and the TRACE-081 section of
  `governance/PHASE-5-VALIDATION.md`:
  - 2212 SQL assertions across 39 suites (048 new, 206); 33 of 33 mutants killed (five survivors on
    the first run each gained a case);
  - 17 concurrency scripts in CI order, clean reset and replay;
  - 159 unit tests (17 new), build, 216/216 non-visual browser cases (8 new; the `mds.spec.ts`
    Escape/focus flake passed 3/3 on rerun), 0 audit findings.
- CI run 35801711815 on `c979900` passed all three jobs; its first attempt failed only the
  unrelated `onboarding-checklist` "Response has been disposed" fixture flake, which passes 3/3
  locally and passed on rerun. Recheck CI on the final head after this note.
- Open: Codex review (S1–S8, especially correcting an amount mismatch or a
  conflicting outcome, and releasing a match or dismissal); the owner's real bank export format;
  authorized owner bank workflow acceptance with a real statement; failed-refund recovery;
  `paymentFunctionError`.
- Next: CI and Codex review of the PR.

## Slice — TRACE-082 failed-refund recovery (2026-09-22, merged as PR #38)

- PR #37 (TRACE-081) merged 2026-09-22 (main `28c52e9`).
- Branch `codex/phase5-failed-refund-recovery`, base main `28c52e9`, worktree
  `../mercurius-failed-refund-recovery`. The `paymentFunctionError` fix (TRACE-076 finding) is
  folded in at the owner's request.
- Owner decisions 2026-09-22 (asked before implementation, all four as recommended):
  - resend or release;
  - a resend is one operator (the refund's author or approver), a release is two;
  - either needs a Stripe readback showing the current send failed or canceled;
  - a refund that fails after it succeeded is a finding.
- Change: migration `20260922002000`:
  - the immutable `money_refund_releases`, and `money_refund_reissues.failed_reference`, so a
    resend shares the reissue generations;
  - `money_operator_resend_refund`, and the reviewed `refund_release` (request, and the
    service-only `money_release_refund` kernel);
  - guard triggers: an earlier send's failed refund is never recorded as the current one, and a
    released refund is never prepared or settled;
  - released authorizations are excluded from every pending check and refund cap (fourteen
    generated substitutions);
  - readbacks: resend and release state, release details and recent releases in
    `money_finance_operations`, and `refunds.released` in reconciliation.
- Also changed:
  - `refund-invoice`'s readback skips earlier failed refunds;
  - `paymentFunctionError` reads the `Response` first, and the finance panel's workaround is gone;
  - `/admin/finance` gains Resend refund and Request release.
- Evidence: `governance/PHASE-5-FAILED-REFUND-RECOVERY.md` (F1–F8) and the TRACE-082 section of
  `governance/PHASE-5-VALIDATION.md`:
  - 2335 SQL assertions across 40 suites (049 new, 123); 37 of 39 mutants killed, the other two
    equivalent;
  - 18 concurrency scripts in CI order, clean reset and replay;
  - 169 unit tests (10 new), build, and 220/221 non-visual browser cases (4 new; the `mds.spec.ts`
    Escape/focus flake passed 3/3 on rerun), 0 audit findings.
- Open:
  - Codex review of F1–F8, especially F3's guard, F5's substitutions, and whether a released
    cancellation refund should be offered again;
  - a reviewed path for a refund that fails after it succeeded;
  - provisioning finance operators;
  - Stripe test-mode acceptance.
- CI run 35810165963 on `740eb2b` passed all three jobs on its first attempt:
  - backend and lifecycle: 2335 SQL assertions across 40 suites on the clean reset and again on
    the clean replay, and all 18 concurrency scripts including the new failed refund script;
  - application: 221 of 221 non-visual browser cases (no flake).
- Next: Codex review of PR #38.

## Slice — TRACE-083 late reversals (2026-09-23, merged as PR #39)

- PR #38 (TRACE-082) merged 2026-09-23 (main `a39abf1`).
- Branch `codex/phase5-late-reversals`, base main `a39abf1`, worktree `../mercurius-late-reversals`.
- Owner decisions 2026-09-23 (asked before implementation):
  - a refund that fails after it settled stands, and the customer is owed. The owner first said
    "the provider owes it"; the conflict with CFG-005/008 (charging the provider twice) was raised,
    and this reading was confirmed;
  - every step takes two operators;
  - a return after a repayment reverses the repayment, as a separate reviewed record.
- Change: migration `20260923001000`:
  - late failures hold what Stripe returned in `customer_refund_payable`;
  - a resend's refund event resettles it through a handler routed from `money_process_event`;
  - a release reverses the refund and restores the fee and provider share;
  - repayment reversals, with the TRACE-080 R4 received amount counting them;
  - a `reversal` bank movement;
  - fifteen generated redefinitions.
- `/admin/finance` gains "Refunds that failed after they settled" and "Repayments Mercurius owes
  back".
- Evidence: `governance/PHASE-5-LATE-REVERSALS.md` (L1–L8) and the TRACE-083 section of
  `governance/PHASE-5-VALIDATION.md`.
- Open:
  - Codex review of L1–L8 and the review questions: a provider top-up where `payout_paid` refuses a
    release; whether a chargeback should block a release;
  - a write-off made unnecessary by a later return;
  - provisioning finance operators;
  - Stripe test-mode and owner bank acceptance.
- CI: `backend` failed on main (since the PR #38 merge at 18:03 UTC) and on this branch before any
  test ran. ghcr.io refused Supabase image pulls with `toomanyrequests`, even when authenticated.
  `.github/workflows/ci.yml` now pulls the same images from public.ecr.aws, retries the stack start
  up to three times, and prints redacted start errors on failure. Skipped jobs were `lifecycle`
  and `application` waiting on `backend`.
- CI run 35915476088 on `99279d7` passed all three jobs: 2531 SQL assertions across 41 suites on the
  clean reset and the replay, all 19 concurrency scripts, lifecycle, and the application job. The
  push run of the same commit was cancelled by the workflow's concurrency group, not failed.
- Next: Codex review of PR #39.

## Slice — TRACE-084 application document retention (2026-09-23, merged as PR #40)

- PR #39 (TRACE-083) merged 2026-09-23 (main `44e4efa`).
- Branch `codex/phase5-application-retention`, base main `44e4efa`, worktree
  `../mercurius-application-retention`.
- Merged as PR #40 at `76c833a` on 2026-09-24 00:10 UTC. Both final-head CI
  runs and post-merge main run 35937218157 passed all three jobs.
- Owner decisions 2026-09-23 (asked before implementation, all four as recommended):
  - the 90 days start at a recorded rejection (or an onboarding rejection); legacy rejections
    are not backfilled;
  - an operator marks an application abandoned with a reason; no inactivity timer;
  - a file that is compliance evidence is never purged;
  - holds can be placed on an application, and a provider hold covers its applications.
- Change: migration `20260923002000`:
  - immutable closures, application hold events and application retention actions;
  - `vendor_close_application` replaces the direct status update;
  - `vendor_application_retention_prepare`/`_record` on the TRACE-074 mechanics;
  - application hold place and release;
  - an evidence guard trigger;
  - queue and overview readbacks.
- Route `/api/vendor-applications/retention`. The Applications dialog gains Closure and
  retention; Document Retention gains Application documents.
- Evidence: `governance/PHASE-5-APPLICATION-RETENTION.md` (C1–C8) and the TRACE-084 section of
  `governance/PHASE-5-VALIDATION.md`:
  - 2678 SQL assertions across 42 suites (051 new, 147); 22 of 22 mutants killed;
  - 20 concurrency scripts in CI order, clean reset and replay;
  - a local route/Auth/Storage round trip (15 checks);
  - 182 unit tests (5 new), build, and 239/239 non-visual browser cases (11 new), 0 audit
    findings.
- Open:
  - Codex review of C1–C8;
  - never-submitted uploads;
  - the admin `UPDATE`/`DELETE` policies on `vendor_applications`;
  - hosted deployment.
- Next: Codex code review of the merged TRACE-084 slice and the remaining Phase 5 gates.

## Workflow update — 2026-09-10

Owner assigned Codex architecture and code review, with Claude implementing the
slices. The managed Next.js block now lives in `CLAUDE.md`; its `@AGENTS.md` import
preserves shared Mercurius authority. The installed Next.js generator recognizes
this placement and retains the block there. Shared role instructions and the agent
guide reflect this workflow.
