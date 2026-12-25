# Pricing page: Concept C pricing explorer (TRACE-203, provisional) — 2026-12-25

**Owner instruction (2026-12-25):** rebuild public `/pricing` as the "Concept C" premium pricing explorer from the supplied brief and standalone HTML prototype. The Concept C direction is approved; specific rendering details and the new image placement need visual acceptance.
**Status:** merged to `main` on the owner's instruction (PR #350, 2026-12-25), which released it (DEC-2026-037). Codex review, the trace number and the items in §§3–4 remain open. Presentation, accessibility and catalog usability only: no migration, no change to a price, fee, eligibility rule, published/active filter, promotion, policy, RPC, route, sign-in or analytics event.
**Trace number:** TRACE-203 is the next free number and is provisional until Codex confirms it.

## 1. What changed

| Part | Implementation |
|---|---|
| Hero | White band. "Know what your home services cost." with the brief's support copy, the three assurances kept verbatim from the previous page, and one image from 1024 px up (§3). On smaller screens the image is not rendered, so search comes first. |
| Explorer | One client component on a cool-neutral band (`bg-slate-soft`). Search (name, category, description; case-insensitive; every word must match; no aliases), availability filter, category list (sidebar from 1024 px, select below), quick searches, three summary buttons with counts, result count announced as a status, optional A–Z sort, 12 rows at a time with "Show more services". |
| Results | A real table with one-time and recurring columns; on narrow screens each rate carries its own "One-time" / "Recurring" label. Live prices first, then quotes, then not available. Every row has a Details button. |
| Details | The shared dialog. Shows the same rates or state as the row, what it means, and one link: the existing early-access link with that service preselected (`earlyAccessHref([service.id])`). Opening it reads and writes nothing. |
| After the explorer | "What goes into your price?" (three factors), four questions as native `<details>`, one closing "Join early access". |
| States | Loading, lookup failed (with "Try again"), empty catalog, and no results each have their own panel. |

Removed from the route: the sage hero, the per-category tables, the four factor cards, the dark closing band with two buttons, and `NegotiatedRatesSection` (the file is untouched and now has no route using it). The page is a server component; only the explorer runs in the browser, and it calls `useServiceCatalog()` once.

**Defect fixed.** When the catalog read failed, the previous page showed every service as "Not available yet in your area" with "0 services with live coverage" (captures `before-*-lookup-error.jpg`). The explorer now shows a lookup error with a retry and no counts or rows. A read that fails during the 60-second refresh also switches to the error panel instead of leaving stale rows.

**Shared code touched.** `useServiceCatalog` returns one more field, `empty`: true when the read succeeded and the catalog holds no services. Without it a successful empty catalog was indistinguishable from the built-in fallback list. Additive; `PlanBuilder`, `ServicesCatalog`, `DashboardSuggestions` and the request page ignore it. No query, filter or eligibility line in the hook changed.

## 2. Claims and their sources

| Shown | Source |
|---|---|
| Rates, cadences, which services have a live price, a quote or neither | `useServiceCatalog` only, through `src/lib/pricingPage/model.ts`. Nothing from the prototype's numbers, rows or links is in the application (unit test scans the sources for amounts and external URLs). |
| "From $…" wording | `priceKindLabel("starting_at", …)` in `src/lib/pricingContent.ts`, unchanged |
| Counts in the three summary buttons | Computed from a successful catalog response; they always add up to the catalog total |
| "Not available yet in your area" | CFG-002 |
| "No hidden fees", "Quotes approved before work starts", "Scope agreed upfront" | The previous `/pricing` page, verbatim |
| Booking opens by invitation; joining early access creates no request or booking | Early-access wording already on the public pages (TRACE-200) |
| Lee County, Florida; coverage varies by address | Approved launch geography; no address check on this page |

## 3. Image

The prototype reuses `public/images/homeowners/landscape-lawn-half-720.webp` (TRACE-201; AI-generated; owner-approved for `/homeowners`). It is used here as the hero image from 1024 px, captioned "Representative image", with no new file. This placement is **pending owner review** and is recorded as such in `docs/imagery/homeowners-imagery-manifest.json`.

No-image fallback: set `PRICING_HERO_IMAGE` to `null` in `src/lib/pricingPage/imagery.ts`. Capture: `after-1440-no-image-fallback.jpg`.

## 4. Deviations and decisions

- **D-1 "Sourcing" is not used (owner, Codex).** The brief and prototype name the third state "Sourcing". CFG-002 requires “Not available yet in your area” and forbids implying that sourcing is underway. The filter and summary say "Not available yet"; rows and details say "Not available yet in your area". Authority followed over the brief.
- **D-2 Hero image placement (owner).** See §3. Commercial-use terms and AI disclosure are still open from TRACE-201 D-1.
- **D-3 Shared hook gained `empty` (Codex).** See §1.
- **D-4 Header.** The shared header keeps the site's warm off-white background and lists Pricing under "More"; the prototype draws a white header with Pricing as a top-level link. Not changed here.
- **D-5 Row icons omitted.** The prototype draws an icon per service. The old page loaded the whole icon library to do that; rows are text only.
- **D-6 Quick searches.** Shown only for House Cleaning, Lawn Care, Pool Service and Handyman when those services exist in the catalog. Each is a 44 px target (smaller in the prototype). A quick search clears the other filters and searches the service's name, so it can also list a neighbour ("Lawn Care" also finds Mulching & Bed Care in Lawn & Landscape).
- **D-7 Summary buttons filter in place.** They do not scroll the page.
- **D-8 Closing button** uses the site's green commitment button, not the prototype's white one.
- **D-9 Dark theme not rendered.** The site is light only (DEC-2026-026); tokens used are theme-aware.
- **D-10 Local toolchain.** Run with Node 22 and the session's Chromium; the repository asks for Node 24 and its own pinned browser. CI is the reference run.
- **D-11 No preview deployment.** Branches other than `main` do not deploy (DEC-2026-037). A local build and captures stand in.

## 5. Evidence

Synthetic fixture only: `tests/fixtures/pricing-explorer-catalog.json` (30 services, 6 with live prices, 5 quote, 19 not available). No hosted read or write.

- `tests/unit/pricing-page.test.ts` — 25 tests: prices and cadence labels, no amount for quote or unavailable services, totals reconcile, search, filters, sort, paging, quick searches, links, lookup states, CFG-002 wording, source scans.
- `tests/e2e/pricing.spec.ts` — 31 tests: axe and reflow at 320, 390, 768, 1024 and 1440 px; 44 px targets; totals from one catalog read; cadence labels; phone rate labels; search; filter and summary in step; category select; sort and "Show more" keeping keyboard place; details for each state (focus kept inside, Escape, focus returned, link target, no request); loading; failed read of each endpoint and retry; empty catalog; keyboard order; layout.
- Run 2026-12-25: `npm run check` passed (secret scan, lint, typecheck, 123 unit files / 2,334 tests, build). Pricing spec 31 passed. `admin-operations`, `early-access`, `light-only`, `services-page`, `catalog-cadences` specs 120 passed. The full browser suite was not run locally.
- Captures in `docs/agent/evidence/trace203-pricing-explorer/`: before (default and failed lookup) and after (default, filtered, no results, details, failed lookup) at 1440, 768, 390 and 320 px; empty catalog and no-image fallback at 1440 px.

Not checked: Safari, Firefox, a screen reader, real devices, dark theme, hosted data.
