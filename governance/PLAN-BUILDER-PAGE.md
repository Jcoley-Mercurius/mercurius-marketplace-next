# Dedicated Plan Builder page (TRACE-165) — 2026-12-07

**Owner instruction (Josh, 2026-12-07 ET):** shape and then build a dedicated Plan Builder page for public visitors, ready for when booking goes live; "Everything opens at once, go ahead and build it." The owner chose the plan-first workspace with the guided first screen from the design comparison in the same session.
**Status:** implemented on branch `claude/cool-dijkstra-j8mfe0` for Codex review. No migration, hosted action, merge or deploy. Public booking is **not** opened by this change (§4).

## 1. What was built

`/plan-builder` (new route). Existing surfaces are untouched: the homepage `PlanBuilderSection`, its `#bundle-builder` anchor, `/request`, `/early-access` and the shared `ServicePlanning` components behave as before.

| Part | Behavior |
|---|---|
| First screen | Page heading, the ZIP field ("Where is the home?", optional) and three starting points: routine care, a one-time job, "I know what I need". |
| Plan | The page's main column: lines grouped as **Recurring care**, **One-time jobs** and **Quote or provider needed**, each with cadence choices (when the catalog publishes more than one), its status, its price and Remove. |
| Add services | A rail (below the plan on small screens) with search across every service and the three starting-point filters. |
| Totals | "Priced today" per cadence. Cadences are never added together; quotes, unavailable lines and unfinished checks are counted in words. |
| Handoff | One action at the foot of the plan, and in a fixed summary bar below `lg`. |

## 2. Truthfulness rules the page follows

- **Catalog source:** `useServiceCatalog` (the same read as the homepage builder). A price is shown only for a service the catalog marks fixed with a live price; a quote or unsourced service never shows a reference price (unit and browser tests).
- **Statuses in words and an icon:** "Available now" / "Available in `<ZIP>`", "Quote required", "Not available yet" / "Not available yet in your area". Never color alone.
- **ZIP:** each plan line is checked with the existing public `find_public_eligible_providers(service, cadence, ZIP)`. The lowest eligible fixed price is shown; otherwise a quote path; otherwise "Not available yet in your area". Without a ZIP the page says prices are the lowest published. Every service stays visible and addable (CFG catalog rule); the request flow remains what refuses an unavailable line.
- **Out-of-county ZIPs:** the page has no public Lee County check (`r0_zip_in_lee` is service-role only), so an outside ZIP reads as "Not available yet in your area" for every line. It does not claim the ZIP is in or out of the service area.
- **Cadence for unpriced services:** the catalog publishes a cadence only with a price. Quoted and unsourced lines therefore show "Schedule agreed with your quote", sit in their own ledger section and appear under both starting points.
- **A failed lookup** is reported on its line with "Check again"; a failed catalog read is reported in the rail with "Try again". Neither is presented as a status.

## 3. Handoff contract

`planHandoff` in `src/lib/planBuilder.ts`:

| Visitor | Action | Destination |
|---|---|---|
| Admitted account (`bookingState` = invited) | **Continue to request** | `/request`, with the plan saved to the existing `homePlanSelection` session entry: services, cadences, a valid ZIP. No provider is bound. |
| Anyone else, including a failed or unfinished admission read | **Join early access** | `/early-access?service=…` (existing `earlyAccessHref`; service IDs only). |

This is the homepage builder's TRACE-103 rule, unchanged (MDS R0 addendum; early-access reconciliation conflict 1).

## 4. Public booking is a separate, unbuilt step

The owner states booking will open to everyone at once within days. The current authorities still require **Join early access** on public entry points, and `/request` shows a closed state to any account without an admission. This slice therefore ships with `PUBLIC_BOOKING_OPEN = false`. When it is `true`, every visitor gets **Continue to request**.

Turning it on is correct only in the release that also:

1. records the owner decision that ends R0 recruiting for booking (DECISION-LOG, and the MDS R0 addendum label rule);
2. opens `/request` (its TRACE-103 gate) and the R0.1 request/checkout admission to the public;
3. settles how the plan survives sign-in: the session entry is same-tab and is cleared when the request page imports it, so a visitor who confirms an email in another tab arrives without it.

None of the three is done or authorized here.

## 5. Deviations from the approved design board

- Small screens place "Add services" below the plan instead of in a bottom sheet (no modal for a task that needs no interruption); an empty plan links down to it.
- The rail states each service's catalog status. Per-ZIP status appears on plan lines only, because the lookup is per service and cadence.
- No "previewing" line: a service is added from the rail in one step.
- Eligible-provider cards per line (homepage builder) are not on this page.

## 6. Not done, needs a decision

- **Entry points.** Nothing links to `/plan-builder` yet and it is not in the sitemap. Whether the homepage section becomes a callout to this page is undecided.
- **Light or dark.** The page uses the homepage builder's dark surface, as on the approved board. DESIGN.md's default ground is cream.

## 7. Evidence (this branch, synthetic data only)

- Unit: `tests/unit/plan-builder.test.ts` (14 tests).
- Browser: `tests/e2e/plan-builder.spec.ts` (11 tests: first screen at 320/390/1280, starting points and focus, rail statuses, ZIP results and totals, lookup failure and retry, both handoffs, small-screen reflow, 44px targets, axe WCAG 2.2 AA with no violations).
- Exact commands and results: see the handoff entry for this slice.
