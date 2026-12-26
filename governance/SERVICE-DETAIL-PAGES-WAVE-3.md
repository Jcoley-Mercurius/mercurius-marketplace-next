# Service detail pages, Wave 3 (TRACE-211, provisional) — 2026-12-26

**Owner instruction (2026-12-26):** implement the Wave 3 package (implementation prompt, master template, five approved full-page mock-ups, 25-row asset matrix, workflow evidence register): five more reviewed service pages on the existing route and template, connected links, all 25 image placements, prepared for review before merging.
**Status:** implemented in a draft pull request. Not merged, not released, no hosted change. Display and discovery only: no migration, dependency, price logic, fee, eligibility rule, RPC, RLS, checkout, request or booking change.
**Trace number:** TRACE-211, provisional until Codex confirms it. On 2026-12-26 `main` ended at TRACE-207 and three open pull requests each claimed 208. They merged while this one was held for review: Find a Pro Spotlight (#355) as 208 (`e6da4cf`), the public wording fixes (#358) as 209 (`a8765ff`) and the Early Access page (#356) as 210 (`aeca2e6`). This work (#357) was renumbered 208 → 210 → 211. It extends TRACE-205 ([record](SERVICE-DETAIL-PAGES.md)) and TRACE-207 ([Wave 2](SERVICE-DETAIL-PAGES-WAVE-2.md)).
**Base:** `main` `e015890`.

## 1. Preflight and dependency

Wave 2 (PR #354) was merged to `main` on the owner's instruction on 2026-12-26 (merge `e015890`, every CI check green on head `652812d`) and its four pages answered 200 on the public site afterwards. Wave 3 starts from that commit. Wave 2 items still open and not changed here: owner approval status of its eight photos in the manifest, Codex review, and the fixed footer and mosaic links (W-6).

| Service | Catalog id | Built-in catalog | Public state observed 2026-12-26 02:18 UTC | Admitted |
|---|---|---|---|---|
| Lawn Fertilization | `lawn-fertilization` | present | Quote available | Yes |
| Shrub & Hedge Trimming | `shrub-hedge-trimming` | present | Quote available | Yes |
| Mulching & Bed Care | `mulching-bed-care` | present | Quote available | Yes |
| Pest Control | `pest-control` | present | Published one-time starting rate | Yes |
| Interior Painting | `painting-interior` | present | Quote available | Yes |
| Plumbing Repair | `plumbing-repair` | present | Not available yet in your area | No (excluded by the package) |

The observation is the public `/services` page read as a signed-out visitor (no account, form or write). It is context for admission, not an authoritative eligibility check: no hosted database was queried. Nothing observed is stored in the registry; rates, cadence and states are read at request time.

## 2. What changed

| Part | Implementation |
|---|---|
| Registry | Five entries added to `src/lib/serviceDetail/registry.ts` (`SERVICE_DETAIL_IDS` now thirteen). No new route, page file, icon or dependency. |
| Copy | From the prompt's §3 briefs: headlines and closing headings as given; overview, three factors, four questions (the fourth is the shared invitation answer), title and description per service. Provider-dependent inclusions are qualified; no efficacy, safety, licensing, material, schedule or result claim. |
| Related graph | As the prompt's §5 table. All fifteen outgoing tiles and the five incoming ones (Lawn Care ×3, Pool Service → Pest Control, Handyman → Interior Painting) resolve to reviewed pages through the existing resolver. Handyman's Plumbing Repair tile stays a catalog row. |
| Related photos | Lawn Care, Pest Control and Interior Painting tiles now use that service's own hero, so a tile matches its destination. |
| Headline | One shared change: a headline's coloured part stays on one line only when it is short (16 characters or fewer). The longer Wave 3 accents wrap; before this the Shrub & Hedge Trimming headline ran off a 320 px screen. Earlier pages are unaffected (their accents are short). |
| Services and Pricing pages, sitemap, metadata, 404s | No code change. Names, rates and the Details dialog link through `serviceDetailHrefFor`; the sitemap lists the active reviewed pages (thirteen in the fixture). |
| Analytics preferences button (second, separate change; §4a) | `src/components/analytics/AnalyticsConsent.tsx`: the footer's "Analytics preferences" button carries `data-analytics-preferences-ready`. `tests/analytics/posthog.pw.ts`: one test waits for it. This is a test-reliability fix found during review and is carried here so the pull request's checks are trustworthy; it is not part of the service pages. No consent, cookie, event or capture behaviour changes; PostHog autocapture is off and replay masks element attributes. |
| Test fixtures | `tests/fixtures/service-detail-extra-services.json` adds a synthetic Shrub & Hedge Trimming row (the pricing fixture has none); the fixture server takes `add=` and the browser mock takes `addServices` and `quoteFor`. Test-only. |

## 3. Images: 25 placements

Matrix: `docs/agent/evidence/trace211-service-detail-wave3/ASSET-READINESS-MATRIX.csv` (all 25 rows filled). Fifteen related-tile placements reuse nine existing photos; ten placements (five heroes, five closings) are new. The owner authorised Higgsfield generation in the Wave 3 instruction. Ten images were generated, all ten used, none regenerated. Job ids, models and source hashes are in `docs/imagery/service-detail-imagery-manifest.json`. All ten are AI-generated, captioned "Representative image" and **approved by the owner on 2026-12-26 ("All 10 photos and copy approved")**. Licence basis: the owner's statement of 2026-12-26 that the Higgsfield terms allow website use, not verified by the implementer. The mock-up screenshots are not used. Contact sheets: `contact-sheet-new-production-photos.jpg` and `contact-sheet-reused-related-tiles.jpg` in the evidence folder. Largest file a page can request: hero 222 KB (Lawn Fertilization, 1280 px), closing 382 KB (Mulching & Bed Care, 1920 px).

The Pest Control hero shows an inspection with a flashlight and clipboard; no sprayer, product or treatment is shown.

## 4. Deviations and decisions for review

| # | Item |
|---|---|
| X-1 | Trace number is provisional and was renumbered from 208 to 210 to 211 (see above). |
| X-2 | Copy is new wording from the prompt's briefs; **approved by the owner 2026-12-26**. The mock-up's overview title "Keep your landscaping looking its best" is "Keep your landscaping neatly shaped" because the registry's wording guard refuses "best". |
| X-3 | The ten photos were **approved by the owner 2026-12-26**; rights rest on the owner's statement. |
| X-4 | As in Waves 1 and 2, the pages keep the master template where the mock-ups differ (coral-ruled points, heading style, the existing "What affects your price?" heading on quote pages). |
| X-5 | The mock-up shows Pest Control as "One-time · From $100", the public state on 2026-12-25. The page shows whatever the catalog read returns; in the synthetic fixture that is a quarterly per-visit rate. |
| X-6 | Wave 2's fixed footer and mosaic links (W-6) are unchanged. The Wave 2 monthly wording question (W-5) no longer applies: the page and `/pricing` now read "per visit" with the cadence. |
| X-7 | Photo files are larger than Wave 2's (lawn and planting detail compresses less). |

## 4a. Analytics preferences test (found during review, not a Wave 3 defect)

The `analytics-privacy` check failed once on this pull request and has failed the same way on `main` and other branches since 2026-11-30 (6 of about 100 runs): "browser privacy signals keep tracking off and preferences are usable at 320px" clicks "Analytics preferences" and the panel never appears. **Cause, reproduced:** that lane runs `next dev`, where the page becomes interactive only after the dev server's live-reload socket connects, which can be after the `load` event. In this one test no prompt is rendered first (privacy signal on, choice stored), so nothing showed that the page was interactive; a click before that point is lost. Holding the socket back for 2.5 s makes the old test fail every time with the same message. **Fix:** the button now carries `data-analytics-preferences-ready` (false in the server's HTML, true once it can respond) and the test waits for it before clicking. No assertion was removed or loosened, no retry or timeout was added, and no analytics, consent or tracking behaviour changed. With the socket held back the fixed test passes (3 of 3), and the whole analytics lane passes locally (29 of 29) and in CI on the commit that carried the fix. A production build does not wait on that socket.

## 4b. Independent review of commit `2b793eb` (implementer-run; not the Codex review)

Codex cannot be run from the implementer's environment, so its exact-commit review is still owed. A separate reviewer with no part in the implementation read `git diff origin/main...2b793eb` and was asked to refute the claims in this record. It did not run the browser suites.

| Finding | Severity | Outcome |
|---|---|---|
| `main` moved to `e6da4cf` (Spotlight, #355) during review; two documentation files conflict | Merge blocker | `main` merged in, both entries kept; the delta after `2b793eb` is that merge plus the fixes below |
| The analytics button change was missing from the trace row, §2 and the handoff | Should fix | Added to all three |
| One test could pass on an error page (pool page status not asserted) | Should fix | Status and a positive link are now asserted |
| The Pricing list check had been loosened to "at least seven links" | Should fix | Each of the thirteen rows now asserts that every link in it goes to its own page |
| The photo approval sheet captioned every hero as a related tile | Should fix | Sheet rebuilt, numbered 1 to 10, captions corrected |
| The readiness attribute means "hydrated", which equals "panel will open" only while both sit in the root layout | Note | Comment corrected to say so |
| Credit balance figures in the record | Note | Removed |
| Captions and headlines for the new pages checked only in part | Note | Both captions per page and all five headlines are now asserted |
| Copy for the owner to judge: "More peace of mind at home." (Pest Control), "A healthier lawn. A greener home." (Lawn Fertilization), "A technician" in the Pest Control image description; whether the Lawn Fertilization overview should mention local seasonal fertilizer rules (not verified) | Owner decision | Open, see §7 |
| Shrub & Hedge Trimming page title is 71 characters and may be cut short in search results | Note | Open; follows the shared title pattern |

Held on review: Plumbing Repair excluded (registry, 404, sitemap); no price, cadence or status in the new entries and no change to the catalog read or pricing code; the shared invitation answer and unchanged calls to action; every related id and photo file resolves; no older page's links changed beyond the five intended upgrades; the headline change cannot affect the eight older pages (their accents are 16 characters or fewer); the analytics change alters no consent, cookie or capture behaviour.

## 5. Evidence

Synthetic fixtures only; no hosted read or write beyond the signed-out public observation in §1. Commands and results are in the pull request and in `docs/agent/evidence/trace211-service-detail-wave3/WAVE-3-WORKFLOW-EVIDENCE.md`. Captures (26): each new page at 1440, 768, 390 and 320 px; Lawn Care, Pool Service and Handyman with upgraded tiles; not available, lookup error and missing images.

## 6. Link matrix (fixture, browser-tested)

| Source | Target | Result |
|---|---|---|
| Lawn Care related ×3 | `/services/lawn-fertilization`, `/services/shrub-hedge-trimming`, `/services/mulching-bed-care` | pass |
| Pool Service related Pest Control | `/services/pest-control` | pass |
| Handyman related Interior Painting; Plumbing Repair | `/services/painting-interior`; `/services#service-plumbing-repair` | pass |
| Each Wave 3 page, related ×3 (15) | the reviewed pages in the prompt's table | pass |
| `/pricing` names (by search) | all thirteen pages; other rows plain text | pass |
| `/services` rows | reviewed pages linked, anchors kept | pass |
| Footer ×4 and homeowner mosaic ×4 | unchanged from Wave 2 | pass |
| Hero, pricing and closing actions | `/early-access?service=<id>`; no write on page load | pass |
| Breadcrumb, Back to pricing | `/services`, `/pricing` | pass |
| `/services/plumbing-repair` and other unreviewed ids; a confirmed-inactive Wave 3 id | 404; incoming tile removed | pass |
| Failed catalog read | page renders, no state claimed | pass |

## 7. Open before release

**Release authorisation, 2026-12-26:** asked whether to waive the Codex review and merge or keep holding, the owner answered "Yes please commit and merge". The pull request is merged to `main` on that instruction once CI is green on its head. The Codex exact-commit review did not happen before release and remains owed after it, with the trace number confirmation; the implementer-run review in §4b is not a substitute.

**Owner decisions, 2026-12-26:** all ten new photos and the copy for the five pages are approved (owner message: "All 10 photos and copy approved, hold for Codex"). That closes X-2 and X-3 and accepts the copy points listed below as written. The pull request is held for Codex; no release is authorised yet.

Copy points raised in review for the owner to accept or change: "More peace of mind at home." (Pest Control headline); "A healthier lawn. A greener home." (Lawn Fertilization headline); "A technician" in the Pest Control image description; whether the Lawn Fertilization overview should mention local seasonal fertilizer rules (not verified by the implementer). Photos are approved by number from `contact-sheet-new-production-photos.jpg` (1 to 10).

Codex exact-commit review and trace number; founder acceptance of the rendered pages; separate release authorisation (merge releases, DEC-2026-037). Not checked: Safari, Firefox, screen reader, dark mode (the site is light-only), any hosted environment. Rollback: revert this change; no catalog or provider data is touched.
