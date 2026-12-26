# Dedicated Plan Builder page (TRACE-165) — 2026-12-07

**Owner instruction (Josh, 2026-12-07 ET):** shape and then build a dedicated Plan Builder page for public visitors, ready for when booking goes live; "Everything opens at once, go ahead and build it." The owner chose the plan-first workspace with the guided first screen from the design comparison in the same session.
**Revision 1 (owner instruction, 2026-12-07 ET):** link the page from the header, turn the homepage builder section into a callout to it, use the cream ground, and add the page to the analytics page list (§8).
**Later change (2026-12-26):** the page's layout and flow were redesigned as Plan Builder 2.0, Concept C+ (TRACE-214, provisional): [`PLAN-BUILDER-C-PLUS.md`](PLAN-BUILDER-C-PLUS.md). The contract in §2 to §4 below still governs; §1's description of the screen is historical.
**Status:** implemented on branch `claude/cool-dijkstra-j8mfe0` for Codex review. No migration, hosted action, merge or deploy. Public booking is **not** opened by this change (§4).

## 1. What was built

`/plan-builder` (new route). `/request`, `/early-access` and the shared `ServicePlanning` components behave as before. Revision 1 replaced the homepage builder section with a callout (§8).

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

## 6. Not done

- Eligible-provider cards and choosing a specific provider from the builder: the homepage section offered these to admitted accounts; the dedicated page does not (§5, §8).
- The `.plan-builder-dark` and `bg-motif-lines` styles in `globals.css` are no longer used by the builder and were left in place.

## 7. Evidence (this branch, synthetic data only)

- Unit: `tests/unit/plan-builder.test.ts` (15 tests).
- Browser: `tests/e2e/plan-builder.spec.ts` (13 tests: header link, small-screen menu and homepage callout, first screen at 320/390/1280, starting points and focus, rail statuses, ZIP results and totals, lookup failure and retry, both handoffs, small-screen reflow, 44px targets, axe WCAG 2.2 AA with no violations).
- Exact commands and results: see the handoff entry for this slice.

## 8. Revision 1 — entry points, cream ground, analytics (2026-12-07 ET)

| Owner instruction | Change |
|---|---|
| Reach the Plan Builder from the header | **Plan Builder** is the second item in the public header navigation and in the small-screen menu (`Header.tsx`), with the usual current-page state. |
| The homepage builder section becomes a callout | `PlanBuilderCallout` replaces `PlanBuilderSection` on `/`: heading, one sentence and **Build my home plan** (the MDS label reserved for the plan builder) to `/plan-builder`. The `bundle-builder` anchor stays on the callout. `PlanBuilderSection.tsx` and `EligibleProvidersRow.tsx`, used only by the old section, are removed. |
| Cream | The page uses the public light tokens on the cream ground: commitment (sage) action, sage "available", blue "quote", coral only on the starting-point icons. The dark surface is gone. |
| Analytics | `/plan-builder` is in the analytics public-page list (`src/lib/analytics/policy.ts`), so page views and allowed events report under that fixed path. |

Also changed: the contact page's "Check if we're in your area" link goes to `/plan-builder`; the sitemap lists `/plan-builder`.

**Behavior removed with the old section:** on the homepage an admitted account could see eligible-provider cards for a ZIP and continue to the request with a chosen provider. That path now exists only where the request flow and provider profiles offer it. The handoff rule (§3) and `PUBLIC_BOOKING_OPEN = false` (§4) are unchanged.

## 9. Revision 2 — navy band and paper plan (2026-12-07 ET)

Owner instruction: the cream page did not stand out; build the "navy band and paper plan" look (option 3 of three sketches).

- **Band.** A deep navy band (`#14223a`) holds the heading, the sentence and, once the plan is open, the ZIP. Text on it is white.
- **Photo.** The band shows the `/services` hero photo (`hero-home`, TRACE-161) toned into the navy at reduced opacity under a navy gradient. It is decorative (`alt=""`); it illustrates a kind of home, not a home Mercurius has served. No new asset: source, creator and licence are the existing record in `docs/imagery/services-page-imagery-manifest.json` and `governance/SERVICES-PAGE-OPTION-C.md` §4, whose owner review status applies to this use too.
- **Paper.** The first screen's ZIP and three starting points, and then the plan itself, sit on a white sheet that overlaps the bottom of the band. "Add services" stays on the cream ground beside the plan, below the band.
- **Unchanged.** Copy, names, roles, statuses, totals, the handoff (§3) and `PUBLIC_BOOKING_OPEN = false` (§4). Starting-point icons moved from coral to sage.
- **Launch theme.** Light only (DEC-2026-026). The band is a fixed colour, not the dark theme.

Evidence: `tests/e2e/plan-builder.spec.ts` 13/13 on the container Chromium (including axe WCAG 2.2 AA and 320/390/1280 reflow), lint, typecheck and unit suite (1,746) pass. axe cannot compute contrast for text over a photo; the white text sits on the navy gradient, which was checked by eye on desktop and mobile screenshots.

## 10. Revision 3 — homepage callout and hero entry (2026-12-08 ET)

Owner instruction: present the homepage callout in the builder's own look, and add the builder to the hero now.

- **Callout.** `PlanBuilderCallout` keeps its place (third section, after "How it works") and the `bundle-builder` anchor. It is now a full-width navy section with the same toned home photo (decorative; same licence record as §9): heading, one sentence and **Build my home plan** on the left, an **Example plan** sheet on the right.
- **Example sheet states no amount.** It names three kinds of service with a cadence and says "Price shown" or "Quote required". No dollar figure appears, so nothing on the homepage reads as an offer; prices come only from the live catalog on `/plan-builder` (§2). The e2e test asserts the callout contains no "$".
- **Hero.** The hero's actions are now **Join early access** (primary, unchanged), **Build my home plan** (outline, to `/plan-builder`) and **Browse Services**, which became a text link on its own line so three actions fit. The early-access action stays first while public booking is closed (§4).

Evidence: `plan-builder.spec.ts` 13/13 and the early-access specs (72 tests in the run) on the container Chromium; lint, typecheck and unit suite (1,746) pass.
