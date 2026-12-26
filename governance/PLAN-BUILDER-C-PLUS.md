# Plan Builder 2.0, Concept C+ (TRACE-214, provisional) — 2026-12-26

**Owner decision:** the handoff states "Owner decision: Approved (Josh Coley, December 26, 2026 ET)" for the Concept C+ experience direction, and the owner instructed in the implementation session: "Please follow the implementation prompt." Recorded in [`OWNER-APPROVALS.md`](OWNER-APPROVALS.md).
**Status:** implemented on branch `claude/magical-pasteur-oyk3nf` from `main` `f4ac6e7` (PR #362) as PR #363. On 2026-12-26 the owner approved the built page, the image placements and the wording in D-4 and D-14, and instructed the merge once CI is green (see `OWNER-APPROVALS.md`); the Codex exact-commit review is owed after release. No migration or hosted action. Public booking is **not** opened (`PUBLIC_BOOKING_OPEN` stays `false`).
**Trace number:** TRACE-214 is provisional. A home page redesign running in another session may also claim 214; the owner or Codex confirms the number.
**Relation to TRACE-165:** this changes the presentation and flow of `/plan-builder`. The contract in [`PLAN-BUILDER-PAGE.md`](PLAN-BUILDER-PAGE.md) §2 to §4 (catalog projection, per-line ZIP lookup, totals by cadence, handoff, admission) is unchanged and still governs.

## 1. What was built

One route, five views held in the page's own state (nothing is stored until the review's one action):

