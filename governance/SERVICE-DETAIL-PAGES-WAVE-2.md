# Service detail pages, Wave 2 (TRACE-207, provisional) — 2026-12-26

**Owner instruction (2026-12-26):** implement the Wave 2 package (implementation prompt, master template, four approved full-page mock-ups, workflow evidence register): four more reviewed service pages on the existing route and template, with connected navigation, and return a draft PR for independent review and founder acceptance before release.
**Status:** implemented in pull request #354. On 2026-12-26 the owner instructed: watch the pull request, fix issues and merge when ready. Merging releases it (DEC-2026-037), and is taken as the owner's acceptance of the Wave 2 copy and the eight photos; Codex review had not happened at that point. No other hosted change. Display and discovery only: no migration, dependency, price logic, fee, eligibility rule, RPC, RLS, checkout, request or booking change.
**Trace number:** TRACE-207 is provisional until Codex confirms it. The work was first numbered TRACE-206; the Find a Pro change (#352) merged first with that number, so this was renumbered before merge. It extends TRACE-205 ([record](SERVICE-DETAIL-PAGES.md)), which stays the description of the route, template and rules.
**Base:** `main` `3ce0d66`.

## 1. Preflight and admission

| Service | Catalog id | Built-in catalog | Public state observed 2026-12-26 00:38 UTC | Admitted |
|---|---|---|---|---|
| Deep Cleaning | `deep-cleaning` | present | Published one-time starting rate | Yes |
| Window Cleaning | `window-cleaning` | present | Quote available | Yes |
| Move-In Cleaning | `move-in-cleaning` | present | Published one-time starting rate | Yes |
| Gutter Cleaning | `gutter-cleaning` | present | Quote available | Yes |

The observation is the public `/services` page read as a signed-out visitor (no account, form or write). It is context for admission, not an authoritative eligibility check: no hosted database was queried. Nothing observed is stored in the registry; rates and states are read at request time. Wave 3 services, Plumbing Repair and Pest Control have no page and stay catalog rows (tested 404).

## 2. What changed

| Part | Implementation |
|---|---|
| Registry | Four entries added to `src/lib/serviceDetail/registry.ts` (`SERVICE_DETAIL_IDS` now eight). No new route, component tree or page file. Two factor icons added (`windows`, `height`). |
| Copy | From the prompt's §4 editorial direction: headlines as given; overview, three factors, four questions (the fourth is the shared invitation answer), closing title, title and description per service. No task, schedule, result, coverage or rate is promised; each service is distinguished from its neighbour. |
| Related graph | Deep: House, Move-In, Window. Window: House, Deep, Gutter. Move-In: House, Deep, Window. Gutter: Handyman, Pool Service, Window. All are reviewed pages. The existing resolver upgraded the five older links (House Cleaning ×3, Pool Service and Handyman → Gutter Cleaning) with no second list of addresses. |
| Related status | `RelatedServiceStatus` (ServiceLive.tsx) names each related service's state under its name from the page's one catalog read, with `availabilityOf` and the pricing page's labels: "Live price", "Quote available", "Not available yet in your area". No amount. While loading, after a failed read or when the service is not in the read, the line is empty and keeps its height. It is inside the tile's one link. |
| Footer | Lawn Care, Pool Service, House Cleaning and Handyman link to their pages; "All Services" stays `/services`. No new footer entries. |
| Homeowner mosaic | The four tiles link to their pages through `serviceDetailHrefFor`, falling back to the catalog row. |
| Services and Pricing pages | No code change: names, rates and the Details dialog link through `serviceDetailHrefFor`, so the four new ids are linked automatically. |
| Sitemap, metadata, 404s | Unchanged rules. The sitemap lists the active reviewed pages (eight in the fixture); a confirmed-inactive id is 404 and leaves the sitemap. |

## 3. Images

The owner authorised generation on 2026-12-26 in answer to the implementer's question. Ten images were generated with Higgsfield; eight are used (hero and closing per service), two first attempts were replaced. Job ids, models, source hashes and status: `docs/imagery/service-detail-imagery-manifest.json`. All eight are AI-generated, captioned "Representative image" and **approved by the owner on 2026-12-26 ("Wave 2 photos are approved too")**; contact sheet: `docs/agent/evidence/trace207-service-detail-wave2/contact-sheet-production-photos.jpg`. Licence basis: the owner's statement of 2026-12-26 that the Higgsfield terms allow website use, not verified by the implementer. Related tiles reuse approved photos: the House Cleaning and Pool Service heroes, the homeowner mosaic's Handyman photo, the existing Deep, Window and Move-In tiles, and the new Gutter Cleaning hero. The mock-up screenshots are not used. Largest file a page can request: hero 69 KB (1280 px), closing 272 KB (Gutter Cleaning, 1920 px).

## 4. Deviations and decisions for review

| # | Item |
|---|---|
| W-1 | Trace number is provisional. |
| W-2 | The mock-ups show three questions, check-mark points and a coral rule under headings; the pages keep the master template's four questions, coral-ruled points and heading style, as the prompt directs. |
| W-3 | Copy is new wording from the prompt's direction; **approved by the owner on 2026-12-26** ("Wave 2 copy is approved too"). |
| W-4 | The eight photos were **approved by the owner on 2026-12-26 ("Wave 2 photos are approved too")**. The gutter hero shows a worker on the ground with a pole brush; the roofline and gutter were checked by eye only. |
| W-5 | Recurring wording was inspected, not changed. `/pricing` and the service page show a monthly-cadence rate as "/month"; a provider card shows the same rate as "monthly, per visit" (`providerProfile/model.ts`: recurring prices are billed per visit). The amount is the same either way, so this is a wording difference, not a wrong figure. Aligning it changes money wording on `/pricing`, `/services` and their tests, so it is left for an owner decision. |
| W-6 | The footer and mosaic links are fixed addresses. If one of those four services is later confirmed inactive, its page is a 404 and these links would point to it until the registry or the links are changed. A catalog read on every page for the footer was not added. |
| W-7 | Provider profile and directory links were audited: none means "learn about this service" as a separate navigation action, so none was changed. |
| W-8 | In the synthetic fixture Move-In Cleaning has no package, so its captures show "Not available yet in your area"; the live site showed a published rate. |

## 5. Evidence

Synthetic fixtures only; no hosted read or write beyond the signed-out public observation in §1. Commands and results are in the pull request and in `docs/agent/evidence/trace207-service-detail-wave2/WAVE-2-WORKFLOW-EVIDENCE.md`. Captures (23) are in the same folder: each new page at 1440, 768, 390 and 320 px, the three older pages with upgraded related links, a lookup error, missing images, the footer and the mosaic.

## 6. Link matrix (fixture, browser-tested)

| Source | Target | Result |
|---|---|---|
| House Cleaning related ×3 | `/services/deep-cleaning`, `/services/window-cleaning`, `/services/move-in-cleaning` | pass |
| Pool Service related Gutter Cleaning | `/services/gutter-cleaning` | pass |
| Handyman related Gutter Cleaning | `/services/gutter-cleaning`; Plumbing Repair and Interior Painting stay catalog rows | pass |
| Each Wave 2 page, related ×3 | the reviewed pages in §2 | pass |
| `/pricing` names and rates | all eight pages; other rows plain text | pass |
| Footer ×4, All Services | four pages; `/services` | pass |
| Homeowner mosaic ×4 | four pages | pass |
| Hero, pricing and closing actions | `/early-access?service=<id>`; no write on page load | pass |
| Breadcrumb, Back to pricing | `/services`, `/pricing` | pass |
| Unreviewed and Wave 3 ids, confirmed-inactive id | 404 | pass |
| Failed catalog read | page renders, no state claimed, related limited to reviewed pages | pass |

## 7. Open before release

Codex exact-commit review and trace number; (the copy, W-3, and the photos, W-4, were approved by the owner on 2026-12-26); decision on W-5 and W-6; founder acceptance of the rendered pages. Not checked: Safari, Firefox, screen reader, dark mode (the site is light-only), any hosted environment. Rollback: revert this change; no catalog or provider data is touched.