| View | What it does |
|---|---|
| Welcome | "Your home. Your needs. Your plan." Two starts ("Guide me", "Customize my plan"), optional ZIP, no account gate, one hero photo. |
| Guide (optional) | Seven home details (lawn and garden, pool, indoor living, outdoor spaces, pets, seasonal residence, home projects). Toggle, clear, skip, back. Answers never add a service. |
| Suggestions | A fixed local mapping from details to catalog service ids, filtered to the services the live catalog lists, each with its reason. Add or remove is explicit. With no answers or no match: the catalog's own popular services, labelled "Common starting points". |
| Studio | Catalog on the left (search across all services, the catalog's own categories, All / Routine care / One-time jobs, a details dialog); the editable plan on the right in three groups: Recurring care, One-time projects, Quotes & coverage to resolve. Below 1024 px: two views, "Explore services" and "My plan", with a fixed bar holding the count and the next step. |
| Review | The same groups, read-only, with Edit per line, the ZIP state, known costs by cadence and one action: "Join early access" or, for an admitted homeowner, "Continue to request". Reviewing submits nothing. |

### Files

| File | Change |
|---|---|
| `src/lib/planBuilder.ts` | Added, without changing an existing export: `categoryId` and `popular` on `PlanService` (not written to the request draft), `planSection`, `PLAN_SECTIONS`, `lineOutcome`, `lowestPublished`, `matchesCatalog`, `catalogCategories`. |
| `src/lib/planBuilderGuide.ts` (new) | The seven details, the detail-to-service mapping with reasons, `suggestionsFor`, `commonStartingPoints`. |
| `src/lib/planBuilderImagery.ts` (new) | Which existing repository photo each placement uses. |
| `src/components/planning/PlanBuilder.tsx` | Rewritten as the state container. The lookup effect (`serviceId:frequency:zip` keys, in-flight set, current-key rendering) and `continuePlan` are carried over; early access now receives the plan's line ids, in order. |
| `src/components/planning/planBuilderModel.ts`, `planBuilderUi.tsx`, `PlanBuilderWelcome.tsx`, `PlanBuilderGuide.tsx`, `PlanBuilderStudio.tsx`, `PlanBuilderReview.tsx` (new) | The view model type, shared pieces and the five views. |
| `tests/unit/plan-builder.test.ts`, `tests/e2e/plan-builder.spec.ts` | 16 unit tests added (31); browser spec rewritten for the C+ flow (22 tests). |
| `docs/imagery/plan-builder-imagery-manifest.json` (new) | Placement and provenance of every photo. |

Not changed: `src/app/plan-builder/page.tsx` (route, metadata, header, footer, main landmark), the home page callout and `#bundle-builder` anchor, navigation, sitemap, the analytics page list, `useServiceCatalog`, `useTrialAccess`, `planHandoff`, `buildPlanDraft`, `earlyAccessHref`, the `/request` importer, any RPC, schema or dependency.

## 2. Guardrails and how each is met

| Rule | How |
|---|---|
| Catalog and prices only from `useServiceCatalog` | Cards, details and lines read `toPlanService` output. No price, discount, provider or rating appears in the page's code. A quoted or unsourced service shows no amount (browser test asserts no `$`). |
| All catalog services visible and addable (CFG-002) | Every listed service has a card and an Add control, whatever its supply. No eligible supply reads "Not available yet" and, once a ZIP is checked, "Not available yet in your area". |
| Existing per-line lookup only | `find_public_eligible_providers(_service_id, _frequency, _zip_code)` is called once per selected line when the ZIP has five digits. Nothing is read for unselected services, before a ZIP, or for a partial ZIP (asserted by request count). |
| No stale answer shown as current | Results are stored under `service:cadence:ZIP` and a line reads only its current key. A held answer for a ZIP the homeowner has since changed is never shown (browser test). |
| Totals by identical cadence | `planTotals` unchanged. Quote, unavailable, checking and failed lines carry no amount and are counted in words. |
| Admission unchanged | `planHandoff(trial access)` decides. A failed, malformed or non-active read goes to early access (three browser tests). Early access receives service ids only. The request draft is written only by the review's action and has the same shape as before. |
| No new storage, tracking, AI, ranking, provider binding | Home details, plan and ZIP live in React state on the page. No local storage, no new event, no new query parameter. |
| Prototype not shipped | No prototype markup, CSS, sample data, toolbar, sample ZIP or mock toggle is in the repository. The components were written against the existing MDS tokens. |

## 3. Acceptance mapping

Evidence: `tests/unit/plan-builder.test.ts` (U), `tests/e2e/plan-builder.spec.ts` (E), captures in `docs/agent/evidence/trace214-plan-builder-c-plus/` (S).

| IDs | Evidence | State |
|---|---|---|
| PB2-A01, A02 | E "welcome offers two ways to start…" at 320, 390, 768, 1280; E `openStudio` focus assertion; S 01 | Met |
| A03 to A05 | E "the guide suggests…", "skipping the guide…"; U "C+ suggestions"; S 02 to 05 | Met |
| A06 | E "the studio filters by real category…"; U "C+ catalog"; S 13 | Met |
| A07, A08 | E guide test (back keeps answers and choice), review test (Edit keeps four lines); live region announces add and remove (not asserted by text) | Met; announcement text checked by reading the code only |
| A09 | E cadence select on Pool Service; details dialog lists each published cadence "per visit"; U existing cadence tests | Met |
| A10 to A13 | E "the plan keeps fixed prices apart…", "a ZIP answer that arrives after…", "a failed ZIP check…", "a failed catalog read…" | Met |
| A14 to A16 | E plan test (groups, counts, totals, a line leaving the totals); U "C+ plan sections", existing totals tests | Met |
| A17 | E review test; empty review state exists (`data-review-empty`) | Met; the empty review is not reachable through the interface (Review is disabled at zero) and is untested |
| A18, A19 | E review test (URL, no write request), three fail-closed admission tests; "Checking booking access…" disabled state by code reading | Met; the checking state has no browser test |
| A20 | E "an invited homeowner continues to the request…" | Met |
| A21 | Not tested here. The draft carries every selected line as before and `/request` and the backend decide; neither was changed. | Open: not exercised |
| A22 | S at 1440, 1280, 1024, 768, 390, 320 for every view; overflow measured 0 px in all 64 captures; E reflow tests at 320, 390, 768 | Met for the listed states. Long service names and the loading state were not captured |
| A23, A24 | E axe WCAG 2.2 AA on welcome, guide, suggestions, studio, plan, details dialog and review; 44 px targets asserted on every visible control at 320, 390, 768; focus moves to the view heading; dialog returns focus; S 12 (focus ring). Tests run with reduced motion. | Automated checks met. **Not checked:** screen reader, real phone, Safari, Firefox, browser zoom |
| A25 | E "the header and the homepage callout…" (title, one main, footer, current-page link, callout anchor); sitemap and metadata files untouched | Met |
| A26 | Prototype opened in Chromium at 1440, 768, 390, 320 before coding; S compared by eye | Met; founder visual acceptance given 2026-12-26 from the captures |
| A27 | Manifest; E hero image decodes; U "C+ imagery" | Met; placements owner-approved 2026-12-26 (§5) |
| A28 | §6 | Met |

## 4. Deviations and decisions for review

| # | Deviation | Why |
|---|---|---|
| D-1 | The ZIP is checked automatically once it has five digits. The prototype's "check" button and sample ZIP are not built. | The existing lookup is automatic; the button was a fixture control. |
| D-2 | A line that is being checked or whose check failed sits in "Quotes & coverage to resolve" until it has a price. A line can therefore move between groups when its cadence or ZIP answer changes. Focus stays on the cadence control. | Requirement PB2-P07: only a priced line is shown as fixed. |
| D-3 | Before a ZIP, a priced line reads "Lowest published price. Your area isn’t checked yet." (TRACE-165 said "Available now".) | No local claim before a valid ZIP. |
| D-4 | Prices read "$35.00 per visit" (TRACE-165: "per week"). A same-cadence total of several services reads "$80.00 for 2 visits". | DEC-2026-035: a price is per visit; the cadence says how often. Wording for the combined row is the implementer's; owner-approved 2026-12-26. |
| D-5 | When the catalog read fails or is empty, the page shows the failure and a retry, not the hook's built-in fallback list. After one good read, a failed refresh keeps the last good catalog and says so. | No stand-in catalog; a plan is not wiped by a failed refresh. |
| D-6 | A selected service that the catalog no longer lists is flagged and is not handed on. | It cannot be priced or requested. |
| D-7 | Step buttons use the navy `default` style; the handoff uses the sage `commitment` style. No coral button. | Founder direction recorded in MDS §3.4. |
| D-8 | Six services have a photo; every other service shows its category icon. | Only reviewed repository photos are used; none was sourced or generated. |
| D-9 | The category filter row scrolls sideways inside its own strip below 640 px. | In the prototype this row widened the page (165 px at 390, 231 px at 320). |
| D-10 | The browser's Back button leaves the page; it does not step between views. Views have on-page back links. | No history integration was specified; the state is in memory only. |
| D-11 | The page's `h1` changes with the view. The document title is unchanged. | Each view is a screen with its own heading for focus. |
| D-12 | The "Suggested" filter is always offered; with no answers it says so and links to the guide. | One stable filter row. |
| D-13 | A sourcing service with no published cadence reads "Schedule to be confirmed"; only a quote path says "Schedule agreed with your quote". | A service with no provider promises no quote. |
| D-14 | The detail-to-service mapping and its reason sentences are in `src/lib/planBuilderGuide.ts`: lawn → lawn-mowing; pool → pool-service; indoor, pets → house-cleaning; outdoor → pressure-washing; seasonal → lawn-mowing, ac-maintenance; projects → handyman. | Taken from the handoff's requirement; the sentences are the implementer's; owner-approved 2026-12-26. |

No blocking product, privacy, commercial or architectural conflict was found.

## 5. Imagery

No image was sourced, generated or requested from outside. All placements reuse files in `public/images/`; see [`docs/imagery/plan-builder-imagery-manifest.json`](../docs/imagery/plan-builder-imagery-manifest.json). Two placements needed the owner's word; both, and the other new placements, were approved on 2026-12-26:

1. **Pressure washing tile** (AI-generated, approved for Find a Pro only) as the Pressure Washing service photo and the "Plan one-time projects" benefit photo.
2. **HVAC category photo** as the A/C Maintenance service photo.

The other placements are new uses of owner-approved photos.

## 6. Verification (2026-12-26, container: Node 22.24.0, npm 10.9.9; the repository asks for Node 24, npm 11)

| Command | Result |
|---|---|
| `npm run check` | First run **failed at `build`**: `NEXT_PUBLIC_SUPABASE_URL is required` (the container has no `.env.local`). Secret scan, lint (0 errors, 7 warnings, all in `prototypes/booking-redesign/`), typecheck and unit suite (126 files, 2409 tests) passed in that run. |
| `npm run check` with the synthetic values from `playwright.config.ts` | Passed: secret scan, lint (same 7 warnings), typecheck, 2409 unit tests, build. |
| `npx vitest run tests/unit/plan-builder.test.ts` | 31 passed. |
| `npx playwright test tests/e2e/plan-builder.spec.ts` | 22 passed. Run through a local config that only adds the container's Chromium path; the repository config is unchanged. |
| Plan Builder, `early-access*`, `public-white-surfaces`, `service-detail`, `provider-profile-route` specs | 249 passed. |
| `request`, `homeowners`, `services-page`, `light-only`, `security-headers` specs, without `@visual` | 222 passed. |
| Whole browser suite | Not run to completion. A mistyped filter started it; the run reported missing Linux baselines for `@visual` tests and a contrast finding in `homeowner.spec.ts` (homeowner portal, which this change does not touch) before it was cut off. Neither was investigated. |

Not done: before captures of the TRACE-165 page (its record holds them), CI, a hosted check, any device or assistive-technology test.
